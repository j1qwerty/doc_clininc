using System.Runtime.InteropServices;
using System.Security.Cryptography;

namespace MultiSeatHost.Services;

/// <summary>Result of a non-intercepting Interception capability check.</summary>
public sealed record DriverStatus(bool Ready, string Message, string LogPath);

/// <summary>
/// Checks that the application's pinned x64 Interception user-mode library can be loaded
/// and that it can create a driver context. This class never installs a driver or applies
/// capture filters. Call Check once during each application startup.
/// </summary>
public sealed class DriverService
{
    private const string DllName = "interception.dll";
    // SHA-256 of the reviewed local Interception v1.0.1 x64 user-mode DLL. Updates require review.
    private const string ExpectedDllSha256 = "AB88164C11B1B48488772D4C3BFAA4509D5B0AE9DBC5A691DC4F96F0260443C8";
    private static readonly object LogLock = new();

    public DriverStatus Check()
    {
        var logPath = GetLogPath();
        IntPtr library = IntPtr.Zero;
        IntPtr context = IntPtr.Zero;
        string message;
        var ready = false;

        try
        {
            if (!Environment.Is64BitProcess)
            {
                message = "Input routing is unavailable: this application process is not x64.";
            }
            else
            {
                var dllPath = Path.Combine(AppContext.BaseDirectory, DllName);
                if (!File.Exists(dllPath))
                {
                    message = "Input routing is unavailable: the approved x64 driver library is not installed with the application.";
                }
                else
                {
                    var actualHash = Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(dllPath)));
                    if (!string.Equals(actualHash, ExpectedDllSha256, StringComparison.OrdinalIgnoreCase))
                    {
                        message = "Input routing is unavailable: the local x64 driver DLL does not match the reviewed v1.0.1 build.";
                    }
                    else
                    {
                        library = NativeLibrary.Load(dllPath);
                        var create = GetExport<CreateContext>(library, "interception_create_context");
                        var destroy = GetExport<DestroyContext>(library, "interception_destroy_context");
                        context = create();
                        if (context == IntPtr.Zero)
                        {
                            message = "The Interception library loaded, but no driver context is available. The driver may be missing or blocked.";
                        }
                        else
                        {
                            destroy(context);
                            context = IntPtr.Zero;
                            ready = true;
                            message = "The x64 Interception library loaded and its driver context is available. No input filters were enabled.";
                        }
                    }
                }
            }
        }
        catch (BadImageFormatException)
        {
            message = "Input routing is unavailable: the bundled driver library is not a valid x64 DLL.";
        }
        catch (DllNotFoundException)
        {
            message = "Input routing is unavailable: a required native dependency could not be loaded.";
        }
        catch (EntryPointNotFoundException)
        {
            message = "Input routing is unavailable: the bundled DLL does not expose the expected Interception API.";
        }
        catch (Exception ex)
        {
            message = $"Input routing check failed ({ex.GetType().Name}). See the local diagnostic log.";
        }
        finally
        {
            if (context != IntPtr.Zero && library != IntPtr.Zero)
            {
                try { GetExport<DestroyContext>(library, "interception_destroy_context")(context); }
                catch { /* Best-effort native cleanup. */ }
            }
            if (library != IntPtr.Zero)
                NativeLibrary.Free(library);
        }

        AppendLog(logPath, ready, message);
        return new DriverStatus(ready, message, logPath);
    }

    private static T GetExport<T>(IntPtr library, string name) where T : Delegate =>
        Marshal.GetDelegateForFunctionPointer<T>(NativeLibrary.GetExport(library, name));

    private static string GetLogPath()
    {
        var root = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (string.IsNullOrWhiteSpace(root)) root = Path.GetTempPath();
        return Path.Combine(root, "MultiSeatHost", "logs", "driver-check.log");
    }

    private static void AppendLog(string path, bool ready, string message)
    {
        try
        {
            lock (LogLock)
            {
                Directory.CreateDirectory(Path.GetDirectoryName(path)!);
                if (File.Exists(path) && new FileInfo(path).Length > 256 * 1024)
                {
                    var previous = path + ".previous";
                    if (File.Exists(previous)) File.Delete(previous);
                    File.Move(path, previous);
                }
                File.AppendAllText(path,
                    $"{DateTimeOffset.Now:O} result={(ready ? "ready" : "unavailable")} message={message}{Environment.NewLine}");
            }
        }
        catch { /* Keep the status available if logs cannot be written. */ }
    }

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate IntPtr CreateContext();

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate void DestroyContext(IntPtr context);
}
