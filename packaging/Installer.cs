using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;
using System.Runtime.InteropServices;

internal static class Installer
{
    const string DriverHash = "E137863A79DA797F08E7A137280FF2A123809044A888FD75CE9C973198915ABE";
    static string Root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "MultiSeatHost");
    static string Log = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MultiSeatHost", "logs", "driver-setup.log");
    static Form form; static Label status; static ProgressBar bar;
    static bool setupStarted;

    [STAThread] static int Main(string[] args)
    {
        try {
            if (args.Length == 1 && args[0] == "--verify-only") { VerifyPayload(); Console.WriteLine("Embedded payload verified."); return 0; }
            Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
            BuildWindow();
            Install();
            return 0;
        } catch (Exception ex) {
            if (setupStarted) WriteLog("Setup failed: " + ex.GetType().Name);
            if (form != null) MessageBox.Show(form, "MultiSeatHost setup could not finish. See the local log: " + Log, "MultiSeatHost setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
            else Console.Error.WriteLine(ex.Message);
            return 1;
        }
    }
    static void BuildWindow() {
        form = new Form { Text = "MultiSeatHost setup", Width = 440, Height = 150, FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false, StartPosition = FormStartPosition.CenterScreen };
        status = new Label { Left = 18, Top = 18, Width = 390, Height = 36, Text = "Preparing your per-user installation…" };
        bar = new ProgressBar { Left = 18, Top = 68, Width = 390, Height = 20, Minimum = 0, Maximum = 100, Style = ProgressBarStyle.Continuous };
        form.Controls.Add(status); form.Controls.Add(bar); form.Show(); Application.DoEvents();
    }
    static void Step(string text, int value) { status.Text = text; bar.Value = Math.Max(0, Math.Min(100, value)); Application.DoEvents(); }
    static Stream Payload() { Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("MultiSeatHost.Payload.zip"); if (s == null) throw new InvalidDataException("Embedded payload is missing."); return s; }
    static void VerifyPayload() {
        using (Stream s = Payload()) using (ZipArchive z = new ZipArchive(s, ZipArchiveMode.Read)) {
            bool app = false; foreach (ZipArchiveEntry e in z.Entries) { if (e.FullName == "MultiSeatHost.exe") app = true; using (Stream item = e.Open()) { byte[] b = new byte[65536]; while (item.Read(b, 0, b.Length) > 0) { } } }
            if (!app) throw new InvalidDataException("Payload does not contain MultiSeatHost.exe.");
        }
    }
    static void Install() {
        setupStarted = true; VerifyPayload(); Directory.CreateDirectory(Path.GetDirectoryName(Log)); WriteLog("App setup started.");
        if (Process.GetProcessesByName("MultiSeatHost").Length > 0) throw new InvalidOperationException("Close MultiSeatHost before upgrading, then run setup again. Your current installation was not changed.");
        string stage = Path.Combine(Path.GetTempPath(), "MultiSeatHost-setup-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(stage);
        try {
            Step("Extracting the verified application…", 15);
            using (Stream s = Payload()) using (ZipArchive z = new ZipArchive(s, ZipArchiveMode.Read)) {
                int count = Math.Max(1, z.Entries.Count), i = 0;
                foreach (ZipArchiveEntry e in z.Entries) { string dest = Path.GetFullPath(Path.Combine(stage, e.FullName)); if (!dest.StartsWith(Path.GetFullPath(stage) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Unsafe payload path."); Directory.CreateDirectory(Path.GetDirectoryName(dest)); if (!String.IsNullOrEmpty(e.Name)) e.ExtractToFile(dest, true); i++; Step("Extracting application files…", 15 + i * 35 / count); }
            }
            string exe = Path.Combine(stage, "MultiSeatHost.exe"); if (!File.Exists(exe)) throw new InvalidDataException("Published application executable is missing.");
            Step("Installing application files…", 55); Directory.CreateDirectory(Root);
            foreach (string file in Directory.GetFiles(stage, "*", SearchOption.AllDirectories)) { string rel = file.Substring(stage.Length + 1); string to = Path.Combine(Root, rel); Directory.CreateDirectory(Path.GetDirectoryName(to)); File.Copy(file, to, true); }
            WriteLog("App files copied to the per-user application folder.");
            HandleDriver(); HandleWebView(); MakeShortcut();
            Step("Starting MultiSeatHost…", 100); Process.Start(new ProcessStartInfo(Path.Combine(Root, "MultiSeatHost.exe")) { WorkingDirectory = Root, UseShellExecute = true });
            WriteLog("App install completed; launched as the interactive user."); form.Close();
        } finally { try { Directory.Delete(stage, true); } catch { } }
    }
    static void HandleDriver() {
        string installer = Path.Combine(Root, "Support", "Interception", "install-interception.exe"); if (!File.Exists(installer)) return;
        int present; bool valid = DriverState(out present); if (valid) { WriteLog("Both signed Interception driver files are present; installation skipped."); MessageBox.Show(form, "Both Interception driver files have valid signatures. Driver installation was skipped.", "Driver setup", MessageBoxButtons.OK, MessageBoxIcon.Information); return; }
        if (MessageBox.Show(form, "Optional input routing needs the Interception kernel driver. Installing it requires administrator approval and Windows may need a restart. Setup will not restart Windows. Install or repair the driver now?", "Optional driver setup", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) { WriteLog("User skipped optional driver installation."); return; }
        try {
            if (Hash(installer) != DriverHash) throw new InvalidDataException("Reviewed Interception v1.0.1 installer hash check failed.");
            WriteLog("User chose optional driver installation; requesting administrator approval.");
            Process p = Process.Start(new ProcessStartInfo(installer, "/install") { Verb = "runas", UseShellExecute = true }); p.WaitForExit(); bool after = DriverState(out present);
            if (p.ExitCode == 0 && after) { WriteLog("Driver installer returned success; both installed driver files have valid signatures. No restart performed."); MessageBox.Show(form, "Signed driver files are installed. Windows may require a restart; setup will not restart it automatically.", "Driver setup", MessageBoxButtons.OK, MessageBoxIcon.Information); }
            else { WriteLog("Driver install did not verify (exit=" + p.ExitCode + ")."); MessageBox.Show(form, "Driver setup did not verify. The app remains usable without routing. See " + Log, "Driver setup", MessageBoxButtons.OK, MessageBoxIcon.Warning); }
        } catch (Exception ex) { WriteLog("Driver installation canceled or failed: " + ex.GetType().Name); MessageBox.Show(form, "Administrator approval was canceled or driver setup failed. The app remains usable without routing. See " + Log, "Driver setup", MessageBoxButtons.OK, MessageBoxIcon.Warning); }
    }
    static bool DriverState(out int present) { string[] files = { Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "System32", "drivers", "keyboard.sys"), Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "System32", "drivers", "mouse.sys") }; string[] hashes = { "2CB5EC142CFAC879BCE4A2F9549258DB972AEBBD24F4551B6B748B464EB7DBA9", "0F12D47D01864CA5E1EB663A52B3D2C060521E57B68FF99D70E7F01506E400F9" }; present = 0; int valid = 0; for (int i = 0; i < files.Length; i++) if (File.Exists(files[i])) { present++; if (WinVerifyTrust(files[i]) && Hash(files[i]) == hashes[i]) valid++; } return present == 2 && valid == 2; }
    static void HandleWebView() {
        if (RuntimeInstalled()) return; string runtime = Path.Combine(Root, "WebView2RuntimeInstallerX64.exe");
        if (!File.Exists(runtime)) { WriteLog("WebView2 Runtime missing and no offline runtime package was bundled."); MessageBox.Show(form, "WebView2 Runtime is not installed and was not included. The app is installed, but WebView screens may not open until WebView2 Runtime is installed.", "WebView2 Runtime missing", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
        if (!WinVerifyTrust(runtime)) throw new InvalidDataException("Bundled WebView2 Runtime installer signature is invalid.");
        WriteLog("Launching verified Microsoft-signed WebView2 Evergreen installer."); Process p = Process.Start(new ProcessStartInfo(runtime, "/silent /install") { UseShellExecute = true }); p.WaitForExit(); if (p.ExitCode != 0) throw new InvalidOperationException("WebView2 Runtime installer failed with exit code " + p.ExitCode);
    }
    static bool RuntimeInstalled() { string id = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"; string[] keys = { @"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\" + id, @"SOFTWARE\Microsoft\EdgeUpdate\Clients\" + id }; foreach (RegistryKey root in new RegistryKey[] { Registry.LocalMachine, Registry.CurrentUser }) foreach (string key in keys) try { using (RegistryKey k = root.OpenSubKey(key)) { string pv = k == null ? null : Convert.ToString(k.GetValue("pv")); if (!String.IsNullOrEmpty(pv) && pv != "0.0.0.0") return true; } } catch { } return false; }
    static void MakeShortcut() { string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Microsoft", "Windows", "Start Menu", "Programs"); Directory.CreateDirectory(dir); Type t = Type.GetTypeFromProgID("WScript.Shell"); dynamic shell = Activator.CreateInstance(t); dynamic link = shell.CreateShortcut(Path.Combine(dir, "MultiSeatHost.lnk")); link.TargetPath = Path.Combine(Root, "MultiSeatHost.exe"); link.WorkingDirectory = Root; link.Save(); WriteLog("Start Menu shortcut created."); }
    static string Hash(string path) { using (SHA256 h = SHA256.Create()) using (FileStream f = File.OpenRead(path)) { StringBuilder s = new StringBuilder(); foreach (byte b in h.ComputeHash(f)) s.Append(b.ToString("X2")); return s.ToString(); } }
    static void WriteLog(string m) { try { Directory.CreateDirectory(Path.GetDirectoryName(Log)); File.AppendAllText(Log, DateTime.Now.ToString("o") + " " + m + Environment.NewLine, Encoding.UTF8); } catch { } }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct WINTRUST_FILE_INFO { public uint cbStruct; public string pcwszFilePath; public IntPtr hFile; public IntPtr pgKnownSubject; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct WINTRUST_DATA { public uint cbStruct; public IntPtr pPolicyCallbackData, pSIPClientData; public uint dwUIChoice, fdwRevocationChecks, dwUnionChoice; public IntPtr pFile; public uint dwStateAction; public IntPtr hWVTStateData; public IntPtr pwszURLReference; public uint dwProvFlags, dwUIContext; }
    [DllImport("wintrust.dll", ExactSpelling = true, SetLastError = true, CharSet = CharSet.Unicode)] static extern int WinVerifyTrust(IntPtr hwnd, [MarshalAs(UnmanagedType.LPStruct)] Guid action, ref WINTRUST_DATA data);
    static bool WinVerifyTrust(string path) { WINTRUST_FILE_INFO fi = new WINTRUST_FILE_INFO(); fi.cbStruct = (uint)Marshal.SizeOf(typeof(WINTRUST_FILE_INFO)); fi.pcwszFilePath = path; IntPtr p = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(WINTRUST_FILE_INFO))); Marshal.StructureToPtr(fi, p, false); try { WINTRUST_DATA d = new WINTRUST_DATA(); d.cbStruct = (uint)Marshal.SizeOf(typeof(WINTRUST_DATA)); d.dwUIChoice = 2; d.fdwRevocationChecks = 0; d.dwUnionChoice = 1; d.pFile = p; d.dwStateAction = 0; d.dwProvFlags = 0x00000010; return WinVerifyTrust(IntPtr.Zero, new Guid("00AAC56B-CD44-11d0-8CC2-00C04FC295EE"), ref d) == 0; } finally { Marshal.FreeHGlobal(p); } }
}
