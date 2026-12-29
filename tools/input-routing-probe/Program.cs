using System.Runtime.InteropServices;
using System.Diagnostics;
using System.Text;

internal static class Program
{
    private const ushort FilterAll = 0xFFFF;
    private const ushort KeyUp = 0x0001;
    private const ushort KeyE0 = 0x0002;
    private const ushort KeyE1 = 0x0004;
    private const ushort FilterNone = 0x0000;
    private const ushort ScanLeftCtrl = 0x1D;
    private const ushort ScanRightCtrl = 0x1D;
    private const ushort ScanLeftShift = 0x2A;
    private const ushort ScanRightShift = 0x36;
    private const ushort ScanAlt = 0x38;
    private const ushort ScanF12 = 0x58;

    private static int Main(string[] args)
    {
        var seconds = ParseSeconds(args);
        if (seconds is null)
        {
            Console.Error.WriteLine("Usage: InputRoutingProbe [--seconds 1..300]");
            return 2;
        }

        Console.WriteLine("Input pass-through probe. No device is redirected or suppressed.");
        Console.WriteLine($"Automatically exits after {seconds} seconds.");
        Console.WriteLine("Emergency exit: Ctrl+Alt+Shift+F12. Keep this console visible.");
        Console.WriteLine("If input stops responding, wait for the short timeout to close this probe.");

        IntPtr context;
        try
        {
            context = Native.CreateContext();
        }
        catch (DllNotFoundException)
        {
            Console.Error.WriteLine("interception.dll is not beside the probe executable. Driver was not tested.");
            return 3;
        }
        catch (BadImageFormatException)
        {
            Console.Error.WriteLine("interception.dll has the wrong architecture. This probe requires x64.");
            return 3;
        }

        if (context == IntPtr.Zero)
        {
            Console.Error.WriteLine("Could not create an Interception context. The driver may be absent or unavailable.");
            return 4;
        }

        Native.Predicate keyboardPredicate = device => Native.IsKeyboard(device);
        Native.Predicate mousePredicate = device => Native.IsMouse(device);
        var watch = Stopwatch.StartNew();
        var deadline = TimeSpan.FromSeconds(seconds.Value);
        var keyboardCount = 0L;
        var mouseCount = 0L;
        var lastReport = TimeSpan.Zero;
        var discoveredDevices = new HashSet<int>();
        var leftCtrl = false;
        var rightCtrl = false;
        var leftShift = false;
        var rightShift = false;
        var leftAlt = false;
        var rightAlt = false;
        var stopReason = "time limit";
        var sendFailure = false;

        try
        {
            Native.SetFilter(context, keyboardPredicate, FilterAll);
            Native.SetFilter(context, mousePredicate, FilterAll);

            while (watch.Elapsed < deadline)
            {
                var device = Native.WaitWithTimeout(context, 250);
                if (device <= 0)
                    continue;

                var stroke = default(Stroke);
                if (Native.Receive(context, device, ref stroke, 1) <= 0)
                {
                    stopReason = "receive error";
                    break;
                }

                var isKeyboard = Native.IsKeyboard(device) != 0;
                var isMouse = Native.IsMouse(device) != 0;
                var shouldStop = false;

                if (isKeyboard)
                {
                    keyboardCount++;
                    UpdateModifiers(stroke, ref leftCtrl, ref rightCtrl, ref leftShift, ref rightShift, ref leftAlt, ref rightAlt);
                    var keyDown = (stroke.KeyState & KeyUp) == 0;
                    var extended = (stroke.KeyState & (KeyE0 | KeyE1)) != 0;
                    shouldStop = keyDown && stroke.KeyCode == ScanF12 && extended == false &&
                        (leftCtrl || rightCtrl) && (leftAlt || rightAlt) && (leftShift || rightShift);
                }
                else if (isMouse)
                {
                    mouseCount++;
                }

                // Pass the exact native stroke through before honoring the stop chord.
                if (Native.Send(context, device, ref stroke, 1) <= 0)
                {
                    sendFailure = true;
                    stopReason = "pass-through send failed";
                    break;
                }

                if ((isKeyboard || isMouse) && discoveredDevices.Add(device))
                {
                    var kind = isKeyboard ? "Keyboard" : "Mouse";
                    var hardwareId = ReadHardwareId(context, device);
                    Console.WriteLine($"Detected {kind} device slot {device}: {hardwareId}");
                }

                if (shouldStop)
                {
                    stopReason = "emergency chord";
                    break;
                }

                if (watch.Elapsed - lastReport >= TimeSpan.FromSeconds(5))
                {
                    Console.WriteLine($"Passed through: {keyboardCount} keyboard strokes, {mouseCount} mouse strokes.");
                    lastReport = watch.Elapsed;
                }
            }
        }
        catch (Exception error)
        {
            stopReason = $"exception: {error.GetType().Name}";
            Console.Error.WriteLine($"Probe stopped after an error: {error.Message}");
        }
        finally
        {
            try
            {
                Native.SetFilter(context, keyboardPredicate, FilterNone);
                Native.SetFilter(context, mousePredicate, FilterNone);
            }
            finally
            {
                Native.DestroyContext(context);
                GC.KeepAlive(keyboardPredicate);
                GC.KeepAlive(mousePredicate);
            }
        }

        Console.WriteLine($"Stopped ({stopReason}). Passed through {keyboardCount} keyboard and {mouseCount} mouse strokes.");
        return sendFailure ? 5 : 0;
    }

