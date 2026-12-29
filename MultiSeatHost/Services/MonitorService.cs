using Microsoft.Win32;
using System.Runtime.InteropServices;

namespace MultiSeatHost.Services;

public sealed record DisplayInfo(string DeviceName, Rectangle Bounds, bool IsPrimary, double DpiScale);
public sealed class MonitorService : IDisposable
{
    [DllImport("user32.dll")] private static extern nint MonitorFromPoint(Point p, uint flags);
    [DllImport("shcore.dll")] private static extern int GetDpiForMonitor(nint monitor, int kind, out uint x, out uint y);
    public event Action? Changed;
    public MonitorService() => SystemEvents.DisplaySettingsChanged += OnChanged;
    private void OnChanged(object? s, EventArgs e) => Changed?.Invoke();
    public void Dispose() => SystemEvents.DisplaySettingsChanged -= OnChanged;

    public DisplayInfo[] List() => Screen.AllScreens.OrderByDescending(s => s.Primary).Select(s =>
    {
        var monitor = MonitorFromPoint(s.Bounds.Location, 2);
        var scale = GetDpiForMonitor(monitor,0,out var x,out _) == 0 ? x / 96d : 1;
        return new DisplayInfo(s.DeviceName, s.Bounds, s.Primary, scale);
    }).ToArray();

    public async Task Identify()
    {
        var overlays = new List<Overlay>();
        try
        {
            foreach (var screen in List())
            {
                var overlay = new Overlay { Bounds = screen.Bounds, Text = (overlays.Count + 1).ToString() };
                overlays.Add(overlay);
                overlay.Show();
            }
            await Task.Delay(3000);
        }
        finally { foreach (var overlay in overlays) overlay.Dispose(); }
    }

    private sealed class Overlay : Form
    {
        public Overlay()
        {
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            TopMost = true;
            BackColor = Color.FromArgb(13,56,61);
            Opacity = .75;
            ShowInTaskbar = false;
        }
        protected override bool ShowWithoutActivation => true;
        protected override CreateParams CreateParams
        {
            get { var p = base.CreateParams; p.ExStyle |= 0x20 | 0x08000000; return p; }
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            using var font = new Font("Segoe UI",130,FontStyle.Bold);
            TextRenderer.DrawText(e.Graphics, Text, font, ClientRectangle, Color.White,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
        }
    }
}
