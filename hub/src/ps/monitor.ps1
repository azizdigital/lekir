# Lekir Hub · pemantau ringan: setiap 3 saat tulis satu baris JSON
#   {"fg":{"proc":"chrome","title":"..."},"idle":1200,"mic":"live","vol":45,"media":{"title":"..","artist":"..","status":"Playing"}}
# Digunakan untuk mod fokus, status muzik, keadaan butang mic dan "Lekir tengok awak menaip".
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -TypeDefinition (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'lekir.cs'))

# --- media semasa (Windows 10 1809+): GlobalSystemMediaTransportControls ---
$mediaOk = $false
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  function Await($op, [Type]$t) { $task = $asTaskGeneric.MakeGenericMethod($t).Invoke($null, @($op)); if ($task.Wait(2000)) { $task.Result } else { $null } }   # jangan tunggu selama-lamanya
  [void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
  $mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
  if ($mgr) { $mediaOk = $true }
} catch { $mediaOk = $false }

function Get-Media {
  if (-not $mediaOk) { return $null }
  try {
    $s = $mgr.GetCurrentSession()
    if (-not $s) { return $null }
    $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    $st = $s.GetPlaybackInfo().PlaybackStatus.ToString()
    return @{ title = "$($p.Title)"; artist = "$($p.Artist)"; status = $st; app = "$($s.SourceAppUserModelId)" }
  } catch { return $null }
}

while ($true) {
  $o = @{}
  try {
    $procId = [LekirWin]::Pid()
    $pname = ''
    try { $pname = (Get-Process -Id $procId).ProcessName } catch { }
    $o.fg = @{ proc = $pname; title = [LekirWin]::Title() }
    $o.idle = [LekirWin]::IdleMs()
  } catch { }
  try { if ([LekirAudio]::GetMute(1)) { $o.mic = 'muted' } else { $o.mic = 'live' } } catch { }
  try { $o.vol = [math]::Round([LekirAudio]::GetVolume() * 100) } catch { }
  $m = Get-Media
  if ($m) { $o.media = $m }
  try { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 4)); [Console]::Out.Flush() } catch { exit }  # hub sudah tutup
  Start-Sleep -Seconds 3
}
