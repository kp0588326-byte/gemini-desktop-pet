<#
.SYNOPSIS
  一键下载 Gemini 娘桌宠透明 WebM 动画素材（兼容 18 款核心包与 106 款全量高清包）。
  素材源自 MIT 开源仓库 Chenxuan-Xie/antigravity-gemini-pet。

.EXAMPLE
  # 下载 18 款核心动画（约 55 MB，快速上手）
  powershell -ExecutionPolicy Bypass -File .\scripts\download-assets.ps1 -Pack core

.EXAMPLE
  # 下载全部 106 款高清动画（约 356 MB，解锁全部美食/节日/玩耍动作）
  powershell -ExecutionPolicy Bypass -File .\scripts\download-assets.ps1 -Pack full

.EXAMPLE
  # 离线解压已手动下载的 gemini-pet-v4-106-hd-pack.zip
  powershell -ExecutionPolicy Bypass -File .\scripts\download-assets.ps1 -Pack full -ZipPath "D:\Downloads\gemini-pet-v4-106-hd-pack.zip"
#>
param(
    [ValidateSet('core', 'full')]
    [string]$Pack = 'core',
    [string]$ZipPath = '',
    [switch]$Local
)

$ErrorActionPreference = 'Stop'

try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
} catch {}

Add-Type -AssemblyName System.IO.Compression.FileSystem

$targetRoot = if ($Local) {
    Join-Path (Resolve-Path (Join-Path $PSScriptRoot '..')).Path 'assets'
} else {
    Join-Path $env:APPDATA 'com.community.gemini-desktop-pet\assets'
}

$webmDir = Join-Path $targetRoot 'webm'
New-Item -ItemType Directory -Force -Path $webmDir | Out-Null

Write-Host "目标素材目录: $webmDir" -ForegroundColor Cyan

if ($Pack -eq 'core') {
    $coreIds = @(
        'idle', 'drag',
        'click_happy', 'click_shy', 'click_tickle', 'click_tsundere', 'click_wave',
        'turn', 'move_crab', 'move_step', 'move_run',
        'work_think', 'work_tool', 'work_result', 'work_wait', 'work_success', 'work_error',
        'eat_token'
    )

    $baseUrl = 'https://raw.githubusercontent.com/Chenxuan-Xie/antigravity-gemini-pet/main/assets/webm'
    $i = 0
    foreach ($id in $coreIds) {
        $i++
        $dest = Join-Path $webmDir "$id.webm"
        if (Test-Path -LiteralPath $dest) {
            Write-Host "[$i/$($coreIds.Count)] 已存在，跳过: $id.webm" -ForegroundColor DarkGray
            continue
        }
        $url = "$baseUrl/$id.webm"
        Write-Host "[$i/$($coreIds.Count)] 正在下载: $id.webm ..." -ForegroundColor Green
        Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing
    }
    Write-Host "`n核心 18 款动画已准备就绪！在桌宠右键或托盘点击「重新扫描素材」即可生效。" -ForegroundColor Green
    exit 0
}

# Full 106 pack
$archivePath = $ZipPath
$tempZip = ''
if (-not $archivePath) {
    $downloadUrl = 'https://github.com/Chenxuan-Xie/antigravity-enhancement-suite/releases/download/pet-pack-v4.0/gemini-pet-v4-106-hd-pack.zip'
    $tempZip = Join-Path ([IO.Path]::GetTempPath()) ("gemini-pet-106-" + [Guid]::NewGuid().ToString('N').Substring(0, 8) + '.zip')
    Write-Host "正在下载 106 款全量动画包（约 356 MB）..." -ForegroundColor Cyan
    Write-Host "来源: $downloadUrl" -ForegroundColor DarkGray
    Invoke-WebRequest -Uri $downloadUrl -OutFile $tempZip -UseBasicParsing
    $archivePath = $tempZip
}

if (-not (Test-Path -LiteralPath $archivePath)) {
    throw "未找到压缩包: $archivePath"
}

Write-Host "正在解压透明 .webm 动画到 $webmDir ..." -ForegroundColor Cyan
$zip = [System.IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $archivePath).Path)
$count = 0
try {
    foreach ($entry in $zip.Entries) {
        if ($entry.Name -and $entry.Name -match '^[a-z0-9_-]+\.webm$') {
            $outFile = Join-Path $webmDir $entry.Name
            [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $outFile, $true)
            $count++
        }
    }
} finally {
    $zip.Dispose()
    if ($tempZip -and (Test-Path -LiteralPath $tempZip)) {
        Remove-Item -LiteralPath $tempZip -Force -ErrorAction SilentlyContinue
    }
}

Write-Host "`n已成功解压 $count 款动画到 $webmDir ！" -ForegroundColor Green
Write-Host "提示：如需进一步压低内存占用，可继续运行 .\scripts\optimize-assets-320p.ps1 生成 320p 低内存版。" -ForegroundColor Yellow
