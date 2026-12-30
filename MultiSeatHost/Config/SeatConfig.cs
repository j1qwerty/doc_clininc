namespace MultiSeatHost.Config;

public sealed record SeatConfig
{
    public int Version { get; init; } = 1;
    public string? AssistantMonitorDeviceName { get; init; }
    public string? AssistantMouseHardwareId { get; init; }
    public string? AssistantKeyboardHardwareId { get; init; }
    public bool AutoStartEnabled { get; init; }
    public double CursorSensitivity { get; init; } = 1;
    public string PointerCurve { get; init; } = "epp";
    public bool TargetSlowdown { get; init; } = true;
    public bool SetupComplete { get; init; }
    public int SetupStep { get; init; }
    public bool RoutingEnabled { get; init; }
}
