using System.Net;
using System.Security.Principal;
using Microsoft.AspNetCore.Hosting;
using MultiSeatHost.Forms;
using MultiSeatHost.Services;

namespace MultiSeatHost;

internal static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        using var instance = new Mutex(true,@"Local\DocClinic-" + WindowsIdentity.GetCurrent().User?.Value, out var created);
        if (!created) return 0;
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        WebApplication? app = null;
        InputRouterService? router = null;
        try
        {
            var builder = WebApplication.CreateBuilder(new WebApplicationOptions
            {
                ContentRootPath=AppContext.BaseDirectory,
                WebRootPath=Path.Combine(AppContext.BaseDirectory,"wwwroot"),
                EnvironmentName=Environments.Production
            });
            builder.Configuration.Sources.Clear();
            builder.Logging.ClearProviders();
            builder.WebHost.ConfigureKestrel(server =>
            {
                server.AddServerHeader = false;
                server.Limits.MaxRequestBodySize = 7_100_000;
                server.Listen(IPAddress.Loopback,5055);
            });
            builder.Services.AddControllers();
            builder.Services.AddSingleton<LocalApi>();
            builder.Services.AddSingleton<ClinicWorker>();
            builder.Services.AddSingleton<ConfigService>();
            builder.Services.AddSingleton<MonitorService>();
            builder.Services.AddSingleton<InputRouterService>();
            builder.Services.AddSingleton<StartupService>();
            builder.Services.AddSingleton<DriverService>();
            builder.Services.AddSingleton(sp => sp.GetRequiredService<DriverService>().Check());
            builder.Services.AddSingleton<TrayManager>();
            app = builder.Build();
            var services = app.Services;
            _ = services.GetRequiredService<DriverStatus>();
            router = services.GetRequiredService<InputRouterService>();
            var clinic = services.GetRequiredService<ClinicWorker>();
            var check = clinic.Request("doctor","","GET","/api/setup").GetAwaiter().GetResult();
            if (check.GetProperty("status").GetInt32() != 200) throw new IOException("Clinic initialization failed.");
            app.Use(services.GetRequiredService<LocalApi>().Guard);
            app.UseStaticFiles();
            app.MapControllers();
            app.MapMethods("/api/{**path}",["GET","POST","PUT","DELETE"],clinic.Forward);
            app.MapFallbackToFile("/doctor/{*path:nonfile}","index.html");
            app.MapFallbackToFile("/assistant/{*path:nonfile}","index.html");
            app.StartAsync().GetAwaiter().GetResult();
            var tray = services.GetRequiredService<TrayManager>();
            tray.Begin(args.Contains("--autostart"));
            Application.Run(tray);
            return 0;
        }
        catch (Exception ex)
        {
            ConfigService.Log($"Startup error ({ex.GetType().Name}, {ex.HResult:X}).");
            MessageBox.Show($"Doc Clinic could not start.\n{ex.Message}\n\nCheck that local port 5055 is free and the app package is complete.\n{ConfigService.Root}\\host.log","Doc Clinic");
            return 1;
        }
        finally
        {
            router?.Stop();
            if (app != null)
            {
                app.StopAsync(TimeSpan.FromSeconds(3)).GetAwaiter().GetResult();
                app.DisposeAsync().AsTask().GetAwaiter().GetResult();
            }
            instance.ReleaseMutex();
        }
    }
}
