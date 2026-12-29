using System.Collections.Concurrent;
using System.Diagnostics;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;

namespace MultiSeatHost.Services;

// The existing SQLite domain runs as a private child. Only Kestrel has a listening socket.
public sealed class ClinicWorker : IDisposable
{
    private readonly Process process;
    private readonly ConcurrentDictionary<long,TaskCompletionSource<JsonElement>> pending = new();
    private readonly ConcurrentDictionary<Guid,Channel<string>> clients = new();
    private readonly SemaphoreSlim writing = new(1);
    private long sequence;
    private volatile bool closed;

    public ClinicWorker()
    {
        var folder = Path.Combine(AppContext.BaseDirectory,"clinic");
        var utf8 = new UTF8Encoding(false);
        var start = new ProcessStartInfo(Path.Combine(folder,"node.exe"))
        {
            WorkingDirectory = folder, CreateNoWindow = true, UseShellExecute = false,
            RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true,
            StandardInputEncoding = utf8, StandardOutputEncoding = utf8,
            ArgumentList = { "--no-warnings", "server.mjs", Path.Combine(ConfigService.Root,"records") }
        };
        start.Environment.Remove("NODE_OPTIONS");
        start.Environment.Remove("NODE_PATH");
        process = Process.Start(start) ?? throw new IOException("Clinic worker failed to start.");
        process.ErrorDataReceived += (_,e) => { if (e.Data != null) ConfigService.Log("Clinic worker diagnostic. Check that the data folder is writable and the package is complete."); };
        process.BeginErrorReadLine();
        _ = ReadReplies();
    }

    private async Task ReadReplies()
    {
        try
        {
            while (await process.StandardOutput.ReadLineAsync().ConfigureAwait(false) is { } line)
            {
                var reply = JsonSerializer.Deserialize<JsonElement>(line);
                if (reply.TryGetProperty("event", out var ev))
                {
                    if (ev.GetString() is "view" or "change")
                        foreach (var stream in clients.Values) stream.Writer.TryWrite(ev.GetString()!);
                }
                else if (pending.TryRemove(reply.GetProperty("id").GetInt64(), out var completion))
                    completion.TrySetResult(reply);
            }
        }
        catch (Exception ex) { ConfigService.Log($"Worker pipe failed ({ex.GetType().Name})."); }
        finally
        {
            closed = true;
            foreach (var work in pending.Values) work.TrySetException(new IOException("Clinic worker disconnected."));
            foreach (var stream in clients.Values) stream.Writer.TryComplete();
        }
    }

    public async Task<JsonElement> Request(string seat, string token, string method, string path, object? body = null)
    {
        var id = Interlocked.Increment(ref sequence);
        var completion = new TaskCompletionSource<JsonElement>(TaskCreationOptions.RunContinuationsAsynchronously);
        pending[id] = completion;
        try
        {
            if (closed) throw new IOException("Clinic worker is offline.");
            var line = JsonSerializer.Serialize(new { id, seat, token, method, path, body = body ?? new {} });
            await writing.WaitAsync().ConfigureAwait(false);
            try { await process.StandardInput.WriteLineAsync(line).ConfigureAwait(false); }
            finally { writing.Release(); }
            return await completion.Task.WaitAsync(TimeSpan.FromSeconds(45)).ConfigureAwait(false);
        }
        finally { pending.TryRemove(id,out _); }
    }

    public async Task Forward(HttpContext ctx)
    {
        var request = ctx.Request;
        var response = ctx.Response;
        var seat = (string)ctx.Items["seat"]!;
        var token = request.Cookies["clinic"] ?? "";
        if (request.Path == "/api/events")
        {
            var me = await Request(seat,token,"GET","/api/me");
            if (me.GetProperty("status").GetInt32() != 200) { response.StatusCode = 401; return; }
            var key = Guid.NewGuid();
            var stream = Channel.CreateBounded<string>(new BoundedChannelOptions(32){ FullMode = BoundedChannelFullMode.DropOldest });
            clients[key] = stream;
            try
            {
                response.ContentType = "text/event-stream";
                await response.WriteAsync(": connected\n\n",ctx.RequestAborted);
                await response.WriteAsync("event: change\ndata: {}\n\n",ctx.RequestAborted);
                await foreach (var signal in stream.Reader.ReadAllAsync(ctx.RequestAborted))
                    await response.WriteAsync($"event: {signal}\ndata: {{}}\n\n",ctx.RequestAborted);
            }
            finally { clients.TryRemove(key,out _); }
            return;
        }
        object? body = request.Method == "GET" ? null : await request.ReadFromJsonAsync<JsonElement>();
        var result = await Request(seat,token,request.Method,request.Path + request.QueryString.Value,body);
        response.StatusCode = result.GetProperty("status").GetInt32();
        if (result.TryGetProperty("token",out var auth) && auth.ValueKind == JsonValueKind.String)
        {
            if (string.IsNullOrEmpty(auth.GetString())) response.Cookies.Delete("clinic");
            else response.Cookies.Append("clinic",auth.GetString()!,new CookieOptions { HttpOnly=true, SameSite=SameSiteMode.Strict, Path="/" });
        }
        if (result.TryGetProperty("base64",out var raw))
        {
            response.ContentType = result.GetProperty("contentType").GetString();
            if (result.TryGetProperty("disposition",out var disposition)) response.Headers.ContentDisposition = disposition.GetString();
            await response.Body.WriteAsync(raw.GetBytesFromBase64(),ctx.RequestAborted);
        }
        else await response.WriteAsJsonAsync(result.GetProperty("body"));
    }

    public void Dispose()
    {
        if (!process.HasExited)
        {
            process.StandardInput.Close();
            if (!process.WaitForExit(3000)) process.Kill(true);
        }
        process.Dispose();
    }
}
