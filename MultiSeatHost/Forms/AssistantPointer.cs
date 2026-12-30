using MultiSeatHost.Services;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;

namespace MultiSeatHost.Forms;

// A click-through, nonactivating owned window. Its hotspot tracks the newest
// sample even if Chromium is still processing an earlier hover event.
internal sealed class AssistantPointer : Form
{
    [DllImport("user32.dll")]
    private static extern bool SetWindowPos(nint window, nint insertAfter, int x, int y, int width, int height, uint flags);

    private readonly System.Windows.Forms.Timer refresh = new() { Interval = 8 };
    private readonly InputRouterService router;
    private readonly AssistantForm target;
    private Point? previous;

    public AssistantPointer(AssistantForm target, InputRouterService router)
    {
        this.router = router;
        this.target = target;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        AutoScaleMode = AutoScaleMode.None;
        BackColor = TransparencyKey = Color.Magenta;
        Size = new Size(28,34);
        TopMost = target.Locked;
        Location = target.PointToScreen(router.Pointer);
        refresh.Tick += (_,_) => Follow();
        Show(target);
        refresh.Start();
    }

    protected override bool ShowWithoutActivation => true;
    protected override CreateParams CreateParams
    {
        get
        {
            var p = base.CreateParams;
            p.ExStyle |= 0x08000000 | 0x00080000 | 0x20 | 0x80;
            return p;
        }
    }

    private void Follow()
    {
        if (target.IsDisposed || !router.Running) { Hide(); refresh.Stop(); return; }
        var pos = target.PointToScreen(router.Pointer);
        if (pos == previous) return;
        previous = pos;
        // SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOOWNERZORDER
        SetWindowPos(Handle,0,pos.X-1,pos.Y-1,0,0,0x215);
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        Point[] shape = [new(2,2),new(2,26),new(9,20),new(14,31),new(20,28),new(15,17),new(24,17)];
        using var edge = new Pen(Color.White,3) { LineJoin = LineJoin.Round };
        using var fill = new SolidBrush(Color.FromArgb(0,134,94));
        e.Graphics.DrawPolygon(edge,shape);
        e.Graphics.FillPolygon(fill,shape);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) refresh.Dispose();
        base.Dispose(disposing);
    }
}
