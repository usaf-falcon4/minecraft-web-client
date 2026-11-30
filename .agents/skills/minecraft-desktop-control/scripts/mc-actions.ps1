# Helper actions for the Minecraft reference client on Windows. Built from steps verified on screen.
# Dot-source, then use:
#   . "$HOME\.claude\skills\minecraft-desktop-control\scripts\mc-actions.ps1"
#   Focus-Mc
#   Send-McChat '/give @s minecraft:oak_planks 4'     # opens chat with T, checks the box is open, types, Enter
#   Shot 'name'                                        # full screenshot, returns path
#   Hotbar-Zoom 'name'                                 # zoomed crop of the hotbar, returns path
#   Click-Mc 1190 636                                  # left click at screen coords
#   Right-Click-Mc                                     # right click at crosshair
#
# Prefer a client prepared with `pnpm mcref prepare --width 1280 --height 720` and window-relative clicks.
# Absolute coordinates on a 2560x1440 desktop are a last resort; re-read every screenshot before clicking.

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class McInput {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  public const uint LEFTDOWN = 0x0002, LEFTUP = 0x0004, RIGHTDOWN = 0x0008, RIGHTUP = 0x0010;
  public static void Click(int x, int y) { SetCursorPos(x, y); System.Threading.Thread.Sleep(150); mouse_event(LEFTDOWN, 0, 0, 0, UIntPtr.Zero); System.Threading.Thread.Sleep(80); mouse_event(LEFTUP, 0, 0, 0, UIntPtr.Zero); }
  public static void RightClick() { mouse_event(RIGHTDOWN, 0, 0, 0, UIntPtr.Zero); System.Threading.Thread.Sleep(80); mouse_event(RIGHTUP, 0, 0, 0, UIntPtr.Zero); }
}
'@

$script:McOut = Join-Path $env:TEMP 'mc-actions'
New-Item -ItemType Directory -Path $script:McOut -Force | Out-Null

function Get-McWindow {
  Get-Process | Where-Object { $_.MainWindowTitle -like 'Minecraft*' } | Select-Object -First 1
}

function Focus-Mc {
  $p = Get-McWindow
  if (-not $p) { throw 'no Minecraft window found' }
  [McInput]::SetForegroundWindow($p.MainWindowHandle) | Out-Null
  Start-Sleep -Milliseconds 400
  return $p
}

function Shot {
  param([string]$Name = 'shot')
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
  $path = Join-Path $script:McOut "$Name.png"
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  return $path
}

function Hotbar-Zoom {
  param([string]$Name = 'hotbar')
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
  $crop = $bmp.Clone([System.Drawing.Rectangle]::new(1030, 900, 460, 80), $bmp.PixelFormat)
  $zoom = New-Object System.Drawing.Bitmap ($crop.Width * 3), ($crop.Height * 3)
  $zg = [System.Drawing.Graphics]::FromImage($zoom)
  $zg.InterpolationMode = 'NearestNeighbor'
  $zg.DrawImage($crop, 0, 0, $zoom.Width, $zoom.Height)
  $path = Join-Path $script:McOut "$Name.png"
  $zoom.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $zg.Dispose(); $zoom.Dispose(); $crop.Dispose(); $g.Dispose(); $bmp.Dispose()
  return $path
}

function Click-Mc {
  param([int]$X, [int]$Y)
  [McInput]::Click($X, $Y)
  Start-Sleep -Milliseconds 500
}

function Right-Click-Mc {
  [McInput]::RightClick()
  Start-Sleep -Milliseconds 500
}

function Send-McChat {
  # Opens chat with T, then types only after a check. The check is a screenshot taken before typing;
  # the caller must read it. Returns the screenshot path. Typing without an open chat box moves the player.
  param([Parameter(Mandatory)][string]$Text)
  Focus-Mc | Out-Null
  [System.Windows.Forms.SendKeys]::SendWait('{T}')
  Start-Sleep -Seconds 1
  $check = Shot 'chat-open-check'
  Write-Output "CHECK: read $check and confirm the chat input line is visible before continuing"
  return $check
}

function Send-McChatType {
  # Call only after Send-McChat's screenshot confirmed the chat box is open.
  param([Parameter(Mandatory)][string]$Text)
  foreach ($c in $Text.ToCharArray()) {
    [System.Windows.Forms.SendKeys]::SendWait([string]$c)
    Start-Sleep -Milliseconds 70
  }
  Start-Sleep -Milliseconds 400
  [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
  Start-Sleep -Seconds 2
}
