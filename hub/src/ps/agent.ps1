# Lekir Hub · ejen PowerShell untuk kawalan PC.
# Dijalankan sekali oleh hub dan menerima arahan JSON satu baris melalui stdin:
#   {"id":1,"cmd":"volume_up","arg":""}
# dan membalas JSON satu baris:  {"id":1,"ok":true,"text":"Volume 60%"}
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.Encoding]::UTF8
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

Add-Type -TypeDefinition (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'lekir.cs'))

function Out-Result($id, $ok, $text, $data) {
  $o = @{ id = $id; ok = $ok; text = "$text" }
  if ($null -ne $data) { $o.data = $data }
  [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 5))
  [Console]::Out.Flush()
}

function Find-App($name) {
  $q = $name.ToLower().Trim()
  $apps = Get-StartApps
  $hit = $apps | Where-Object { $_.Name.ToLower() -eq $q } | Select-Object -First 1
  if (-not $hit) { $hit = $apps | Where-Object { $_.Name.ToLower().StartsWith($q) } | Select-Object -First 1 }
  if (-not $hit) { $hit = $apps | Where-Object { $_.Name.ToLower().Contains($q) } | Select-Object -First 1 }
  return $hit
}

function Do-Cmd($c) {
  $arg = "$($c.arg)"
  switch ($c.cmd) {
    'volume_up'   { [LekirAudio]::SetVolume([LekirAudio]::GetVolume() + 0.08); return "Volume $([math]::Round([LekirAudio]::GetVolume()*100))%" }
    'volume_down' { [LekirAudio]::SetVolume([LekirAudio]::GetVolume() - 0.08); return "Volume $([math]::Round([LekirAudio]::GetVolume()*100))%" }
    'volume_set'  { [LekirAudio]::SetVolume([float]$arg / 100); return "Volume $([math]::Round([LekirAudio]::GetVolume()*100))%" }
    'volume_get'  { return "$([math]::Round([LekirAudio]::GetVolume()*100))" }
    'mute'        { $m = -not [LekirAudio]::GetMute(0); [LekirAudio]::SetMute(0, $m); if ($m) { return 'Bunyi PC disenyapkan' } else { return 'Bunyi PC dibuka' } }
    'mic_mute'    { [LekirAudio]::SetMute(1, $true); return 'Mic PC ditutup' }
    'mic_unmute'  { [LekirAudio]::SetMute(1, $false); return 'Mic PC dibuka' }
    'mic_toggle'  { $m = -not [LekirAudio]::GetMute(1); [LekirAudio]::SetMute(1, $m); if ($m) { return 'Mic PC ditutup' } else { return 'Mic PC dibuka' } }
    'mic_state'   { if ([LekirAudio]::GetMute(1)) { return 'muted' } else { return 'live' } }
    'play_pause'  { [LekirAudio]::Key(0xB3); return 'OK' }
    'next'        { [LekirAudio]::Key(0xB0); return 'Lagu seterusnya' }
    'prev'        { [LekirAudio]::Key(0xB1); return 'Lagu sebelum' }
    'stop_media'  { [LekirAudio]::Key(0xB2); return 'Muzik dihentikan' }
    'lock'        { [void][LekirAudio]::LockWorkStation(); return 'PC dikunci' }
    'screenshot'  {
      $dir = Join-Path ([Environment]::GetFolderPath('MyPictures')) 'Lekir'
      New-Item -ItemType Directory -Force -Path $dir | Out-Null
      $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
      $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
      $g = [System.Drawing.Graphics]::FromImage($bmp)
      $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $bmp.Size)
      $file = Join-Path $dir ("skrin-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.png')
      $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
      $g.Dispose(); $bmp.Dispose()
      return "Tangkapan skrin disimpan: $file"
    }
    'open_app' {
      $hit = Find-App $arg
      if (-not $hit) { throw "App '$arg' tidak dijumpai dalam Start Menu" }
      Start-Process "explorer.exe" ("shell:AppsFolder\" + $hit.AppID)
      return "Membuka $($hit.Name)"
    }
    'list_apps'   { return ((Get-StartApps | Select-Object -ExpandProperty Name) -join "`n") }
    'open_url'    { Start-Process $arg; return 'Laman dibuka' }
    'open_folder' { if (-not (Test-Path $arg)) { New-Item -ItemType Directory -Force -Path $arg | Out-Null }; Start-Process "explorer.exe" $arg; return 'Folder dibuka' }
    'type_text' {
      $old = $null
      try { $old = Get-Clipboard -Raw } catch { }
      Set-Clipboard -Value $arg
      Start-Sleep -Milliseconds 80
      [System.Windows.Forms.SendKeys]::SendWait('^v')
      Start-Sleep -Milliseconds 400
      if ($null -ne $old -and $old -ne '') { Set-Clipboard -Value $old }
      return 'Ditaip'
    }
    'keys'        { [System.Windows.Forms.SendKeys]::SendWait($arg); return 'OK' }
    'shutdown'    { & shutdown.exe /s /t 30 /c "Lekir: PC akan ditutup dalam 30 saat. Batal: shutdown /a"; return 'PC akan ditutup dalam 30 saat' }
    'restart'     { & shutdown.exe /r /t 30 /c "Lekir: PC akan restart dalam 30 saat. Batal: shutdown /a"; return 'PC akan restart dalam 30 saat' }
    'cancel_shutdown' { & shutdown.exe /a; return 'Tutup PC dibatalkan' }
    'ping'        { return 'pong' }
    default       { throw "Arahan tidak dikenali: $($c.cmd)" }
  }
}

Out-Result 0 $true 'ready' $null
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if ($line.Trim() -eq '') { continue }
  $c = $null
  try {
    $c = $line | ConvertFrom-Json
    $t = Do-Cmd $c
    Out-Result $c.id $true $t $null
  } catch {
    $id = 0; if ($c) { $id = $c.id }
    Out-Result $id $false $_.Exception.Message $null
  }
}
