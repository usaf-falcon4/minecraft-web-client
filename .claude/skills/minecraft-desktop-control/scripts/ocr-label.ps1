# Optional label locator using Windows.Media.Ocr (no extra dependency).
# Dot-source, then: Find-McLabel -Path "$env:TEMP\mc-step.png" -Text "Proceed"
# Returns the approximate center of the first matching OCR line in screenshot pixels, or $null.

Add-Type -AssemblyName System.Runtime.WindowsRuntime | Out-Null

function Await-WinRt {
  param($WinRtTask)
  $asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() |
    Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethod } |
    Select-Object -First 1
  $netTask = $asTask.MakeGenericMethod($WinRtTask.GetType().GenericTypeArguments[0]).Invoke($null, @($WinRtTask))
  $netTask.Result
}

function Find-McLabel {
  param(
    [Parameter(Mandatory)][string]$Path,
    [Parameter(Mandatory)][string]$Text,
    [double]$MinConfidence = 0.4
  )
  if (-not (Test-Path $Path)) { throw "screenshot missing: $Path" }

  try {
    $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
    $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
  } catch {
    Write-Output "Windows.Media.Ocr unavailable: $($_.Exception.Message)"
    return $null
  }

  $file = Await-WinRt ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path $Path).Path))
  $stream = Await-WinRt ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read))
  $decoder = Await-WinRt ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream))
  $bitmap = Await-WinRt ($decoder.GetSoftwareBitmapAsync())
  $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
  if (-not $engine) { return $null }
  $result = Await-WinRt ($engine.RecognizeAsync($bitmap))
  $needle = $Text.ToLowerInvariant()
  foreach ($line in $result.Lines) {
    if ($line.Text.ToLowerInvariant().Contains($needle)) {
      $xs = $line.Words | ForEach-Object { $_.BoundingRect.X; $_.BoundingRect.X + $_.BoundingRect.Width }
      $ys = $line.Words | ForEach-Object { $_.BoundingRect.Y; $_.BoundingRect.Y + $_.BoundingRect.Height }
      $cx = [int]((($xs | Measure-Object -Minimum).Minimum + ($xs | Measure-Object -Maximum).Maximum) / 2)
      $cy = [int]((($ys | Measure-Object -Minimum).Minimum + ($ys | Measure-Object -Maximum).Maximum) / 2)
      return [pscustomobject]@{ X = $cx; Y = $cy; Text = $line.Text }
    }
  }
  return $null
}
