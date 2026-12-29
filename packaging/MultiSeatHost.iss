#define AppDir GetEnv("MULTISEAT_APP_DIR")
#define OutDir GetEnv("MULTISEAT_OUTPUT_DIR")
#define OutputName GetEnv("MULTISEAT_OUTPUT_NAME")

[Setup]
AppId={{3F4C559A-74B2-4B27-9018-3075B990D4E2}
AppName=MultiSeatHost
AppVersion=0.1.0
AppPublisher=MultiSeatHost
DefaultDirName={localappdata}\Programs\MultiSeatHost
DefaultGroupName=MultiSeatHost
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
OutputDir={#OutDir}
OutputBaseFilename={#OutputName}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\MultiSeatHost.exe
CloseApplications=force

[Files]
Source: "{#AppDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\MultiSeatHost"; Filename: "{app}\MultiSeatHost.exe"
Name: "{autodesktop}\MultiSeatHost"; Filename: "{app}\MultiSeatHost.exe"; Tasks: desktopicon

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"; Flags: unchecked

[Run]
Filename: "{app}\WebView2RuntimeInstallerX64.exe"; Parameters: "/silent /install"; StatusMsg: "Installing the bundled WebView2 Runtime..."; Flags: waituntilterminated; Check: BundledWebView2
Filename: "{app}\MultiSeatHost.exe"; Description: "Launch MultiSeatHost"; Flags: postinstall nowait skipifsilent

[Code]
function RuntimeInstalled(): Boolean;
var
  Version: String;
begin
  Result := RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F1E8E7B8-3E76-4CBB-8B58-9F7C7B1D4E60}', 'pv', Version)
    or RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F1E8E7B8-3E76-4CBB-8B58-9F7C7B1D4E60}', 'pv', Version)
    or RegQueryStringValue(HKCU, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F1E8E7B8-3E76-4CBB-8B58-9F7C7B1D4E60}', 'pv', Version);
end;

function BundledWebView2(): Boolean;
begin
  Result := FileExists(ExpandConstant('{app}\WebView2RuntimeInstallerX64.exe')) and not RuntimeInstalled();
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if (CurStep = ssPostInstall) and FileExists(ExpandConstant('{app}\LOCAL-TEST-ONLY.txt')) then
    MsgBox('This is an internal non-redistributable test build containing Interception binaries. Do not share or publish it.', mbInformation, MB_OK);
end;
