# Windows desktop build and recovery

## Build on an x64 Windows development PC

Use the .NET 10 SDK, an x64 Node 22.16+ distribution with its adjacent LICENSE, and Microsoft Edge WebView2 Runtime. The desktop host targets `net10.0-windows`. Use an absolute Node path when NODE_HOME is absent. No npm dependency installation is needed.

```powershell
$nodeExe = (Get-Command node.exe).Source
dotnet publish .\MultiSeatHost -c Release -r win-x64 --self-contained true -o .\artifacts\publish\win-x64 "-p:NodeExe=$nodeExe"
```

For private driver testing add `"-p:InterceptionDllPath=$dll"` to the publish command, with `$dll` set to the absolute path of the reviewed v1.0.1 x64 library. Use a new output directory when changing package variants. The [installer instructions](../packaging/LICENSING.md) cover the separate Windows driver installer, WebView2 and local test package. Updating app files requires exiting the app first. Windows starts the app as the interactive user. Driver setup may prompt for elevation and require a restart.

## Run

Open `artifacts\publish\win-x64\MultiSeatHost.exe`. Setup checks driver access on every launch. Missing or incompatible drivers leave both windows usable with shared input. The host never changes Windows signing settings. Check these files under `%LOCALAPPDATA%\MultiSeatHost` if setup or launch reports a problem.

| Path | Contents |
| --- | --- |
| `logs\driver-check.log` | Per-launch DLL integrity and context check |
| `logs\driver-setup.log` | Installer actions and driver result |
| `host.log` | Host and routing failures |
| `seat-config.json` and `.bak` | Local settings and previous valid version |
| `WebView_Doctor` and `WebView_Assistant` | Separate browser profiles |
| `records\clinic.sqlite` | New desktop store, including attachment versions |
| `records\backups` | Completed SQLite backups and possible unfinished .partial files |

If the app reports an occupied port, close the conflicting process before restarting. If routing stops, check the assistant window, USB connection and driver status. Use the tray to release input, then unbind and repeat the test. A new hardware ID or ambiguous match requires another binding. Sleep, display changes and a locked session can interrupt routing.

## Backup, restore and rollback

1. As doctor, open **Settings → Records & backup → Backup now**. Copy the completed backup to separate protected storage. Ignore partial files.
2. Exit both windows from the tray. Preserve the entire current `records` directory under a different name, including SQLite sidecars.
3. Create an empty `records` folder and place a completed desktop backup inside as `clinic.sqlite`. Never overlay an older database on a live WAL.
4. Start the same app version. Verify sign-ins, prescription revisions, stock, bills and attachment versions before relying on the restored copy. To roll back, exit again, preserve the attempted restore and reinstate the preserved directory.

Keep the previous published folder for version rollback. Leave the browser app’s `data` folder alone. To remove the desktop build, turn off Start with Windows, release routing and exit. Remove only the app folder and its shortcut. Keep the records and backups separately. If the system driver is no longer needed by any application, its original elevated installer supports `/uninstall` followed by a Windows restart.

## Compatibility

Windows 11 25H2 x64 is the development system. Windows 10 x64 remains a compatibility target requiring independent testing. Check the [Microsoft .NET Windows matrix](https://learn.microsoft.com/en-us/dotnet/core/install/windows) for supported editions. A self-contained publish does not extend the vendor’s Windows support policy.
