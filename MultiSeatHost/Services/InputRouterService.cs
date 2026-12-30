using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Channels;

namespace MultiSeatHost.Services;

/// <summary>Opt-in, hardware-ID-bound input forwarding through the installed Interception driver.</summary>
public sealed class InputRouterService : IDisposable
{
    private const ushort KeyUp = 0x0001, KeyE0 = 0x0002, KeyE1 = 0x0004;
    private const ushort MouseLeftDown = 0x0001, MouseLeftUp = 0x0002, MouseRightDown = 0x0004, MouseRightUp = 0x0008;
    private const ushort MouseMiddleDown = 0x0010, MouseMiddleUp = 0x0020, MouseButton4Down = 0x0040, MouseButton4Up = 0x0080;
    private const ushort MouseButton5Down = 0x0100, MouseButton5Up = 0x0200, MouseWheel = 0x0400, MouseHWheel = 0x0800;
    private const int Capacity = 512;
    private readonly object gate = new();
    private CancellationTokenSource? stop;
    private Thread? captureThread;
    private Channel<QueuedInput>? queue;
    private string? wantedMouse, wantedKeyboard;
    private int mouseDevice, keyboardDevice;
    private double sensitivity;
    private PointerCurve pointerCurve = new();
    private Func<RectangleF[]>? readTargets;
    private double pointerX, pointerY;
    private Func<(int Width,int Height,double Scale)>? readViewport;
    private long latestPosition;
    public Point Pointer
    {
        get
        {
            var packed = Interlocked.Read(ref latestPosition);
            return new Point((int)(packed >> 32), (int)packed);
        }
    }
    private void StorePosition(double x, double y) =>
        Interlocked.Exchange(ref latestPosition, ((long)(int)x << 32) | (uint)(int)y);
    private bool capsLock;
    private readonly int[] chord = new int[21];
    private bool disposed;
    private string? lastError;
    private int stoppedRaised;
    private int mouseButtons;

    public bool Running { get { lock (gate) return stop is not null; } }
    public string? LastError { get { lock (gate) return lastError; } }
    public event Action? Stopped;

    /// <summary>One mouse or keyboard the input driver can see, identified by hardware ID.</summary>
    public sealed record InputDevice(string HardwareId, int Slot, bool IsMouse);

    /// <summary>Non-intercepting snapshot of the connected mice and keyboards (driver slots 1..20).
    /// No filters are set, so this is safe while routing runs and never swallows input.</summary>
    public IReadOnlyList<InputDevice> ListDevices()
    {
        var list = new List<InputDevice>();
        IntPtr ctx = Native.CreateContext();
        if (ctx == IntPtr.Zero) throw new InvalidOperationException("Interception context is unavailable.");
        try
        {
            for (int d = 1; d <= 20; d++)
            {
                bool mouse = Native.IsMouse(d) != 0;
                if (!mouse && Native.IsKeyboard(d) == 0) continue;
                string id = ReadHardwareId(ctx, d);
                if (id.Length == 0) continue;
                list.Add(new InputDevice(id, d, mouse));
            }
        }
        finally { Native.DestroyContext(ctx); }
        return list;
    }

    public async Task<string> DetectAsync(bool keyboard, CancellationToken ct)
    {
        lock (gate)
        {
            ObjectDisposedException.ThrowIf(disposed, this);
            if (stop is not null) throw new InvalidOperationException("Stop routing before detecting a device.");
        }
        return await Task.Run(() => DetectCore(keyboard, ct), ct).ConfigureAwait(false);
    }

