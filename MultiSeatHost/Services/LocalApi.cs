using System.Net;
using System.Security.Cryptography;

namespace MultiSeatHost.Services;

public sealed class LocalApi
{
    public const string Origin = "http://127.0.0.1:5055";
    public const string Header = "X-Clinic-Window";
    public readonly string Doctor = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
    public readonly string Assistant = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));

    public async Task Guard(HttpContext ctx, RequestDelegate next)
    {
        var req = ctx.Request;
        var key = req.Headers[Header].ToString();
        var seat = key == Doctor ? "doctor" : key == Assistant ? "assistant" : null;
        var res = ctx.Response;
        res.Headers.CacheControl = "no-store";
        res.Headers.XContentTypeOptions = "nosniff";
        res.Headers.ContentSecurityPolicy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
        if (seat == null || !IPAddress.Loopback.Equals(ctx.Connection.RemoteIpAddress) ||
            req.Host.Value != "127.0.0.1:5055" || (req.Headers.Origin.Count != 0 && req.Headers.Origin != Origin) ||
            (req.Method != "GET" && (!req.HasJsonContentType() || req.Headers.Origin != Origin)))
        {
            res.StatusCode = 403;
            await res.WriteAsJsonAsync(new { error = "Use the Doc Clinic desktop window." });
            return;
        }
        ctx.Items["seat"] = seat;
        try
        {
            if (req.Path.StartsWithSegments("/api/seat"))
            {
                var worker = ctx.RequestServices.GetRequiredService<ClinicWorker>();
                if (seat != "doctor" || (await worker.Request(seat,req.Cookies["clinic"] ?? "","GET","/api/me")).GetProperty("status").GetInt32() != 200)
                {
                    res.StatusCode = 403;
                    await res.WriteAsJsonAsync(new { error = "Sign in at the doctor window." });
                    return;
                }
            }
            await next(ctx);
        }
        catch (OperationCanceledException) when (ctx.RequestAborted.IsCancellationRequested) { }
        catch (Exception ex)
        {
            ConfigService.Log($"Request failed ({ex.GetType().Name}).");
            if (res.HasStarted) { ctx.Abort(); return; }
            res.StatusCode = ex is System.Text.Json.JsonException ? 400 : 503;
            await res.WriteAsJsonAsync(new { error = "Could not complete the request. Check the clinic status before retrying." });
        }
    }
}
