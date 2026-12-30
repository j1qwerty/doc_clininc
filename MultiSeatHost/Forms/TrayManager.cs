using MultiSeatHost.Services;
using Microsoft.Win32;

namespace MultiSeatHost.Forms;

public sealed class TrayManager : ApplicationContext
{
    private readonly Control ui = new();
    private readonly NotifyIcon icon;
    private readonly LocalApi api;
    private readonly ConfigService config;
    private readonly InputRouterService router;
    private readonly MonitorService monitors;
    private readonly DriverStatus driver;
    private readonly DoctorForm doctor;
    private AssistantForm? assistant;
    private AssistantPointer? pointer;
    private CancellationTokenSource? detection;
    private readonly System.Windows.Forms.Timer trial = new() { Interval = 30000 };
    private bool exiting;
    private bool trialPassed;
    private bool opening;
    private int generation;
    private readonly string marker = Path.Combine(ConfigService.Root,"routing.active");

    public TrayManager(LocalApi api, ConfigService config, InputRouterService router, MonitorService monitors, DriverStatus driver)
    {
        this.api = api;
        this.config = config;
        this.router = router;
        this.monitors = monitors;
        this.driver = driver;
        ui.CreateControl();
        doctor = new DoctorForm(api);
        doctor.Loaded += () =>
        {
            if (!driver.Ready)
                doctor.Notify("driver-error:" + driver.Message + " Log: " + driver.LogPath);
        };
        doctor.FormClosed += (_,_) => ExitThread();
        var menu = new ContextMenuStrip();
        menu.Items.Add("Doctor settings",null,(_,_) => ShowSettings());
        menu.Items.Add("Restart assistant",null,async (_,_) => await Relaunch());
        menu.Items.Add("Release all input",null,(_,_) => Stop());
        menu.Items.Add("Exit Doc Clinic",null,(_,_) => ExitThread());
        icon = new NotifyIcon { Icon=SystemIcons.Application, Text="Doc Clinic", ContextMenuStrip=menu, Visible=true };
        icon.DoubleClick += (_,_) => ShowSettings();
        monitors.Changed += DisplayChanged;
        SystemEvents.SessionSwitch += SessionChanged;
        router.Stopped += RouterStopped;
        trial.Tick += (_,_) => { Stop(); Alert("Mouse test ended. Windows has control of all devices."); };
    }

    public Task<T> OnUi<T>(Func<T> work) => ui.InvokeAsync(work);
    public Task RunOnUi(Func<Task> work) => ui.InvokeAsync(async ct => await work());
    public void Begin(bool auto)
    {
        ui.BeginInvoke(async () =>
        {
            try
            {
                if (auto) await Task.Delay(4000);
                if (exiting) return;
                if (File.Exists(marker) || !driver.Ready) DisablePreference();
                doctor.Bounds = PrimaryArea(false);
                await doctor.Open();
                if (!driver.Ready) Alert(driver.Message);
                await Relaunch();
                doctor.Activate();
            }
            catch (Exception ex)
            {
                ConfigService.Log($"Startup failed ({ex.GetType().Name}, {ex.HResult:X}).");
                MessageBox.Show("Doc Clinic could not open its windows. Check the WebView2 Runtime and repair the app.\n" + ex.Message, "Doc Clinic");
                ExitThread();
            }
        });
    }

    private void ShowSettings()
    {
        if (doctor.IsDisposed) return;
        doctor.WindowState = FormWindowState.Normal;
        doctor.Activate();
        doctor.Notify("settings");
    }

    private Screen? Secondary => Screen.AllScreens.FirstOrDefault(s => !s.Primary && s.DeviceName == config.Current.AssistantMonitorDeviceName);
    private Rectangle PrimaryArea(bool right)
    {
        var rect = (Screen.PrimaryScreen ?? Screen.AllScreens.First()).WorkingArea;
        if (Secondary != null) return rect;
        int split = (int)(rect.Width * .56);
        if (rect.Width < 950) return rect;
        return right ? new Rectangle(rect.Left + split, rect.Top, rect.Width - split, rect.Height)
                     : new Rectangle(rect.Left, rect.Top, split, rect.Height);
    }
    public void Arrange()
    {
        if (assistant is not { IsDisposed: false }) return;
        var screen = Secondary;
        doctor.WindowState = FormWindowState.Normal;
        doctor.Bounds = PrimaryArea(false);
        assistant.Place(screen?.Bounds ?? PrimaryArea(true),screen != null);
    }
    private void DisplayChanged()
    {
        if (exiting) return;
        ui.BeginInvoke(() =>
        {
            if (exiting) return;
            Stop();
            Arrange();
            if (Secondary == null && config.Current.AssistantMonitorDeviceName != null)
                Alert("The assistant is back on the main screen. Check the display in Settings.");
        });
    }
    private void SessionChanged(object sender, SessionSwitchEventArgs e)
    {
        if (!exiting && e.Reason is SessionSwitchReason.SessionLock or SessionSwitchReason.SessionLogoff)
            ui.BeginInvoke(() => Stop());
    }
    public async Task Relaunch()
    {
        if (opening || exiting) return;
        opening = true;
        try
        {
            if (assistant != null) { Stop(); assistant.Dispose(); }
            var window = assistant = new AssistantForm(api);
            window.FormClosing += (_,e) =>
            {
                if (!exiting && e.CloseReason == CloseReason.UserClosing && window.Locked) e.Cancel = true;
            };
            window.FormClosed += (_,_) => { if (!exiting) Stop(); };
            window.Unavailable += () => { if (router.Running) Stop(); };
            window.Resize += (_,_) => { if (window.WindowState == FormWindowState.Minimized && router.Running) Stop(); };
            window.Loaded += () =>
            {
                window.Measure();
                if (config.Current.RoutingEnabled && driver.Ready)
                {
                    try { Start(false); }
                    catch (Exception ex) { Stop(); Alert(ex.Message); }
                }
            };
            window.TrialClicked += () =>
            {
                if (!trial.Enabled || !router.Running) return;
                Stop();
                trialPassed = true;
                doctor.Notify("trial-passed");
            };
            Arrange();
            await window.Open();
            Arrange();
        }
        catch (Exception ex)
        {
            Stop();
            ConfigService.Log($"Assistant failed ({ex.GetType().Name}, {ex.HResult:X}).");
            Alert("Assistant unavailable. Check WebView2 and restart the assistant from the tray.");
        }
        finally { opening = false; }
    }

