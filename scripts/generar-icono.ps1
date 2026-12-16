# Genera images/icon.png (256x256) a partir de images/DailyPush-Logo.png.
# Recorta el marco gris que rodea al cuadrado redondeado y deja transparentes las esquinas.
# Uso (Windows): powershell -File scripts/generar-icono.ps1
Add-Type -AssemblyName System.Drawing

$raiz = Split-Path -Parent $PSScriptRoot
$origen = Join-Path $raiz 'images\DailyPush-Logo.png'
$destino = Join-Path $raiz 'images\icon.png'
$tamano = 256

# Zona del cuadrado oscuro dentro de la imagen de 2048x2048 (con unos píxeles de margen interior)
$recorte = New-Object System.Drawing.Rectangle 90, 90, 1868, 1868
$radio = 58

$logo = [System.Drawing.Bitmap]::FromFile($origen)
$icono = New-Object System.Drawing.Bitmap $tamano, $tamano, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($icono)
$g.SmoothingMode = 'AntiAlias'
$g.InterpolationMode = 'HighQualityBicubic'
$g.PixelOffsetMode = 'HighQuality'
$g.Clear([System.Drawing.Color]::Transparent)

$d = $radio * 2
$ruta = New-Object System.Drawing.Drawing2D.GraphicsPath
$ruta.AddArc(0, 0, $d, $d, 180, 90)
$ruta.AddArc($tamano - $d, 0, $d, $d, 270, 90)
$ruta.AddArc($tamano - $d, $tamano - $d, $d, $d, 0, 90)
$ruta.AddArc(0, $tamano - $d, $d, $d, 90, 90)
$ruta.CloseFigure()
$g.SetClip($ruta)
$g.DrawImage($logo, (New-Object System.Drawing.Rectangle 0, 0, $tamano, $tamano), $recorte, [System.Drawing.GraphicsUnit]::Pixel)

$icono.Save($destino, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $icono.Dispose(); $logo.Dispose()
Write-Host "Icono escrito en $destino"