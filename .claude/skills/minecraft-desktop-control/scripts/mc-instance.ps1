# Minecraft reference instance control (Create 1.19.2 reference client on this machine).
# Prefer `pnpm mcref stop` / `pnpm mcref run` for agent workflows. Keep this script for desktop fallback.
# Always run Stop-McInstance before Start-McInstance so only one client is open.
#
# Usage (dot-source, then call):
#   . "<repo>/.agents/skills/minecraft-desktop-control/scripts/mc-instance.ps1"
#   Stop-McInstance
#   Start-McInstance -RunDir 'C:\Users\parke\AppData\Local\Temp\create-forge-reference-7wi6xhk0'

$script:McJava = Join-Path $HOME 'curseforge/minecraft/Install/runtime/java-runtime-gamma/windows-x64/java-runtime-gamma/bin/java.exe'

function Get-McInstances {
  # Java processes whose command line runs a reference client (client.args in the command line).
  Get-CimInstance Win32_Process -Filter "Name = 'java.exe'" |
    Where-Object { $_.CommandLine -match 'client\.args' } |
    ForEach-Object { Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }
}

function Stop-McInstance {
  param([int]$TimeoutSeconds = 45)
  $instances = @(Get-McInstances)
  if ($instances.Count -eq 0) { Write-Output 'no reference instance running'; return }
  foreach ($p in $instances) {
    # Graceful: ask the window to close, which lets Minecraft save the world.
    if ($p.MainWindowHandle -ne 0) { [void]$p.CloseMainWindow() }
  }
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline -and (@(Get-McInstances).Count -gt 0)) { Start-Sleep -Seconds 1 }
  $left = @(Get-McInstances)
  if ($left.Count -gt 0) {
    Write-Output "graceful close timed out; force-stopping $($left.Count) instance(s) (save may be incomplete)"
    $left | Stop-Process -Force
  } else {
    Write-Output 'instance closed gracefully'
  }
}

function Start-McInstance {
  param([Parameter(Mandatory)][string]$RunDir)
  Stop-McInstance
  $p = Start-Process -FilePath $script:McJava -ArgumentList "@$RunDir\client.args" -WorkingDirectory "$RunDir\game" -PassThru
  Write-Output "started reference instance pid=$($p.Id)"
  return $p
}