    public object Status() => new
    {
        config = config.Current, warning = config.Warning, driver, monitorActive = Secondary != null,
        assistantReady = assistant is { Ready:true, IsDisposed:false },
        running = router.Running, testing = trial.Enabled, trialPassed, error = router.LastError,
        binding = detection != null
    };

    public async Task Bind(bool keyboard, CancellationToken ct)
    {
        if (!driver.Ready || detection != null || router.Running) throw new InvalidOperationException("Stop routing and check driver availability before binding.");
        using var cancel = CancellationTokenSource.CreateLinkedTokenSource(ct);
        detection = cancel;
        try
        {
            var id = await router.DetectAsync(keyboard,cancel.Token);
            cancel.Token.ThrowIfCancellationRequested();
            trialPassed = false;
            config.Update(c => keyboard ? c with { AssistantKeyboardHardwareId=id, RoutingEnabled=false }
                                        : c with { AssistantMouseHardwareId=id, RoutingEnabled=false });
        }
        finally { detection = null; }
    }

    public void ClearBindings()
    {
        Stop();
        trialPassed = false;
        config.Update(c => c with { AssistantKeyboardHardwareId=null, AssistantMouseHardwareId=null, RoutingEnabled=false });
    }
    public void Start(bool test)
    {
        var c = config.Current;
        if (!driver.Ready || detection != null || router.Running || c.AssistantMouseHardwareId == null)
            throw new InvalidOperationException("Check the driver and bind one assistant mouse first.");
        if (assistant is not { Ready:true, Visible:true, IsDisposed:false } window || window.WindowState == FormWindowState.Minimized)
            throw new InvalidOperationException("Reopen the assistant window before starting.");
        if (!test && !trialPassed && !c.RoutingEnabled)
            throw new InvalidOperationException("Complete the assistant mouse test first.");
        File.WriteAllText(marker,"Active");
        var session = ++generation;
        if (test) { trialPassed = false; window.ResetTrial(); trial.Start(); }
        window.Notify(test ? "trial" : "routing");
        try
        {
            router.Start(c.AssistantMouseHardwareId,c.AssistantKeyboardHardwareId,c.CursorSensitivity,window.Viewport,
                (method,payload) => window.Dispatch(method,payload,() => generation == session && router.Running),
                c.PointerCurve, c.TargetSlowdown, window.TargetRects);
            pointer = new AssistantPointer(window, router);
            if (!test) config.Update(old => old with { RoutingEnabled=true });
        }
        catch { Stop(); throw; }
    }
    private void RouterStopped()
    {
        if (exiting) return;
        var session = Volatile.Read(ref generation);
        ui.BeginInvoke(() =>
        {
            if (session != generation || exiting || router.Running) return;
            Stop();
            ConfigService.Log("Input released. " + (router.LastError ?? "Emergency stop."));
            Alert(router.LastError ?? "Emergency stop. All devices returned to Windows.");
            doctor.Notify("stopped");
        });
    }
    private void DisablePreference()
    {
        if (config.Current.RoutingEnabled) config.Update(c => c with { RoutingEnabled=false });
    }
    public void Stop()
    {
        generation++;
        detection?.Cancel();
        trial.Stop();
        router.Stop();
        generation++;
        pointer?.Dispose();
        pointer = null;
        if (assistant is { IsDisposed:false }) assistant.Notify("released");
        try
        {
            if (!exiting) DisablePreference();
            if (!router.Running) File.Delete(marker);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        { Alert("Could not save routing state. Check folder permissions."); }
    }
    private void Alert(string message) => icon.ShowBalloonTip(5000,"Doc Clinic",message,ToolTipIcon.Info);
    protected override void ExitThreadCore()
    {
        if (exiting) return;
        exiting = true;
        Stop();
        router.Stopped -= RouterStopped;
        monitors.Changed -= DisplayChanged;
        SystemEvents.SessionSwitch -= SessionChanged;
        assistant?.Dispose();
        doctor.Dispose();
        trial.Dispose();
        icon.Visible = false;
        icon.ContextMenuStrip?.Dispose();
        icon.Dispose();
        ui.Dispose();
        base.ExitThreadCore();
    }
}
