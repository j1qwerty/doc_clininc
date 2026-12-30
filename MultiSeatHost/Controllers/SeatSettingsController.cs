using Microsoft.AspNetCore.Mvc;
using MultiSeatHost.Forms;
using MultiSeatHost.Services;

namespace MultiSeatHost.Controllers;

[ApiController, Route("api/seat")]
public sealed class SeatSettingsController(TrayManager tray, ConfigService config, MonitorService displays,
    StartupService startup, InputRouterService router, DriverStatus driver) : ControllerBase
{
    public record Change(string? DeviceName=null,bool? Enabled=null,double? Sensitivity=null,int? Step=null,string? Curve=null,bool? TargetSlowdown=null);
    [HttpGet("status")]
    public Task<object> Status() => tray.OnUi(tray.Status);
    [HttpGet("monitors")]
    public Task<DisplayInfo[]> Monitors() => tray.OnUi(displays.List);

    /// <summary>Mice and keyboards the input driver can see, for the Displays &amp; input panel.
    /// Never sets filters, so it is safe while routing runs. Anonymous types serialize camelCase.</summary>
    [HttpGet("devices")]
    public IActionResult Devices()
    {
        if (!driver.Ready)
            return Ok(new { driverReady = false, mice = Array.Empty<object>(), keyboards = Array.Empty<object>() });
        try
        {
            var all = router.ListDevices();
            return Ok(new
            {
                driverReady = true,
                mice = all.Where(d => d.IsMouse).Select(d => new { hardwareId = d.HardwareId, slot = d.Slot }),
                keyboards = all.Where(d => !d.IsMouse).Select(d => new { hardwareId = d.HardwareId, slot = d.Slot })
            });
        }
        catch (Exception e) when (e is InvalidOperationException or IOException)
        {
            return BadRequest(new { error = e.Message });
        }
    }

    [HttpPost("{**actionName}")]
    public async Task<IActionResult> ChangeSeat(string actionName, Change change, CancellationToken ct)
    {
        try
        {
            await tray.RunOnUi(async () =>
            {
                switch (actionName)
                {
                    case "monitors/identify": await displays.Identify(); break;
                    case "monitors/select":
                        if (change.DeviceName != null && !displays.List().Any(s => !s.IsPrimary && s.DeviceName == change.DeviceName))
                            throw new InvalidOperationException("Select a connected secondary screen or use side by side.");
                        tray.Stop();
                        config.Update(c => c with { AssistantMonitorDeviceName=change.DeviceName });
                        tray.Arrange();
                        break;
                    case "bind/mouse": case "bind/keyboard": await tray.Bind(actionName == "bind/keyboard",ct); break;
                    case "unbind/mouse":
                        tray.Stop();
                        config.Update(c => c with { AssistantMouseHardwareId=null, RoutingEnabled=false });
                        break;
                    case "unbind/keyboard":
                        tray.Stop();
                        config.Update(c => c with { AssistantKeyboardHardwareId=null, RoutingEnabled=false });
                        break;
                    case "unbind-all": tray.ClearBindings(); break;
                    case "stop": tray.Stop(); break;
                    case "test": tray.Start(true); break;
                    case "enable": tray.Start(false); break;
                    case "autostart" when change.Enabled is bool enabled:
                        var old = startup.Enabled;
                        startup.Set(enabled);
                        try { config.Update(c => c with { AutoStartEnabled=enabled }); }
                        catch { startup.Set(old); throw; }
                        break;
                    case "sensitivity" when change.Sensitivity is >= .2 and <= 4:
                        if (router.Running) throw new InvalidOperationException("Stop routing before adjusting sensitivity.");
                        config.Update(c => c with { CursorSensitivity=change.Sensitivity.Value });
                        break;
                    case "pointer":
                        if (router.Running) throw new InvalidOperationException("Stop routing before adjusting pointer feel.");
                        config.Update(c => c with
                        {
                            CursorSensitivity = change.Sensitivity is >= .2 and <= 4 ? change.Sensitivity.Value : c.CursorSensitivity,
                            PointerCurve = change.Curve != null ? PointerCurve.ModeId(PointerCurve.ParseMode(change.Curve)) : c.PointerCurve,
                            TargetSlowdown = change.TargetSlowdown ?? c.TargetSlowdown
                        });
                        break;
                    case "relaunch-assistant": await tray.Relaunch(); break;
                    case "setup" when change.Step is >= 0 and <= 3:
                        config.Update(c => c with { SetupStep=change.Step.Value, SetupComplete=change.Enabled == true });
                        break;
                    default: throw new ArgumentException("Unknown setting or invalid value.");
                }
            });
            return Ok(await Status());
        }
        catch (Exception e) when (e is InvalidOperationException or TimeoutException or ArgumentException or OperationCanceledException)
        {
            return BadRequest(new { error = e is OperationCanceledException ? "Device detection cancelled." : e.Message });
        }
    }
}