    private static int? ParseSeconds(string[] args)
    {
        if (args.Length == 0)
            return 60;

        if (args.Length == 2 && args[0] == "--seconds" && int.TryParse(args[1], out var value) && value is >= 1 and <= 300)
            return value;

        return null;
    }

    private static void UpdateModifiers(
        Stroke stroke,
        ref bool leftCtrl,
        ref bool rightCtrl,
        ref bool leftShift,
        ref bool rightShift,
        ref bool leftAlt,
        ref bool rightAlt)
    {
        var down = (stroke.KeyState & KeyUp) == 0;
        var extended = (stroke.KeyState & KeyE0) != 0;

        switch (stroke.KeyCode)
        {
            case ScanLeftCtrl:
                if (extended) rightCtrl = down; else leftCtrl = down;
                break;
            case ScanLeftShift:
                leftShift = down;
                break;
            case ScanRightShift:
                rightShift = down;
                break;
            case ScanAlt:
                if (extended) rightAlt = down; else leftAlt = down;
                break;
        }
    }

    private static string ReadHardwareId(IntPtr context, int device)
    {
        try
        {
            var buffer = new byte[2048];
            var byteCount = Native.GetHardwareId(context, device, buffer, (uint)buffer.Length);
            var safeCount = Math.Min((int)byteCount, buffer.Length) & ~1;
            if (safeCount <= 0)
                return "(hardware ID unavailable)";

            return Encoding.Unicode.GetString(buffer, 0, safeCount).TrimEnd('\0');
        }
        catch
        {
            return "(hardware ID unavailable)";
        }
    }

    [StructLayout(LayoutKind.Explicit, Size = 20)]
    private struct Stroke
    {
        [FieldOffset(0)] public ushort KeyCode;
        [FieldOffset(2)] public ushort KeyState;
    }

    private static class Native
    {
        private const string Dll = "interception.dll";

        [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
        internal delegate int Predicate(int device);

        [DllImport(Dll, EntryPoint = "interception_create_context", CallingConvention = CallingConvention.Cdecl)]
        internal static extern IntPtr CreateContext();

        [DllImport(Dll, EntryPoint = "interception_destroy_context", CallingConvention = CallingConvention.Cdecl)]
        internal static extern void DestroyContext(IntPtr context);

        [DllImport(Dll, EntryPoint = "interception_is_keyboard", CallingConvention = CallingConvention.Cdecl)]
        internal static extern int IsKeyboard(int device);

        [DllImport(Dll, EntryPoint = "interception_is_mouse", CallingConvention = CallingConvention.Cdecl)]
        internal static extern int IsMouse(int device);

        [DllImport(Dll, EntryPoint = "interception_set_filter", CallingConvention = CallingConvention.Cdecl)]
        internal static extern void SetFilter(IntPtr context, Predicate predicate, ushort filter);

        [DllImport(Dll, EntryPoint = "interception_wait_with_timeout", CallingConvention = CallingConvention.Cdecl)]
        internal static extern int WaitWithTimeout(IntPtr context, uint milliseconds);

        [DllImport(Dll, EntryPoint = "interception_receive", CallingConvention = CallingConvention.Cdecl)]
        internal static extern int Receive(IntPtr context, int device, ref Stroke stroke, uint count);

        [DllImport(Dll, EntryPoint = "interception_send", CallingConvention = CallingConvention.Cdecl)]
        internal static extern int Send(IntPtr context, int device, ref Stroke stroke, uint count);

        [DllImport(Dll, EntryPoint = "interception_get_hardware_id", CallingConvention = CallingConvention.Cdecl)]
        internal static extern uint GetHardwareId(IntPtr context, int device, [Out] byte[] buffer, uint bufferSize);
    }
}
