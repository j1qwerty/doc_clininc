using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;

internal static class Installer
{
    private const string DriverInstallerHash = "E137863A79DA797F08E7A137280FF2A123809044A888FD75CE9C973198915ABE";
    private const string DriverDllHash = "AB88164C11B1B48488772D4C3BFAA4509D5B0AE9DBC5A691DC4F96F0260443C8";
    private const string KeyboardDriverHash = "2CB5EC142CFAC879BCE4A2F9549258DB972AEBBD24F4551B6B748B464EB7DBA9";
    private const string MouseDriverHash = "0F12D47D01864CA5E1EB663A52B3D2C060521E57B68FF99D70E7F01506E400F9";
    private const string PayloadResourceName = "MultiSeatHost.Payload.zip";

    private static readonly string ProgramsDirectory = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs");
    private static readonly string InstallDirectory = Path.Combine(ProgramsDirectory, "MultiSeatHost");
    private static readonly string LogPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MultiSeatHost", "logs", "driver-setup.log");

    private static Form window;
    private static Label statusLabel;
    private static Label warningLabel;
    private static ProgressBar progressBar;
    private static bool setupStarted;

    [STAThread]
    private static int Main(string[] args)
    {
        try
        {
            if (args.Length == 1 && args[0] == "--verify-only")
            {
                VerifyPayload();
                Console.WriteLine("Embedded payload verified.");
                return 0;
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            CreateWindow();
            InstallApplication();
            return 0;
        }
        catch (Exception exception)
        {
            if (setupStarted)
                WriteLog("Setup failed: " + exception.GetType().Name);

            string message = DescribeError(exception);
            if (window != null)
                MessageBox.Show(window, message, "MultiSeatHost setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
            else
                Console.Error.WriteLine(message);
            return 1;
        }
    }

    private static string DescribeError(Exception exception)
    {
        if (exception is InvalidOperationException && exception.Message.Contains("already running"))
            return exception.Message + "\r\n\r\nClose the app from its tray menu, then run this installer again.";
        if (exception is UnauthorizedAccessException)
            return "Setup could not update the per-user app folder. Close MultiSeatHost and any file windows open inside its folder, then try again. Your existing installation was preserved.\r\n\r\n" + exception.Message;
        return "Setup could not finish. " + exception.Message + "\r\n\r\nSee the local setup log: " + LogPath;
    }

    private static void CreateWindow()
    {
        window = new Form
        {
            Text = "MultiSeatHost setup",
            Width = 480,
            Height = 205,
            FormBorderStyle = FormBorderStyle.FixedDialog,
            MaximizeBox = false,
            MinimizeBox = false,
            StartPosition = FormStartPosition.CenterScreen
        };
        statusLabel = new Label { Left = 18, Top = 18, Width = 425, Height = 38, Text = "Preparing your per-user installation…" };
        warningLabel = new Label { Left = 18, Top = 59, Width = 425, Height = 30, ForeColor = System.Drawing.Color.DarkRed, Visible = false };
        progressBar = new ProgressBar { Left = 18, Top = 103, Width = 425, Height = 20, Minimum = 0, Maximum = 100, Style = ProgressBarStyle.Continuous };
        window.Controls.Add(statusLabel);
        window.Controls.Add(warningLabel);
        window.Controls.Add(progressBar);
        window.Show();
        Application.DoEvents();
    }

    private static void ShowStage(string text, int percent)
    {
        statusLabel.Text = text;
        progressBar.Value = Math.Max(0, Math.Min(100, percent));
        Application.DoEvents();
    }

    private static Stream OpenPayload()
    {
        Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(PayloadResourceName);
        if (stream == null)
            throw new InvalidDataException("The embedded application package is missing.");
        return stream;
    }

    private static void VerifyPayload()
    {
        bool containsApp = false;
        bool containsDriverInstaller = false;
        bool containsDriverDll = false;
        bool containsPrivateMarker = false;
        string[] requiredFiles =
        {
            "clinic/node.exe", "clinic/server.mjs", "clinic/patients.mjs", "clinic/inventory.mjs",
            "clinic/stage4.mjs", "clinic/stage5.mjs", "clinic/billing-core.mjs", "wwwroot/index.html"
        };
        System.Collections.Generic.HashSet<string> entries = new System.Collections.Generic.HashSet<string>(StringComparer.OrdinalIgnoreCase);

        string driverInstallerHash = null;
        string driverDllHash = null;

        using (Stream stream = OpenPayload())
        using (ZipArchive archive = new ZipArchive(stream, ZipArchiveMode.Read))
        {
            foreach (ZipArchiveEntry entry in archive.Entries)
            {
                string normalized = entry.FullName.Replace('\\', '/');
                entries.Add(normalized);
                if (normalized == "MultiSeatHost.exe") containsApp = true;
                if (normalized == "Support/Interception/install-interception.exe") containsDriverInstaller = true;
                if (normalized == "interception.dll") containsDriverDll = true;
                if (normalized == "LOCAL-TEST-ONLY.txt") containsPrivateMarker = true;
                if (normalized == "Support/Interception/install-interception.exe")
                    driverInstallerHash = Hash(entry);
                else if (normalized == "interception.dll")
                    driverDllHash = Hash(entry);
                else
                {
                    using (Stream file = entry.Open())
                    {
                        byte[] buffer = new byte[65536];
                        while (file.Read(buffer, 0, buffer.Length) > 0) { }
                    }
                }
            }
        }

        if (!containsApp)
            throw new InvalidDataException("The package does not contain MultiSeatHost.exe.");
        foreach (string requiredFile in requiredFiles)
            if (!entries.Contains(requiredFile))
                throw new InvalidDataException("A required application file is missing: " + requiredFile);
        if (containsDriverInstaller != containsDriverDll || containsDriverInstaller != containsPrivateMarker)
            throw new InvalidDataException("The optional driver package is incomplete or missing its private-build marker.");
        if (containsDriverInstaller && (driverInstallerHash != DriverInstallerHash || driverDllHash != DriverDllHash))
            throw new InvalidDataException("The private Interception v1.0.1 package hashes do not match the reviewed files.");
    }

    private static void InstallApplication()
    {
        setupStarted = true;
        VerifyPayload();
        Directory.CreateDirectory(Path.GetDirectoryName(LogPath));
        WriteLog("App setup started.");

        if (Process.GetProcessesByName("MultiSeatHost").Length > 0)
            throw new InvalidOperationException("MultiSeatHost is already running. Your current installation was not changed.");

        Directory.CreateDirectory(ProgramsDirectory);
        string stageDirectory = Path.Combine(ProgramsDirectory, ".MultiSeatHost-stage-" + Guid.NewGuid().ToString("N"));
        string backupDirectory = Path.Combine(ProgramsDirectory, ".MultiSeatHost-rollback-" + Guid.NewGuid().ToString("N"));
        string shortcutPath = GetStartMenuShortcutPath();
        bool oldShortcutExisted = File.Exists(shortcutPath);
        bool shortcutAttempted = false;
        bool oldInstallMoved = false;
        bool newInstallMoved = false;

        try
        {
            ShowStage("Preparing the verified application files…", 10);
            Directory.CreateDirectory(stageDirectory);
            ExtractPayload(stageDirectory);

            string stagedExecutable = Path.Combine(stageDirectory, "MultiSeatHost.exe");
            if (!File.Exists(stagedExecutable))
                throw new InvalidDataException("The staged application executable is missing.");

            ShowStage("Replacing the per-user application safely…", 55);
            if (Directory.Exists(InstallDirectory))
            {
                Directory.Move(InstallDirectory, backupDirectory);
                oldInstallMoved = true;
            }

            Directory.Move(stageDirectory, InstallDirectory);
            newInstallMoved = true;
            WriteLog("App files installed with same-volume folder swap.");

            HandleDriver();
            HandleWebView();
            shortcutAttempted = true;
            CreateStartMenuShortcut(shortcutPath);

            ShowStage("Starting MultiSeatHost…", 100);
            try
            {
                Process.Start(new ProcessStartInfo(Path.Combine(InstallDirectory, "MultiSeatHost.exe"))
                {
                    WorkingDirectory = InstallDirectory,
                    UseShellExecute = true
                });
                WriteLog("App install completed; launched as the interactive user. No reboot was requested.");
            }
            catch (Exception launchException)
            {
                WriteLog("App install completed, but automatic launch failed: " + launchException.GetType().Name);
                MessageBox.Show(window,
                    "MultiSeatHost was installed, but it could not start automatically. Launch it from the Start Menu.\r\n\r\n" + launchException.Message,
                    "MultiSeatHost setup", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
            if (oldInstallMoved && Directory.Exists(backupDirectory))
            {
                try { Directory.Delete(backupDirectory, true); }
                catch (IOException) { WriteLog("Previous application folder retained at " + backupDirectory); }
                catch (UnauthorizedAccessException) { WriteLog("Previous application folder retained at " + backupDirectory); }
            }
            window.Close();
        }
        catch
        {
            try
            {
                if (newInstallMoved && Directory.Exists(InstallDirectory))
                    Directory.Move(InstallDirectory, stageDirectory);
            }
            catch (Exception rollbackException) { WriteLog("Failed to move new install out during rollback: " + rollbackException.GetType().Name); }
            try
            {
                if (oldInstallMoved && Directory.Exists(backupDirectory) && !Directory.Exists(InstallDirectory))
                    Directory.Move(backupDirectory, InstallDirectory);
            }
            catch (Exception rollbackException) { WriteLog("Failed to restore prior install during rollback: " + rollbackException.GetType().Name); }
            try
            {
                if (shortcutAttempted && !oldShortcutExisted && File.Exists(shortcutPath))
                    File.Delete(shortcutPath);
            }
            catch (Exception rollbackException) { WriteLog("Failed to remove shortcut during rollback: " + rollbackException.GetType().Name); }
            WriteLog("Install failed; prior application folder restored when present.");
            throw;
        }
        finally
        {
            try
            {
                if (Directory.Exists(stageDirectory))
                    Directory.Delete(stageDirectory, true);
            }
            catch (Exception cleanupException) { WriteLog("Stage cleanup skipped: " + cleanupException.GetType().Name); }
        }
    }

    private static void ExtractPayload(string destination)
    {
        using (Stream stream = OpenPayload())
        using (ZipArchive archive = new ZipArchive(stream, ZipArchiveMode.Read))
        {
            int count = Math.Max(1, archive.Entries.Count);
            int index = 0;
            string root = Path.GetFullPath(destination) + Path.DirectorySeparatorChar;
            foreach (ZipArchiveEntry entry in archive.Entries)
            {
                string target = Path.GetFullPath(Path.Combine(destination, entry.FullName));
                if (!target.StartsWith(root, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("The package contains an unsafe file path.");
                if (!String.IsNullOrEmpty(entry.Name))
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(target));
                    entry.ExtractToFile(target, true);
                }
                index++;
                ShowStage("Preparing application files…", 10 + index * 42 / count);
            }
        }
    }

    private static void HandleDriver()
    {
        string installer = Path.Combine(InstallDirectory, "Support", "Interception", "install-interception.exe");
        if (!File.Exists(installer))
            return;

        int present;
        if (DriverState(out present))
        {
            WriteLog("Pinned Interception driver files have valid signatures; installation skipped.");
            MessageBox.Show(window, "Both pinned Interception driver files are present with valid signatures. Driver installation was skipped.", "Driver setup", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }

        DialogResult answer = MessageBox.Show(window,
            "Optional input routing needs the Interception kernel driver. Installing it requires administrator approval and Windows may need a restart. Setup will not restart Windows. Install or repair the driver now?",
            "Optional driver setup", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
        if (answer != DialogResult.Yes)
        {
            WriteLog("User skipped optional driver installation; the app remains usable without routing.");
            return;
        }

        try
        {
            if (Hash(installer) != DriverInstallerHash)
                throw new InvalidDataException("The pinned Interception v1.0.1 installer hash check failed.");
            WriteLog("User chose optional driver installation; requesting administrator approval.");
            Process process = Process.Start(new ProcessStartInfo(installer, "/install") { Verb = "runas", UseShellExecute = true });
            if (process == null)
                throw new InvalidOperationException("The driver installer process could not be started.");
            process.WaitForExit();
            bool valid = DriverState(out present);
            if (process.ExitCode == 0 && valid)
            {
                WriteLog("Driver installer succeeded; both pinned files have valid signatures. No restart performed.");
                MessageBox.Show(window, "Signed driver files are installed. Windows may require a restart; setup will not restart it automatically.", "Driver setup", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            else
            {
                WriteLog("Driver install did not verify (exit=" + process.ExitCode + ").");
                MessageBox.Show(window, "Driver setup did not verify. The app remains usable without routing. See " + LogPath, "Driver setup", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }
        catch (Exception exception)
        {
            WriteLog("Driver installation canceled or failed: " + exception.GetType().Name);
            MessageBox.Show(window, "Administrator approval was canceled or driver setup failed. The app remains usable without routing. See " + LogPath, "Driver setup", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    private static bool DriverState(out int present)
    {
        string drivers = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "System32", "drivers");
        string[] paths = { Path.Combine(drivers, "keyboard.sys"), Path.Combine(drivers, "mouse.sys") };
        string[] hashes = { KeyboardDriverHash, MouseDriverHash };
        present = 0;
        int valid = 0;
        for (int index = 0; index < paths.Length; index++)
        {
            if (!File.Exists(paths[index])) continue;
            present++;
            if (VerifyAuthenticode(paths[index]) && Hash(paths[index]) == hashes[index]) valid++;
        }
        return present == 2 && valid == 2;
    }

    private static void HandleWebView()
    {
        if (RuntimeInstalled()) return;
        string runtime = Path.Combine(InstallDirectory, "WebView2RuntimeInstallerX64.exe");
        if (!File.Exists(runtime))
        {
            WriteLog("WebView2 Runtime missing and no offline runtime package was bundled.");
            MessageBox.Show(window, "WebView2 Runtime is not installed and was not included. The app is installed, but WebView screens may not open until WebView2 Runtime is installed.", "WebView2 Runtime missing", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }
        if (!VerifyAuthenticode(runtime))
            throw new InvalidDataException("The bundled WebView2 Runtime installer signature is invalid.");
        WriteLog("Launching verified Microsoft-signed WebView2 Evergreen installer.");
        Process process = Process.Start(new ProcessStartInfo(runtime, "/silent /install") { UseShellExecute = true });
        if (process == null)
            throw new InvalidOperationException("The WebView2 Runtime installer could not be started. The prior application folder will be restored.");
        process.WaitForExit();
        if (process.ExitCode != 0)
            throw new InvalidOperationException("WebView2 Runtime installer failed with exit code " + process.ExitCode + ". The prior application folder will be restored.");
    }

    private static bool RuntimeInstalled()
    {
        string id = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
        string[] keys =
        {
            @"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\" + id,
            @"SOFTWARE\Microsoft\EdgeUpdate\Clients\" + id
        };
        RegistryKey[] roots = { Registry.LocalMachine, Registry.CurrentUser };
        foreach (RegistryKey root in roots)
            foreach (string key in keys)
                try
                {
                    using (RegistryKey subkey = root.OpenSubKey(key))
                    {
                        string version = subkey == null ? null : Convert.ToString(subkey.GetValue("pv"));
                        if (!String.IsNullOrEmpty(version) && version != "0.0.0.0") return true;
                    }
                }
                catch { }
        return false;
    }

    private static string GetStartMenuShortcutPath()
    {
        string programs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Microsoft", "Windows", "Start Menu", "Programs");
        return Path.Combine(programs, "MultiSeatHost.lnk");
    }

    private static void CreateStartMenuShortcut(string shortcutPath)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(shortcutPath));
        Type shellType = Type.GetTypeFromProgID("WScript.Shell");
        dynamic shell = Activator.CreateInstance(shellType);
        dynamic shortcut = shell.CreateShortcut(shortcutPath);
        shortcut.TargetPath = Path.Combine(InstallDirectory, "MultiSeatHost.exe");
        shortcut.WorkingDirectory = InstallDirectory;
        shortcut.Save();
        WriteLog("Start Menu shortcut created.");
    }

    private static string Hash(ZipArchiveEntry entry)
    {
        using (Stream stream = entry.Open())
        using (SHA256 sha = SHA256.Create())
        {
            StringBuilder result = new StringBuilder();
            foreach (byte value in sha.ComputeHash(stream)) result.Append(value.ToString("X2"));
            return result.ToString();
        }
    }

    private static string Hash(string path)
    {
        using (SHA256 sha = SHA256.Create())
        using (FileStream stream = File.OpenRead(path))
        {
            StringBuilder result = new StringBuilder();
            foreach (byte value in sha.ComputeHash(stream)) result.Append(value.ToString("X2"));
            return result.ToString();
        }
    }

    private static void WriteLog(string message)
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(LogPath));
            File.AppendAllText(LogPath, DateTime.Now.ToString("o") + " " + message + Environment.NewLine, Encoding.UTF8);
        }
        catch { }
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct WinTrustFileInfo
    {
        public uint cbStruct;
        public string pcwszFilePath;
        public IntPtr hFile;
        public IntPtr pgKnownSubject;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct WinTrustData
    {
        public uint cbStruct;
        public IntPtr pPolicyCallbackData;
        public IntPtr pSIPClientData;
        public uint dwUIChoice;
        public uint fdwRevocationChecks;
        public uint dwUnionChoice;
        public IntPtr pFile;
        public uint dwStateAction;
        public IntPtr hWVTStateData;
        public IntPtr pwszURLReference;
        public uint dwProvFlags;
        public uint dwUIContext;
    }

    [DllImport("wintrust.dll", ExactSpelling = true, SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern int WinVerifyTrustNative(IntPtr hwnd, [MarshalAs(UnmanagedType.LPStruct)] Guid action, ref WinTrustData data);

    private static bool VerifyAuthenticode(string path)
    {
        WinTrustFileInfo fileInfo = new WinTrustFileInfo();
        fileInfo.cbStruct = (uint)Marshal.SizeOf(typeof(WinTrustFileInfo));
        fileInfo.pcwszFilePath = path;
        IntPtr filePointer = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(WinTrustFileInfo)));
        Marshal.StructureToPtr(fileInfo, filePointer, false);
        try
        {
            WinTrustData data = new WinTrustData();
            data.cbStruct = (uint)Marshal.SizeOf(typeof(WinTrustData));
            data.dwUIChoice = 2;
            data.dwUnionChoice = 1;
            data.pFile = filePointer;
            data.dwProvFlags = 0x00000010;
            return WinVerifyTrustNative(IntPtr.Zero, new Guid("00AAC56B-CD44-11d0-8CC2-00C04FC295EE"), ref data) == 0;
        }
        finally
        {
            Marshal.FreeHGlobal(filePointer);
        }
    }
}
