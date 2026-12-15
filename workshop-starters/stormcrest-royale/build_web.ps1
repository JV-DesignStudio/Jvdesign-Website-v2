# build_web.ps1 - export Stormcrest Royale as a browser game.
#
# Usage:
#   .\build_web.ps1                 # release build into build\web
#   .\build_web.ps1 -Demo           # build, brand the shell and copy into workshops\demos\stormcrest-royale
#   .\build_web.ps1 -Godot "C:\path\Godot_v4.7-stable_win64.exe"
#
# Requires Godot 4.7 (or a newer 4.x) with the Web export templates installed
# from Editor > Manage Export Templates.

param(
    [string]$Godot = $env:GODOT_BIN,
    [switch]$Debug,
    [switch]$Demo
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$outDir = Join-Path $root "build\web"
$outFile = Join-Path $outDir "index.html"
$preset = "Web"

function Find-Godot {
    param([string]$Explicit)
    if ($Explicit) {
        if (Test-Path -LiteralPath $Explicit) { return (Resolve-Path -LiteralPath $Explicit).Path }
        $cmd = Get-Command $Explicit -ErrorAction SilentlyContinue
        if ($cmd) { return $cmd.Source }
        throw "Godot executable not found at '$Explicit'."
    }
    foreach ($name in @("godot", "godot4", "Godot", "Godot_v4.7.2-stable_win64")) {
        $cmd = Get-Command $name -ErrorAction SilentlyContinue
        if ($cmd) { return $cmd.Source }
    }
    $searchDirs = @(
        (Join-Path $env:LOCALAPPDATA "Programs"),
        (Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages"),
        $env:ProgramFiles,
        (Join-Path $env:USERPROFILE "Downloads"),
        (Join-Path $env:USERPROFILE "Desktop")
    )
    foreach ($dir in $searchDirs) {
        if (-not $dir -or -not (Test-Path -LiteralPath $dir)) { continue }
        $exe = Get-ChildItem -LiteralPath $dir -Recurse -Depth 5 -File -Filter "Godot*.exe" -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -notmatch "console" } |
            Sort-Object LastWriteTime -Descending |
            Select-Object -First 1
        if ($exe) { return $exe.FullName }
    }
    throw "Could not find Godot 4.7. Install Godot, set GODOT_BIN, or pass -Godot."
}

$godotExe = Find-Godot -Explicit $Godot
Write-Host "Godot:  $godotExe"
$version = (& $godotExe --version 2>&1 | Out-String).Trim()
Write-Host "Version: $version"
if ($version -notmatch "^4\.") { throw "This project targets Godot 4.x, but '$version' was found." }

New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$gdignore = Join-Path $root "build\.gdignore"
if (-not (Test-Path -LiteralPath $gdignore)) { Set-Content -LiteralPath $gdignore -Value "" -NoNewline }

Write-Host "Refreshing import cache..."
& $godotExe --headless --path $root --import | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Godot import failed (exit $LASTEXITCODE)." }

$mode = if ($Debug) { "--export-debug" } else { "--export-release" }
Write-Host "Exporting preset '$preset' ($mode) -> build\web\index.html"
& $godotExe --headless --path $root $mode $preset "build/web/index.html" 2>&1 | Out-Host
if ($LASTEXITCODE -ne 0) { throw "Export failed (exit $LASTEXITCODE). Check the Web export templates are installed." }
if (-not (Test-Path -LiteralPath $outFile)) { throw "Export reported success but no index.html was written." }

$brand = Join-Path $root "tools\brand-web.cjs"
if (Test-Path -LiteralPath $brand) {
    node $brand $outFile
    if ($LASTEXITCODE -ne 0) { throw "brand-web failed." }
}

$files = Get-ChildItem -LiteralPath $outDir -File -Force
Write-Host ""
Write-Host "Web build ready: $outDir"
$files | Sort-Object Name | ForEach-Object { Write-Host ("  {0,-28} {1,10:N0} bytes" -f $_.Name, $_.Length) }
Write-Host ""
Write-Host "Test locally:  python -m http.server 8000 --directory build\web"
Write-Host "Then open:     http://localhost:8000/"

if ($Demo) {
    $siteRoot = Split-Path (Split-Path $root -Parent) -Parent
    $demoDir = Join-Path $siteRoot "workshops\demos\stormcrest-royale"
    New-Item -ItemType Directory -Force -Path $demoDir | Out-Null
    Get-ChildItem -LiteralPath $demoDir -File -ErrorAction SilentlyContinue | Remove-Item -Force
    Copy-Item -Path (Join-Path $outDir "*") -Destination $demoDir -Force
    Write-Host ""
    Write-Host "Copied browser demo -> $demoDir"
}
