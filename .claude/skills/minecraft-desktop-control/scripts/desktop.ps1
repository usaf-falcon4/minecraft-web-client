# desktop.ps1 - screenshot and mouse/keyboard helpers for driving the Minecraft reference client on Windows 11.
#
# Dot-source this file, then call the functions:
#   . "C:\Users\parke\.claude\skills\minecraft-desktop-control\scripts\desktop.ps1"
#
# Functions:
#   Get-Screenshot -Path <png>            Saves a full primary-screen PNG and returns the path.
#                                         Default: %TEMP%\mc-screen.png (overwritten each call).
#   Invoke-Click -X <int> -Y <int> [-Double]
#                                         Moves the cursor to absolute screen pixels and left-clicks
#                                         (double-click with -Double). Uses user32 SetCursorPos + mouse_event.
#   Send-Keys -Keys <string>              Sends keys via System.Windows.Forms.SendKeys (SendWait).
#                                         Special keys use SendKeys syntax, e.g. "{ESC}", "{ENTER}", "^s".
#   Wait-Window -TitlePattern <wildcard> [-TimeoutSeconds 60] [-PollMs 500]
#                                         Polls processes until a main window title matches the wildcard
#                                         (e.g. "*Minecraft*"). Returns the process, or $null on timeout.
#
# Coordinates are physical screen pixels. The script marks the process DPI-aware so they match
# screenshot pixels. No dependencies beyond what ships with Windows PowerShell 7 / .NET.

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms

if (-not ([System.Management.Automation.PSTypeName]'DesktopNative.User32').Type) {
    Add-Type -Namespace DesktopNative -Name User32 -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
[DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.IntPtr dwExtraInfo);
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
'@
}

# Only needed once per process; harmless if repeated.
[void][DesktopNative.User32]::SetProcessDPIAware()

function Get-Screenshot {
    [CmdletBinding()]
    param(
        [string]$Path = (Join-Path $env:TEMP 'mc-screen.png')
    )
    $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $bitmap = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
    try {
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
        } finally {
            $graphics.Dispose()
        }
        $dir = Split-Path -Parent $Path
        if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
        $bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
        $bitmap.Dispose()
    }
    return (Resolve-Path $Path).Path
}

function Invoke-Click {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][int]$X,
        [Parameter(Mandatory)][int]$Y,
        [switch]$Double
    )
    $LEFTDOWN = 0x0002
    $LEFTUP   = 0x0004
    [void][DesktopNative.User32]::SetCursorPos($X, $Y)
    Start-Sleep -Milliseconds 150
    $clicks = if ($Double) { 2 } else { 1 }
    for ($i = 0; $i -lt $clicks; $i++) {
        [DesktopNative.User32]::mouse_event($LEFTDOWN, 0, 0, 0, [IntPtr]::Zero)
        Start-Sleep -Milliseconds 40
        [DesktopNative.User32]::mouse_event($LEFTUP, 0, 0, 0, [IntPtr]::Zero)
        if ($Double) { Start-Sleep -Milliseconds 60 }
    }
}

function Send-Keys {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][string]$Keys
    )
    [System.Windows.Forms.SendKeys]::SendWait($Keys)
}

function Wait-Window {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][string]$TitlePattern,
        [int]$TimeoutSeconds = 60,
        [int]$PollMs = 500
    )
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $match = Get-Process | Where-Object { $_.MainWindowTitle -and $_.MainWindowTitle -like $TitlePattern } | Select-Object -First 1
        if ($match) { return $match }
        Start-Sleep -Milliseconds $PollMs
    }
    return $null
}
