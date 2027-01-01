; Skatyng Windows Installer Script — Inno Setup 7.1.1
; Generates Skatyng-0.2.0-Setup.exe for Windows 10/11 (x64)

#define MyAppName "Skatyng"
#define MyAppVersion "0.2.0"
#define MyAppPublisher "Alex Galhardo"
#define MyAppURL "https://alexgalhardo.github.io/skatyng"
#define MyAppExeName "skatyng.exe"

[Setup]
AppId={{7B4F2C9E-3E6A-4F8B-9D1C-5A2E8F4B1C30}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL=https://github.com/AlexGalhardo/skatyng/issues
AppUpdatesURL=https://github.com/AlexGalhardo/skatyng/releases
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
LicenseFile=..\..\LICENSE.md
OutputDir=..\build\installer
OutputBaseFilename=Skatyng-{#MyAppVersion}-Setup
SetupIconFile=skatyng.ico
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequiredOverridesAllowed=dialog
UninstallDisplayName={#MyAppName} {#MyAppVersion}

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
; Includes the compiled Electrobun / standalone Windows distribution
Source: "..\build\win\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\{cm:UninstallProgram,{#MyAppName}}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
