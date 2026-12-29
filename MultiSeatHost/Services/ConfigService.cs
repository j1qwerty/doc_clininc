using MultiSeatHost.Config;
using System.Text.Json;

namespace MultiSeatHost.Services;

public sealed class ConfigService
{
    public static readonly string Root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MultiSeatHost");
    private readonly string file = Path.Combine(Root, "seat-config.json");
    private readonly object gate = new();
    private volatile SeatConfig current;
    public SeatConfig Current => current;
    public string? Warning { get; }

    public ConfigService()
    {
        Directory.CreateDirectory(Root);
        var loaded = Read(file);
        current = loaded ?? new SeatConfig();
        if (!File.Exists(file) && !File.Exists(file + ".bak")) return;
        if (loaded is null)
        {
            current = (Read(file + ".bak") ?? new SeatConfig()) with { RoutingEnabled = false };
            Warning = "Seat settings were damaged. Check your devices before enabling routing again.";
        }
    }

    private static SeatConfig? Read(string path)
    {
        try
        {
            var c = JsonSerializer.Deserialize<SeatConfig>(File.ReadAllBytes(path));
            return c is { Version: 1, CursorSensitivity: >= 0.2 and <= 4, SetupStep: >= 0 and <= 3 } ? c : null;
        }
        catch (Exception e) when (e is IOException or JsonException or UnauthorizedAccessException) { return null; }
    }

    public void Update(Func<SeatConfig,SeatConfig> change)
    {
        lock (gate)
        {
            var next = change(current);
            var temp = file + ".writing";
            using (var output = File.Create(temp))
            {
                JsonSerializer.Serialize(output, next);
                output.Flush(true);
            }
            if (Read(file) != null) File.Replace(temp, file, file + ".bak");
            else File.Move(temp, file, true);
            current = next;
        }
    }

    public static void Log(string message)
    {
        try
        {
            Directory.CreateDirectory(Root);
            File.AppendAllText(Path.Combine(Root,"host.log"), $"{DateTimeOffset.Now:u} {message}{Environment.NewLine}");
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }
}
