# ================================================================
#  (주)토방건설 홈페이지 편집 서버  (추가 설치 필요 없음 - Windows 기본 PowerShell)
#  - 홈페이지 폴더를 http://localhost:8765 로 열어주고
#  - 편집도구에서 [저장]을 누르면 HTML/JS 파일에 바로 저장합니다.
#  - 저장 전 원본은 _backup\editor_날짜시간\ 폴더에 자동 백업됩니다.
#  창을 닫으면 서버가 종료됩니다.
# ================================================================
param([int]$Port = 8765, [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Split-Path -Parent $MyInvocation.MyCommand.Path)).Path.TrimEnd('\')
$Utf8 = New-Object System.Text.UTF8Encoding($false)
$Utf8Bom = New-Object System.Text.UTF8Encoding($true)

$Mime = @{
  '.html' = 'text/html; charset=utf-8'; '.htm' = 'text/html; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.js' = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'; '.txt' = 'text/plain; charset=utf-8'
  '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.gif' = 'image/gif'
  '.webp' = 'image/webp'; '.svg' = 'image/svg+xml'; '.ico' = 'image/x-icon'
  '.pdf' = 'application/pdf'; '.woff' = 'font/woff'; '.woff2' = 'font/woff2'
  '.mp4' = 'video/mp4'; '.xlsx' = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
}

function Get-Query($req, [string]$name) {
  $raw = $req.RawUrl
  $i = $raw.IndexOf('?')
  if ($i -lt 0) { return $null }
  foreach ($pair in $raw.Substring($i + 1).Split('&')) {
    $kv = $pair.Split('=', 2)
    if ($kv[0] -eq $name -and $kv.Length -eq 2) { return [Uri]::UnescapeDataString($kv[1].Replace('+', ' ')) }
  }
  return $null
}

function Resolve-SafePath([string]$rel) {
  if ([string]::IsNullOrWhiteSpace($rel)) { return $null }
  $rel = $rel.Replace('/', '\').TrimStart('\')
  $full = [IO.Path]::GetFullPath([IO.Path]::Combine($Root, $rel))
  if (-not $full.StartsWith($Root + '\', [StringComparison]::OrdinalIgnoreCase)) { return $null }
  return $full
}

function Send-Bytes($ctx, [int]$code, [byte[]]$bytes, [string]$type) {
  $res = $ctx.Response
  $res.StatusCode = $code
  $res.ContentType = $type
  $res.Headers['Cache-Control'] = 'no-store'
  $res.ContentLength64 = $bytes.Length
  $res.OutputStream.Write($bytes, 0, $bytes.Length)
}
function Send-Text($ctx, [int]$code, [string]$text) {
  Send-Bytes $ctx $code ($Utf8.GetBytes($text)) 'text/plain; charset=utf-8'
}
function Read-Body($req) {
  $ms = New-Object IO.MemoryStream
  $req.InputStream.CopyTo($ms)
  return , $ms.ToArray()
}

function Handle($ctx) {
  $req = $ctx.Request
  $path = [Uri]::UnescapeDataString($req.Url.AbsolutePath)

  if ($path -eq '/__editor/ping') { Send-Text $ctx 200 'ok'; return }

  if ($path -eq '/__editor/pages') {
    $names = Get-ChildItem -LiteralPath $Root -Filter *.html -File | ForEach-Object { $_.Name }
    Send-Text $ctx 200 (($names) -join "`n"); return
  }

  if ($path -eq '/__editor/save' -and $req.HttpMethod -eq 'POST') {
    $rel = Get-Query $req 'path'
    $full = Resolve-SafePath $rel
    if (-not $full) { Send-Text $ctx 400 'bad path'; return }
    $ext = [IO.Path]::GetExtension($full).ToLower()
    if (@('.html', '.js') -notcontains $ext -or $full -like '*\_backup\*') { Send-Text $ctx 400 'not allowed'; return }
    $stamp = Get-Query $req 'stamp'
    if ($stamp -notmatch '^[0-9_]+$') { $stamp = Get-Date -Format 'yyyyMMdd_HHmmss' }
    $text = $Utf8.GetString((Read-Body $req))
    $crlf = $true; $bom = $false
    if (Test-Path -LiteralPath $full) {
      $old = [IO.File]::ReadAllBytes($full)
      $bom = ($old.Length -ge 3 -and $old[0] -eq 0xEF -and $old[1] -eq 0xBB -and $old[2] -eq 0xBF)
      $crlf = $Utf8.GetString($old).Contains("`r`n")
      $relNorm = $full.Substring($Root.Length + 1)
      $bfile = Join-Path (Join-Path $Root ('_backup\editor_' + $stamp)) $relNorm
      $bdir = Split-Path -Parent $bfile
      if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }
      if (-not (Test-Path -LiteralPath $bfile)) { [IO.File]::WriteAllBytes($bfile, $old) }
    }
    $text = $text.Replace("`r`n", "`n")
    if ($crlf) { $text = $text.Replace("`n", "`r`n") }
    $enc = $Utf8; if ($bom) { $enc = $Utf8Bom }
    [IO.File]::WriteAllText($full, $text, $enc)
    Write-Host ("  [저장] " + $rel + "   (백업: _backup\editor_" + $stamp + ")") -ForegroundColor Green
    Send-Text $ctx 200 'saved'; return
  }

  if ($path -eq '/__editor/upload' -and $req.HttpMethod -eq 'POST') {
    $name = Get-Query $req 'name'
    if (-not $name) { $name = 'image.png' }
    $ext = [IO.Path]::GetExtension($name).ToLower()
    if (@('.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg') -notcontains $ext) { Send-Text $ctx 400 'image only'; return }
    $base = [IO.Path]::GetFileNameWithoutExtension($name) -replace '[^\w\-]', '_'
    if ($base.Length -gt 40) { $base = $base.Substring(0, 40) }
    $dir = Join-Path $Root 'assets\images\uploads'
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $fn = (Get-Date -Format 'yyyyMMdd_HHmmss') + '_' + $base + $ext
    [IO.File]::WriteAllBytes((Join-Path $dir $fn), (Read-Body $req))
    Write-Host ("  [그림] assets/images/uploads/" + $fn) -ForegroundColor Cyan
    Send-Text $ctx 200 ('assets/images/uploads/' + $fn); return
  }

  # ---- 일반 파일 제공 ----
  if ($path -eq '/') { $path = '/index.html' }
  $full = Resolve-SafePath $path
  if ($full -and (Test-Path -LiteralPath $full -PathType Container)) { $full = Join-Path $full 'index.html' }
  if (-not $full -or -not (Test-Path -LiteralPath $full -PathType Leaf)) { Send-Text $ctx 404 'Not Found'; return }
  $ext = [IO.Path]::GetExtension($full).ToLower()
  $type = $Mime[$ext]; if (-not $type) { $type = 'application/octet-stream' }
  Send-Bytes $ctx 200 ([IO.File]::ReadAllBytes($full)) $type
}

# ---- 서버 시작 (사용 중이면 다음 포트) ----
$listener = $null
for ($p = $Port; $p -lt $Port + 20; $p++) {
  try {
    $l = New-Object System.Net.HttpListener
    $l.Prefixes.Add("http://localhost:$p/")
    $l.Start()
    $listener = $l; $Port = $p; break
  } catch { }
}
if (-not $listener) { Write-Host '서버를 시작하지 못했습니다. (포트 사용 중)' -ForegroundColor Red; exit 1 }

$url = "http://localhost:$Port/index.html?edit"
Write-Host ''
Write-Host '  ==============================================' -ForegroundColor Yellow
Write-Host '   토방건설 홈페이지 편집기가 실행되었습니다' -ForegroundColor Yellow
Write-Host '  ==============================================' -ForegroundColor Yellow
Write-Host "   주소 : $url"
Write-Host '   편집을 마치면 이 창을 닫으세요.'
Write-Host ''
if (-not $NoBrowser) { Start-Process $url }

try {
  while ($listener.IsListening) {
    $task = $listener.GetContextAsync()
    while (-not $task.AsyncWaitHandle.WaitOne(500)) { }
    $ctx = $task.GetAwaiter().GetResult()
    try { Handle $ctx }
    catch {
      Write-Host ("  [오류] " + $_.Exception.Message) -ForegroundColor Red
      try { Send-Text $ctx 500 $_.Exception.Message } catch { }
    }
    finally { try { $ctx.Response.OutputStream.Close() } catch { } }
  }
} finally { $listener.Stop() }
