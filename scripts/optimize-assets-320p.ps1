<#
.SYNOPSIS
  可选低内存优化脚本：使用 ffmpeg 将 720p VP9-Alpha .webm 透明动画无损缩放为 320p，
  输出到 assets/webm_320p/。桌宠开启「优先加载 320p 低内存版素材」后会自动优先使用，
  显著降低 WebView2 视频解码缓冲内存与磁盘空间占用（清晰度在 72~180px 桌宠尺寸下完全一致）。

.REQUIREMENTS
  需要本机已安装 ffmpeg（可用 winget install Gyan.FFmpeg 安装）。
#>
param(
    [int]$Height = 320,
    [switch]$Local
)

$ErrorActionPreference = 'Stop'

if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
    Write-Error "未检测到 ffmpeg。请先运行: winget install Gyan.FFmpeg"
    exit 1
}

$targetRoot = if ($Local) {
    Join-Path (Resolve-Path (Join-Path $PSScriptRoot '..')).Path 'assets'
} else {
    Join-Path $env:APPDATA 'com.community.gemini-desktop-pet\assets'
}

$srcDir = Join-Path $targetRoot 'webm'
$dstDir = Join-Path $targetRoot 'webm_320p'

if (-not (Test-Path -LiteralPath $srcDir)) {
    Write-Error "未找到源动画目录: $srcDir 。请先运行 download-assets.ps1。"
    exit 1
}

New-Item -ItemType Directory -Force -Path $dstDir | Out-Null

$files = Get-ChildItem -LiteralPath $srcDir -Filter '*.webm' | Sort-Object Name
$total = $files.Count
$i = 0

foreach ($f in $files) {
    $i++
    $out = Join-Path $dstDir $f.Name
    if (Test-Path -LiteralPath $out) {
        Write-Host "[$i/$total] 已存在，跳过: $($f.Name)" -ForegroundColor DarkGray
        continue
    }
    Write-Host "[$i/$total] 转换 ${Height}p 透明动画: $($f.Name) ..." -ForegroundColor Cyan
    & ffmpeg -hide_banner -loglevel error -y `
        -c:v libvpx-vp9 -i $f.FullName `
        -vf "scale=-2:${Height}:flags=lanczos" `
        -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 -crf 30 -b:v 0 -an `
        $out
}

Write-Host "`n全部 $total 个动画已优化完成并保存到 $dstDir ！" -ForegroundColor Green
Write-Host "请点击桌宠右键「重新扫描素材」，即可自动启用 320p 低内存渲染。" -ForegroundColor Green
