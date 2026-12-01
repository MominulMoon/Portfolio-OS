# Generates the Open Graph image and PWA icons from the profile avatar.
# Re-run after changing apps/web/public/images/profile/Moon.jpeg or the name/role in the API profile.
#   powershell -ExecutionPolicy Bypass -File apps/web/scripts/generate-social-images.ps1
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'

$public = Join-Path (Get-Location) 'apps\web\public'
$iconsDir = Join-Path $public 'icons'
New-Item -ItemType Directory -Force -Path $iconsDir | Out-Null

$src = [System.Drawing.Bitmap]::FromFile((Join-Path $public 'images\profile\Moon.jpeg'))
$side = [Math]::Min($src.Width, $src.Height)
$crop = New-Object System.Drawing.Rectangle ([int](($src.Width - $side) / 2)), ([int](($src.Height - $side) / 2)), $side, $side

function New-Graphics([System.Drawing.Bitmap]$bmp) {
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.PixelOffsetMode = 'HighQuality'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  return $g
}

function Save-Icon([string]$path, [int]$size, [double]$padding, [bool]$rounded) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = New-Graphics $bmp
  $g.Clear([System.Drawing.Color]::FromArgb(17, 17, 17))
  $inner = [int]($size * (1 - 2 * $padding))
  $off = [int](($size - $inner) / 2)
  if ($rounded) {
    $radius = [int]($inner * 0.22)
    $path2 = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $radius * 2
    $path2.AddArc($off + $inner - $d, $off, $d, $d, 270, 90)
    $path2.AddArc($off + $inner - $d, $off + $inner - $d, $d, $d, 0, 90)
    $path2.AddArc($off, $off + $inner - $d, $d, $d, 90, 90)
    $path2.AddArc($off, $off, $d, $d, 180, 90)
    $path2.CloseFigure()
    $g.SetClip($path2)
  }
  $g.DrawImage($script:src, (New-Object System.Drawing.Rectangle $off, $off, $inner, $inner), $script:crop, [System.Drawing.GraphicsUnit]::Pixel)
  $g.ResetClip()
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  Write-Host "wrote $path"
}

Save-Icon (Join-Path $iconsDir 'icon-192.png') 192 0.0 $true
Save-Icon (Join-Path $iconsDir 'icon-512.png') 512 0.0 $true
Save-Icon (Join-Path $iconsDir 'icon-maskable-512.png') 512 0.2 $false
Save-Icon (Join-Path $iconsDir 'apple-touch-icon.png') 180 0.0 $false

# ---------------------------------------------------------------------------
# Open Graph image (1200x630)
# ---------------------------------------------------------------------------
$W = 1200
$H = 630
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = New-Graphics $bmp

$full = New-Object System.Drawing.Rectangle 0, 0, $W, $H
$bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush $full, ([System.Drawing.Color]::FromArgb(29, 29, 29)), ([System.Drawing.Color]::FromArgb(44, 0, 30)), 20.0
$g.FillRectangle($bg, $full)

$accent = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(233, 84, 32))
$g.FillRectangle($accent, 0, 0, 14, $H)

# Avatar in a circle
$d = 300
$ax = 96
$ay = [int](($H - $d) / 2)
$circle = New-Object System.Drawing.Drawing2D.GraphicsPath
$circle.AddEllipse($ax, $ay, $d, $d)
$g.SetClip($circle)
$g.DrawImage($src, (New-Object System.Drawing.Rectangle $ax, $ay, $d, $d), $crop, [System.Drawing.GraphicsUnit]::Pixel)
$g.ResetClip()
$ring = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(110, 255, 255, 255)), 4
$g.DrawEllipse($ring, $ax, $ay, $d, $d)

$white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
$muted = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(190, 183, 176))
$tx = $ax + $d + 64
$px = [System.Drawing.GraphicsUnit]::Pixel
$maxWidth = $W - $tx - 56
# Built from a char code so this script stays ASCII-only (Windows PowerShell reads BOM-less files as ANSI).
$dot = [string][char]0x00B7

function Draw-Fitted([string]$text, [float]$size, [System.Drawing.FontStyle]$style, [System.Drawing.Brush]$brush, [float]$x, [float]$y) {
  $font = New-Object System.Drawing.Font 'Segoe UI', $size, $style, $px
  $width = $g.MeasureString($text, $font).Width
  if ($width -gt $script:maxWidth) {
    $font.Dispose()
    $font = New-Object System.Drawing.Font 'Segoe UI', ([float]([Math]::Floor($size * $script:maxWidth / $width))), $style, $px
  }
  $g.DrawString($text, $font, $brush, $x, $y)
  $height = $font.GetHeight($g)
  $font.Dispose()
  return $height
}

$y = 150
$y += Draw-Fitted 'MD Moon Babu' 68 ([System.Drawing.FontStyle]::Bold) $white $tx $y
$y += 10
$y += Draw-Fitted "CSE Undergraduate @ RUET $dot Full-Stack Developer" 30 ([System.Drawing.FontStyle]::Regular) $white $tx $y
$y += 26

$pillText = 'Ubuntu Desktop Portfolio'
$fPill = New-Object System.Drawing.Font 'Segoe UI', 28, ([System.Drawing.FontStyle]::Bold), $px
$sz = $g.MeasureString($pillText, $fPill)
$pillRect = New-Object System.Drawing.RectangleF $tx, $y, ($sz.Width + 52), ($sz.Height + 18)
$pill = New-Object System.Drawing.Drawing2D.GraphicsPath
$r = $pillRect.Height / 2
$pill.AddArc($pillRect.Right - 2 * $r, $pillRect.Y, 2 * $r, 2 * $r, 270, 90)
$pill.AddArc($pillRect.Right - 2 * $r, $pillRect.Bottom - 2 * $r, 2 * $r, 2 * $r, 0, 90)
$pill.AddArc($pillRect.X, $pillRect.Bottom - 2 * $r, 2 * $r, 2 * $r, 90, 90)
$pill.AddArc($pillRect.X, $pillRect.Y, 2 * $r, 2 * $r, 180, 90)
$pill.CloseFigure()
$g.FillPath($accent, $pill)
$g.DrawString($pillText, $fPill, $white, ($tx + 26), ($pillRect.Y + 8))
$y += $pillRect.Height + 30

$y += Draw-Fitted "Projects $dot Live Codeforces & GitHub stats $dot AI assistant" 24 ([System.Drawing.FontStyle]::Regular) $muted $tx $y
$y += 8
Draw-Fitted "Terminal $dot Guestbook $dot Motion devlog $dot Kart Royale" 24 ([System.Drawing.FontStyle]::Regular) $muted $tx $y | Out-Null

$og = Join-Path $public 'images\og.png'
$bmp.Save($og, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
$src.Dispose()
Write-Host "wrote $og"
