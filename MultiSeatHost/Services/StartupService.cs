using Microsoft.Win32;

namespace MultiSeatHost.Services;

public sealed class StartupService
{
    private const string PathKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string Name = "DocClinic.MultiSeatHost";
    private static string Command => $"\"{Environment.ProcessPath}\" --autostart";
    public bool Enabled => Registry.CurrentUser.OpenSubKey(PathKey)?.GetValue(Name) as string == Command;
    public void Set(bool enabled)
    {
        using var key = Registry.CurrentUser.CreateSubKey(PathKey);
        if (enabled) key.SetValue(Name, Command);
        else key.DeleteValue(Name, false);
    }
}