    public void Start(string mouseId, string? keyboardId, double sensitivity,
        Func<(int Width, int Height, double Scale)> viewport, Func<string, object, Task> dispatch,
        string? curveMode = null, bool targetSlowdown = true, Func<RectangleF[]>? targets = null)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(mouseId);
        ArgumentNullException.ThrowIfNull(viewport);
        ArgumentNullException.ThrowIfNull(dispatch);
        if (!double.IsFinite(sensitivity) || sensitivity <= 0 || sensitivity > 20) throw new ArgumentOutOfRangeException(nameof(sensitivity));
        lock (gate)
        {
            ObjectDisposedException.ThrowIf(disposed, this);
            if (stop is not null) throw new InvalidOperationException("Input routing is already running.");
            wantedMouse = mouseId; wantedKeyboard = string.IsNullOrWhiteSpace(keyboardId) ? null : keyboardId;
            this.sensitivity = sensitivity;
            pointerCurve = new PointerCurve(PointerCurve.ParseMode(curveMode), sensitivity, targetSlowdown);
            readTargets = targets;
            lastError = null; stoppedRaised = 0;
            modifiers = mouseButtons = 0;
            capsLock = false;
            Array.Clear(chord);
            var dimensions = viewport();
            readViewport = viewport;
            StorePosition(dimensions.Width / 2, dimensions.Height / 2);
            pointerX = dimensions.Width / (2d * dimensions.Scale);
            pointerY = dimensions.Height / (2d * dimensions.Scale);
            stop = new CancellationTokenSource();
            queue = Channel.CreateBounded<QueuedInput>(new BoundedChannelOptions(Capacity) { FullMode = BoundedChannelFullMode.Wait, SingleReader = true, SingleWriter = true });
            _ = DispatchLoopAsync(queue, viewport, dispatch, stop.Token);
            captureThread = new Thread(CaptureMain) { IsBackground = true, Name = "MultiSeat input capture" };
            captureThread.Start();
        }
    }

    public void Stop()
    {
        CancellationTokenSource? cts;
        lock (gate) { cts = stop; }
        if (cts is null) return;
        try { cts.Cancel(); } catch (ObjectDisposedException) { }

        if (Thread.CurrentThread != captureThread) captureThread?.Join(1500);
    }

    public void Dispose()
    {
        lock (gate) { if (disposed) return; disposed = true; }
        Stop();
    }

    private static string DetectCore(bool keyboard, CancellationToken ct)
    {
        IntPtr ctx = Native.CreateContext();
        if (ctx == IntPtr.Zero) throw new InvalidOperationException("Interception context is unavailable.");
        Native.Predicate target = keyboard ? Native.IsKeyboard : Native.IsMouse;
        try
        {
            Native.SetFilter(ctx, target, 0xFFFF);
            var deadline = Environment.TickCount64 + 10000;
            while (Environment.TickCount64 < deadline)
            {
                ct.ThrowIfCancellationRequested();
                int d = Native.WaitWithTimeout(ctx, 100);
                if (d <= 0) continue;
                if (Native.IsKeyboard(d) == 0 && Native.IsMouse(d) == 0) continue;
                var stroke = default(Stroke);
                if (Native.Receive(ctx, d, ref stroke, 1) <= 0) throw new IOException("Input receive failed during device detection.");
                bool isTargetType = keyboard ? Native.IsKeyboard(d) != 0 : Native.IsMouse(d) != 0;
                bool qualifying = keyboard ? (stroke.KeyState & KeyUp) == 0 : stroke.X != 0 || stroke.Y != 0;
                Pass(ctx, d, ref stroke);
                if (!isTargetType || !qualifying) continue;
                var id = ReadHardwareId(ctx, d);
                if (id.Length == 0) continue;
                for (int slot = 1; slot <= 20; ++slot)
                    if (slot != d && target(slot) != 0 && ReadHardwareId(ctx,slot) == id)
                        throw new InvalidOperationException("Two devices share that hardware ID. Use a different model for the assistant.");
                return id;
            }
            throw new TimeoutException("No matching device input was detected within 10 seconds.");
        }
        finally
        {
            try { Native.SetFilter(ctx, target, 0); }
            finally { Native.DestroyContext(ctx); GC.KeepAlive(target); }
        }
    }

    private void CaptureMain()
    {
        string? error = null;
        IntPtr ctx = IntPtr.Zero;
        Native.Predicate? kp = null, mp = null;
        try
        {
            ctx = Native.CreateContext();
            if (ctx == IntPtr.Zero) throw new InvalidOperationException("Interception context is unavailable.");
            kp = d => Native.IsKeyboard(d); mp = d => Native.IsMouse(d);
            var ids = new Dictionary<int, string>();
            var idBytes = new Dictionary<int, byte[]>();
            var idScratch = new byte[2048];
            // Enumerate the complete driver slot range before suppressing anything, so duplicate IDs
            // are rejected before either matching device can be captured.
            for (int d = 1; d <= 20; d++)
            {
                if (Native.IsMouse(d) == 0 && Native.IsKeyboard(d) == 0) continue;
                int byteCount = ReadHardwareIdBytes(ctx, d, idScratch);
                string discovered = byteCount == 0 ? "" : Encoding.Unicode.GetString(idScratch, 0, byteCount).Split('\0', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault()?.Trim() ?? "";
                if (discovered.Length > 0) { ids[d] = discovered; idBytes[d] = idScratch.AsSpan(0, byteCount).ToArray(); }
            }
            var mouseMatches = ids.Where(x => Native.IsMouse(x.Key) != 0 && x.Value == wantedMouse).ToArray();
            var keyMatches = wantedKeyboard is null ? Array.Empty<KeyValuePair<int, string>>() : ids.Where(x => Native.IsKeyboard(x.Key) != 0 && x.Value == wantedKeyboard).ToArray();
            if (mouseMatches.Length == 0)
                throw new InvalidOperationException("Reconnect the assistant mouse and run Test mouse again.");
            if (wantedKeyboard is not null && keyMatches.Length == 0)
                throw new InvalidOperationException("Reconnect the assistant keyboard or unbind both devices to use only a mouse.");
            if (mouseMatches.Length > 1 || keyMatches.Length > 1)
                throw new InvalidOperationException("Two devices have the same hardware ID. Use different models for the two seats.");
            mouseDevice = mouseMatches[0].Key;
            keyboardDevice = keyMatches.Length == 1 ? keyMatches[0].Key : 0;
            if (stop!.IsCancellationRequested) return;
            Native.SetFilter(ctx, kp, 0xFFFF);
            Native.SetFilter(ctx, mp, 0xFFFF);
            double physicalX = Pointer.X, physicalY = Pointer.Y;
            var motionClock = System.Diagnostics.Stopwatch.StartNew();
            long checkAt = Environment.TickCount64 + 1000;
            bool SameDevice(int slot)
            {
                int count = ReadHardwareIdBytes(ctx, slot, idScratch);
                return count > 0 && idBytes.TryGetValue(slot, out var expected) &&
                       idScratch.AsSpan(0,count).SequenceEqual(expected);
            }
            while (!stop!.IsCancellationRequested)
            {
                if (Environment.TickCount64 >= checkAt)
                {
                    if (!SameDevice(mouseDevice) || (keyboardDevice != 0 && !SameDevice(keyboardDevice)))
                        throw new IOException("An assistant device disconnected. Reconnect it and test routing again.");
                    checkAt = Environment.TickCount64 + 1000;
                }
                int d = Native.WaitWithTimeout(ctx, 100);
                if (d <= 0) continue;
                bool key = Native.IsKeyboard(d) != 0, mouse = Native.IsMouse(d) != 0;
                if (!key && !mouse) continue;
                var stroke = default(Stroke);
                if (Native.Receive(ctx, d, ref stroke, 1) <= 0) throw new IOException("Input receive failed.");
                // Check identity on button/key actions and periodically while moving.
                // A synchronous hardware-ID query for every movement stalls high-rate mice.
                if (stop.IsCancellationRequested || (!(mouse && stroke.State == 0) && !SameDevice(d)))
                {
                    Pass(ctx,d,ref stroke);
                    if (stop.IsCancellationRequested) break;
                    throw new IOException("Input devices changed. Check the bindings and run Test mouse again.");
                }
                bool bound = (mouse && d == mouseDevice) || (key && d == keyboardDevice && wantedKeyboard is not null);
                bool emergency = key && UpdateEmergency(d,stroke);
                if (bound && !emergency)
                {
                    var item = new QueuedInput(mouse, stroke);
                    if (mouse)
                    {
                        var vp = readViewport!();
                        if (vp.Width <= 0 || vp.Height <= 0 || vp.Scale <= 0)
                        {
                            Pass(ctx,d,ref stroke);
                            throw new IOException("Assistant window is unavailable.");
                        }
                        bool overTarget = false;
                        if (pointerCurve.TargetSlowdown && readTargets is not null)
                        {
                            float cssX = (float)(physicalX / vp.Scale), cssY = (float)(physicalY / vp.Scale);
                            var rects = readTargets();
                            for (int i = 0; i < rects.Length; i++)
                                if (rects[i].Contains(cssX, cssY)) { overTarget = true; break; }
                        }
                        var (dx, dy) = pointerCurve.Apply(stroke.X, stroke.Y, motionClock.Elapsed.TotalMilliseconds, overTarget);
                        physicalX = Math.Clamp(physicalX + dx, 0, vp.Width - 1);
                        physicalY = Math.Clamp(physicalY + dy, 0, vp.Height - 1);
                        // The visual pointer and every CDP click share one physical location.
                        StorePosition(physicalX, physicalY);
                        item = item with { X = physicalX / vp.Scale, Y = physicalY / vp.Scale };
                    }
                    if (!queue!.Writer.TryWrite(item))
                    {
                        Pass(ctx, d, ref stroke); throw new IOException("Input dispatch queue overflowed; routing disabled.");
                    }
                    // Bound event is intentionally suppressed only after it is safely queued.
                }
                else Pass(ctx, d, ref stroke);
                if (emergency) break;
            }
        }
        catch (Exception ex) { if (ex is not OperationCanceledException) error = ex.Message; }
        finally
        {
            try { if (ctx != IntPtr.Zero && kp is not null && mp is not null) { Native.SetFilter(ctx, kp, 0); Native.SetFilter(ctx, mp, 0); } }
            catch (Exception ex) { error ??= ex.Message; }
            try { if (ctx != IntPtr.Zero) Native.DestroyContext(ctx); } catch (Exception ex) { error ??= ex.Message; }
            GC.KeepAlive(kp); GC.KeepAlive(mp);
            stop?.Cancel();
            queue?.Writer.TryComplete();
            lock (gate) { if (error is not null) lastError = error; stop?.Dispose(); stop = null; captureThread = null; }
            RaiseStopped();
        }
    }

    private async Task DispatchLoopAsync(Channel<QueuedInput>? ch, Func<(int Width, int Height, double Scale)>? getViewport, Func<string, object, Task>? send, CancellationToken ct)
    {
        if (ch is null || getViewport is null || send is null) return;
        try
        {
            await foreach (var next in ch.Reader.ReadAllAsync(ct).ConfigureAwait(false))
            {
                ct.ThrowIfCancellationRequested();
                var item = next;
                // Keep the newest absolute position up to the next non-movement event.
                // Never combine across clicks, wheel ticks or keyboard strokes.
                while (item.IsMove && ch.Reader.TryPeek(out var following) && following.IsMove)
                {
                    if (!ch.Reader.TryRead(out var newer)) break;
                    item = newer;
                }
                var vp = getViewport();
                if (vp.Width <= 0 || vp.Height <= 0 || vp.Scale <= 0) throw new IOException("Assistant viewport unavailable.");
                var stroke = item.Stroke;
                if (item.Mouse)
                {
                    pointerX = item.X;
                    pointerY = item.Y;
                    stroke.X = stroke.Y = 0;
                }
                var task = item.Mouse ? DispatchMouse(stroke, vp, send) : DispatchKey(stroke, send);
                await task.WaitAsync(TimeSpan.FromSeconds(2),ct).ConfigureAwait(false);
            }
        }
        catch (OperationCanceledException) { }
        catch (Exception ex)
        {
            lock (gate)
            {
                if (ct.IsCancellationRequested) return;
                lastError = ex is TimeoutException ? "Assistant stopped responding. Input released." : "Assistant dispatch failed. Input released.";
                stop?.Cancel();
            }
        }
    }

    private async Task DispatchMouse(Stroke s, (int Width, int Height, double Scale) vp, Func<string, object, Task> send)
    {
        double dx = s.X * sensitivity, dy = s.Y * sensitivity;
        pointerX = Math.Clamp(pointerX + dx, 0, Math.Max(0, (long)Math.Ceiling(vp.Width / vp.Scale) - 1));
        pointerY = Math.Clamp(pointerY + dy, 0, Math.Max(0, (long)Math.Ceiling(vp.Height / vp.Scale) - 1));
        double x = pointerX, y = pointerY;
        if (s.State == 0) { await send("Input.dispatchMouseEvent", new { type = "mouseMoved", x, y, buttons = mouseButtons, modifiers = Modifiers }).ConfigureAwait(false); return; }
        if ((s.State & MouseWheel) != 0 || (s.State & MouseHWheel) != 0)
        {
            int delta = unchecked((short)(s.Rolling & 0xffff));
            await send("Input.dispatchMouseEvent", new { type = "mouseWheel", x, y, deltaX = (s.State & MouseHWheel) != 0 ? delta : 0, deltaY = (s.State & MouseWheel) != 0 ? -delta : 0, modifiers = Modifiers }).ConfigureAwait(false); return;
        }
        await SendButton(s.State, MouseLeftDown, MouseLeftUp, 1, "left", x, y, send).ConfigureAwait(false);
        await SendButton(s.State, MouseRightDown, MouseRightUp, 2, "right", x, y, send).ConfigureAwait(false);
        await SendButton(s.State, MouseMiddleDown, MouseMiddleUp, 4, "middle", x, y, send).ConfigureAwait(false);
        await SendButton(s.State, MouseButton4Down, MouseButton4Up, 8, "back", x, y, send).ConfigureAwait(false);
        await SendButton(s.State, MouseButton5Down, MouseButton5Up, 16, "forward", x, y, send).ConfigureAwait(false);
    }

    private async Task SendButton(ushort state, ushort downMask, ushort upMask, int buttonBit, string button, double x, double y, Func<string, object, Task> send)
    {
        if ((state & downMask) != 0) mouseButtons |= buttonBit;
        bool down = (state & downMask) != 0;
        if ((state & upMask) != 0) mouseButtons &= ~buttonBit;
        if ((state & (downMask | upMask)) != 0)
            await send("Input.dispatchMouseEvent", new { type = down ? "mousePressed" : "mouseReleased", x, y, button, buttons = mouseButtons, clickCount = 1, modifiers = Modifiers }).ConfigureAwait(false);
    }

    private async Task DispatchKey(Stroke s, Func<string, object, Task> send)
    {
        bool up = (s.KeyState & KeyUp) != 0;
        var state = new byte[256];
        UpdateModifiers(ref modifiers, s);
        if (!up && s.KeyCode == 0x3a) capsLock = !capsLock;
        state[0x14] = capsLock ? (byte)1 : (byte)0;
        var layout = Native.GetKeyboardLayout(0);
        uint vk = Native.MapVirtualKeyEx((uint)(s.KeyCode | ((s.KeyState & KeyE0) != 0 ? 0xe000 : 0)), 3, layout);
        int modifierBits = Volatile.Read(ref modifiers);
        state[0x10] = (byte)(((modifierBits & 12) != 0) ? 0x80 : 0);
        state[0x11] = (byte)(((modifierBits & 3) != 0) ? 0x80 : 0);
        state[0x12] = (byte)(((modifierBits & 48) != 0) ? 0x80 : 0);
        state[vk & 0xff] = up ? (byte)0 : (byte)0x80;
        var chars = new StringBuilder(8);
        int count = up || (modifierBits & 3) != 0 ? 0 : Native.ToUnicodeEx(vk, s.KeyCode, state, chars, chars.Capacity, 0, layout);
        string text = count > 0 && !char.IsControl(chars[0]) ? chars.ToString(0, count) : "";
        string code = CodeFromScan(s.KeyCode, (s.KeyState & KeyE0) != 0);
        var data = new Dictionary<string, object?> { ["type"] = up ? "keyUp" : "keyDown", ["key"] = text.Length > 0 ? text : VirtualKeyName(vk), ["code"] = code, ["windowsVirtualKeyCode"] = vk, ["nativeVirtualKeyCode"] = s.KeyCode, ["modifiers"] = Modifiers };
        if (!string.IsNullOrEmpty(text) && !up) { data["text"] = text; data["unmodifiedText"] = text; }
        await send("Input.dispatchKeyEvent", data).ConfigureAwait(false);
    }

    private int modifiers;
    private int Modifiers
    {
        get
        {
            int bits = Volatile.Read(ref modifiers);
            return ((bits & 48) != 0 ? 1 : 0) | ((bits & 3) != 0 ? 2 : 0) | ((bits & 12) != 0 ? 8 : 0);
        }
    }
    private static void UpdateModifiers(ref int bits, Stroke s)
    {
        bool down = (s.KeyState & KeyUp) == 0, ext = (s.KeyState & KeyE0) != 0;
        int bit = s.KeyCode switch { 0x1d => ext ? 2 : 1, 0x2a => 4, 0x36 => 8, 0x38 => ext ? 16 : 32, _ => 0 };
        if (down) bits |= bit;
        else bits &= ~bit;
    }
    private bool UpdateEmergency(int device, Stroke s)
    {
        ref int keys = ref chord[device];
        UpdateModifiers(ref keys,s);
        return (s.KeyState & KeyUp) == 0 && s.KeyCode == 0x58 &&
               (keys & 3) != 0 && (keys & 12) != 0 && (keys & 48) != 0;
    }
    private static string VirtualKeyName(uint vk) => vk switch { 0xa0 or 0xa1 => "Shift", 0xa2 or 0xa3 => "Control", 0xa4 or 0xa5 => "Alt", 0x14 => "CapsLock", 0x0D => "Enter", 0x20 => " ", 0x08 => "Backspace", 0x09 => "Tab", 0x1B => "Escape", 0x25 => "ArrowLeft", 0x26 => "ArrowUp", 0x27 => "ArrowRight", 0x28 => "ArrowDown", _ => ((char)vk).ToString() };
    private static string CodeFromScan(ushort scan, bool extended) => scan switch
    {
        0x1C => extended ? "NumpadEnter" : "Enter", 0x01 => "Escape", 0x0E => "Backspace", 0x0F => "Tab", 0x39 => "Space",
        0x2A => "ShiftLeft", 0x36 => "ShiftRight", 0x1D => extended ? "ControlRight" : "ControlLeft", 0x38 => extended ? "AltRight" : "AltLeft",
        >= 0x3B and <= 0x44 => "F" + (scan - 0x3A), 0x57 => "F11", 0x58 => "F12",
        >= 0x10 and <= 0x19 => "Key" + "QWERTYUIOP"[scan-0x10],
        >= 0x1e and <= 0x26 => "Key" + "ASDFGHJKL"[scan-0x1e],
        >= 0x2c and <= 0x32 => "Key" + "ZXCVBNM"[scan-0x2c],
        >= 2 and <= 11 => "Digit" + "1234567890"[scan-2],
        0x48 => "ArrowUp", 0x50 => "ArrowDown", 0x4b => "ArrowLeft", 0x4d => "ArrowRight",
        0x53 => "Delete", 0x3a => "CapsLock", _ => "Unidentified"
    };
    private static void Pass(IntPtr ctx, int d, ref Stroke s) { if (Native.Send(ctx, d, ref s, 1) <= 0) throw new IOException("Input pass-through failed."); }
    private static string ReadHardwareId(IntPtr ctx, int d)
    {
        var bytes = new byte[2048]; uint n = Native.GetHardwareId(ctx, d, bytes, (uint)bytes.Length); int safe = Math.Min((int)n, bytes.Length) & ~1;
        return safe <= 0 ? "" : Encoding.Unicode.GetString(bytes, 0, safe).Split('\0', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault()?.Trim() ?? "";
    }
    private static int ReadHardwareIdBytes(IntPtr ctx, int d, byte[] buffer)
    {
        uint count = Native.GetHardwareId(ctx, d, buffer, (uint)buffer.Length);
        return Math.Min((int)count, buffer.Length) & ~1;
    }
    private void RaiseStopped() { if (Interlocked.Exchange(ref stoppedRaised, 1) == 0) try { Stopped?.Invoke(); } catch { } }
    private readonly record struct QueuedInput(bool Mouse, Stroke Stroke)
    {
        public double X { get; init; }
        public double Y { get; init; }
        public bool IsMove => Mouse && Stroke.State == 0;
    }

    [StructLayout(LayoutKind.Explicit, Size = 20)] private struct Stroke
    {
        [FieldOffset(0)] public ushort KeyCode; [FieldOffset(2)] public ushort KeyState;
        [FieldOffset(0)] public ushort State; [FieldOffset(2)] public ushort Flags; [FieldOffset(4)] public int Rolling;
        [FieldOffset(8)] public int X; [FieldOffset(12)] public int Y; [FieldOffset(16)] public uint Information;
    }
    private static class Native
    {
        private const string Dll = "interception.dll";
        [UnmanagedFunctionPointer(CallingConvention.Cdecl)] internal delegate int Predicate(int device);
        [DllImport(Dll, EntryPoint = "interception_create_context", CallingConvention = CallingConvention.Cdecl)] internal static extern IntPtr CreateContext();
        [DllImport(Dll, EntryPoint = "interception_destroy_context", CallingConvention = CallingConvention.Cdecl)] internal static extern void DestroyContext(IntPtr c);
        [DllImport(Dll, EntryPoint = "interception_is_keyboard", CallingConvention = CallingConvention.Cdecl)] internal static extern int IsKeyboard(int d);
        [DllImport(Dll, EntryPoint = "interception_is_mouse", CallingConvention = CallingConvention.Cdecl)] internal static extern int IsMouse(int d);
        [DllImport(Dll, EntryPoint = "interception_set_filter", CallingConvention = CallingConvention.Cdecl)] internal static extern void SetFilter(IntPtr c, Predicate p, ushort f);
        [DllImport(Dll, EntryPoint = "interception_wait_with_timeout", CallingConvention = CallingConvention.Cdecl)] internal static extern int WaitWithTimeout(IntPtr c, uint ms);
        [DllImport(Dll, EntryPoint = "interception_receive", CallingConvention = CallingConvention.Cdecl)] internal static extern int Receive(IntPtr c, int d, ref Stroke s, uint n);
        [DllImport(Dll, EntryPoint = "interception_send", CallingConvention = CallingConvention.Cdecl)] internal static extern int Send(IntPtr c, int d, ref Stroke s, uint n);
        [DllImport(Dll, EntryPoint = "interception_get_hardware_id", CallingConvention = CallingConvention.Cdecl)] internal static extern uint GetHardwareId(IntPtr c, int d, [Out] byte[] b, uint size);
        [DllImport("user32.dll")] internal static extern IntPtr GetKeyboardLayout(uint id);
        [DllImport("user32.dll", CharSet=CharSet.Unicode, ExactSpelling=true)] internal static extern int ToUnicodeEx(uint vk, uint scan, byte[] state, StringBuilder text, int size, uint flags, IntPtr layout);
        [DllImport("user32.dll", CharSet=CharSet.Unicode)] internal static extern uint MapVirtualKeyEx(uint code, uint mapType, IntPtr layout);
    }
}
