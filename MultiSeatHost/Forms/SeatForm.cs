using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using MultiSeatHost.Services;
using System.Text.Json;

namespace MultiSeatHost.Forms;

public class SeatForm(string role, string key) : Form
{
    protected readonly WebView2 Browser = new() { Dock = DockStyle.Fill };
    public bool Ready { get; private set; }
    public event Action? Unavailable;
    public event Action? Loaded;
    protected virtual void ReceiveMessage(string json) { }

    public async Task Open()
    {
        Text = $"Doc Clinic  ·  {role}";
        StartPosition = FormStartPosition.Manual;
        MinimumSize = new Size(380,360);
        Controls.Add(Browser);
        Show();
        var env = await CoreWebView2Environment.CreateAsync(null,Path.Combine(ConfigService.Root,"WebView_" + role));
        if (IsDisposed) return;
        await Browser.EnsureCoreWebView2Async(env);
        if (IsDisposed) return;
        var core = Browser.CoreWebView2;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;
        core.Settings.IsZoomControlEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsPasswordAutosaveEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
        core.WebResourceRequested += (_,e) =>
        {
            if (Local(e.Request.Uri)) e.Request.Headers.SetHeader(LocalApi.Header,key);
            else e.Response = env.CreateWebResourceResponse(null,403,"Blocked","");
        };
        core.NavigationStarting += (_,e) =>
        {
            if (!Local(e.Uri) || new Uri(e.Uri).AbsolutePath != "/" + role.ToLowerInvariant() + "/")
            { e.Cancel = true; return; }
            Ready = false;
            Unavailable?.Invoke();
        };
        core.NewWindowRequested += (_,e) => e.Handled = true;
        core.PermissionRequested += (_,e) => e.State = CoreWebView2PermissionState.Deny;
        core.WebMessageReceived += (_,e) =>
        {
            if (Local(e.Source)) ReceiveMessage(e.WebMessageAsJson);
        };
        core.ProcessFailed += (_,_) =>
        {
            Ready = false;
            Unavailable?.Invoke();
            ConfigService.Log($"{role} WebView process failure.");
        };
        core.NavigationCompleted += (_,e) =>
        {
            Ready = e.IsSuccess;
            if (Ready) Loaded?.Invoke();
            else { Unavailable?.Invoke(); ConfigService.Log($"{role} navigation failed ({e.WebErrorStatus})."); }
        };
        core.Navigate(LocalApi.Origin + "/" + role.ToLowerInvariant() + "/");
    }

    private static bool Local(string uri) => Uri.TryCreate(uri, UriKind.Absolute, out var target)
        && target.GetLeftPart(UriPartial.Authority) == LocalApi.Origin;

    public void Notify(string value)
    {
        if (Ready && !IsDisposed) Browser.CoreWebView2.PostWebMessageAsString(value);
    }
}

public sealed class DoctorForm(LocalApi api) : SeatForm("Doctor",api.Doctor);

public sealed class AssistantForm(LocalApi api) : SeatForm("Assistant",api.Assistant)
{
    public event Action? TrialClicked;
    private (double X, double Y, long Time)? routedRelease;
    private volatile RectangleF[] interactiveRects = [];
    public RectangleF[] TargetRects() => interactiveRects;
    public void ResetTrial() => routedRelease = null;

    protected override void ReceiveMessage(string json)
    {
        using var doc = JsonDocument.Parse(json);
        var message = doc.RootElement;
        if (message.ValueKind != JsonValueKind.Object) return;
        if (message.TryGetProperty("targetRects", out var rectArray) && rectArray.ValueKind == JsonValueKind.Array)
        {
            var list = new List<RectangleF>(Math.Min(rectArray.GetArrayLength(), 200));
            foreach (var r in rectArray.EnumerateArray())
            {
                if (list.Count >= 200) break;
                if (r.ValueKind == JsonValueKind.Array && r.GetArrayLength() == 4 &&
                    r[0].ValueKind == JsonValueKind.Number && r[1].ValueKind == JsonValueKind.Number &&
                    r[2].ValueKind == JsonValueKind.Number && r[3].ValueKind == JsonValueKind.Number)
                {
                    float w = r[2].GetSingle(), h = r[3].GetSingle();
                    if (w > 0 && h > 0 && float.IsFinite(w) && float.IsFinite(h))
                        list.Add(new RectangleF(r[0].GetSingle(), r[1].GetSingle(), w, h));
                }
            }
            interactiveRects = [.. list];
            return;
        }
        if (routedRelease is not { } release || Environment.TickCount64 - release.Time > 750) return;
        if (!message.TryGetProperty("trialClick", out var click) || click.ValueKind != JsonValueKind.True ||
            !message.TryGetProperty("x", out var x) || !message.TryGetProperty("y", out var y) ||
            x.ValueKind != JsonValueKind.Number || y.ValueKind != JsonValueKind.Number) return;
        if (Math.Abs(release.X - x.GetDouble()) <= 1 && Math.Abs(release.Y - y.GetDouble()) <= 1)
        {
            ResetTrial();
            TrialClicked?.Invoke();
        }
    }

    private sealed record Dimensions(int W, int H, double Scale);
    private volatile Dimensions size = new(0,0,1);
    public (int Width,int Height,double Scale) Viewport()
    {
        var d = size;
        return (d.W,d.H,d.Scale);
    }
    public void Measure() => size = new(Browser.ClientSize.Width,Browser.ClientSize.Height,DeviceDpi / 96d);
    public bool Locked { get; private set; }

    public void Place(Rectangle bounds, bool locked)
    {
        Locked = locked;
        WindowState = FormWindowState.Normal;
        FormBorderStyle = locked ? FormBorderStyle.None : FormBorderStyle.Sizable;
        TopMost = locked;
        Bounds = bounds;
        Measure();
    }

    protected override void OnResize(EventArgs e)
    {
        base.OnResize(e);
        if (Browser != null) Measure();
    }

    public async Task Dispatch(string method, object payload, Func<bool>? current = null)
    {
        var data = JsonSerializer.SerializeToElement(payload);
        var json = data.GetRawText();
        Task? sent = null;
        await InvokeAsync(() =>
        {
            if (current != null && !current()) return;
            if (!Ready || !Visible || WindowState == FormWindowState.Minimized)
                throw new InvalidOperationException("Assistant window is unavailable.");
            if (method == "Input.dispatchMouseEvent" && data.GetProperty("type").GetString() == "mouseReleased" &&
                data.GetProperty("button").GetString() == "left")
                routedRelease = (data.GetProperty("x").GetDouble(),data.GetProperty("y").GetDouble(),Environment.TickCount64);
            sent = Browser.CoreWebView2.CallDevToolsProtocolMethodAsync(method, json);
        });
        if (sent != null) await sent;
    }
}
