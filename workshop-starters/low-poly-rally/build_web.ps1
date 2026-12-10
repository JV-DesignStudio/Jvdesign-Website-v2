# build_web.ps1 - export Low Poly Rally as a website build.
#
# Usage:
#   .\build_web.ps1                       # release build into build/web
#   .\build_web.ps1 -Debug                # debug build (larger, slower)
#   .\build_web.ps1 -Godot "C:\path\Godot_v4.7-stable_win64.exe"
#
# Requires Godot 4.7 (or a newer 4.x) with the Web export templates installed
# from Editor > Manage Export Templates.

param(
    [string]$Godot = $env:GODOT_BIN,
    [switch]$Debug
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

    foreach ($name in @("godot", "godot4", "Godot", "Godot_v4.7-stable_win64")) {
        $cmd = Get-Command $name -ErrorAction SilentlyContinue
        if ($cmd) { return $cmd.Source }
    }

    $searchDirs = @(
        (Join-Path $env:LOCALAPPDATA "Programs"),
        $env:ProgramFiles,
        ${env:ProgramFiles(x86)},
        (Join-Path $env:USERPROFILE "Downloads"),
        (Join-Path $env:USERPROFILE "Desktop")
    )

    foreach ($dir in $searchDirs) {
        if (-not $dir -or -not (Test-Path -LiteralPath $dir)) { continue }
        $exe = Get-ChildItem -LiteralPath $dir -Recurse -Depth 3 -File -Filter "Godot*.exe" -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -notmatch "console" } |
            Sort-Object LastWriteTime -Descending |
            Select-Object -First 1
        if ($exe) { return $exe.FullName }
    }

    throw @"
Could not find the Godot 4.7 executable.
Install Godot, then either add it to PATH, set the GODOT_BIN environment
variable, or run:
    .\build_web.ps1 -Godot "C:\path\to\Godot_v4.7-stable_win64.exe"
"@
}

$godotExe = Find-Godot -Explicit $Godot
Write-Host "Godot:  $godotExe"

$version = (& $godotExe --version 2>&1 | Out-String).Trim()
Write-Host "Version: $version"
if ($LASTEXITCODE -ne 0) {
    throw "Godot did not report a version (exit $LASTEXITCODE)."
}
if ($version -notmatch "^4\.") {
    throw "This project targets Godot 4.x, but '$version' was found."
}

New-Item -ItemType Directory -Force -Path $outDir | Out-Null

# Keep Godot from importing the export output as project resources. Without
# this, a second export re-imports build/web/*.png and packs junk .import files.
$buildRoot = Join-Path $root "build"
$gdignore = Join-Path $buildRoot ".gdignore"
if (-not (Test-Path -LiteralPath $gdignore)) {
    Set-Content -LiteralPath $gdignore -Value "" -NoNewline
}

# Refresh the import cache so a first run / new machine is consistent.
Write-Host "Refreshing import cache..."
& $godotExe --headless --path $root --import | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw "Godot import failed (exit $LASTEXITCODE)."
}

$mode = if ($Debug) { "--export-debug" } else { "--export-release" }
Write-Host "Exporting preset '$preset' ($mode) -> build\web\index.html"

& $godotExe --headless --path $root $mode $preset "build/web/index.html"
if ($LASTEXITCODE -ne 0) {
    throw @"
Export failed (exit $LASTEXITCODE).
Check that the Web export templates are installed for this Godot version:
  Editor > Manage Export Templates > Download and Install
"@
}

if (-not (Test-Path -LiteralPath $outFile)) {
    throw "Export reported success but no index.html was written to build\web."
}

# Wrap the Godot shell in the branded workshop landing page.
# The generated shell is renamed to game.html so index.html can embed it.
$webSrc = Join-Path $root "web"
$landingSrc = Join-Path $webSrc "index.html"
if (Test-Path -LiteralPath $landingSrc) {
    $gameShell = Join-Path $outDir "game.html"
    if (Test-Path -LiteralPath $gameShell) {
        Remove-Item -LiteralPath $gameShell -Force
    }
    Move-Item -LiteralPath $outFile -Destination $gameShell -Force
    Copy-Item -LiteralPath $landingSrc -Destination $outFile -Force

    # Copy hosting config (netlify.toml, vercel.json, _headers, .htaccess, robots.txt).
    Get-ChildItem -LiteralPath $webSrc -File -Force |
        Where-Object { $_.Name -ne "index.html" } |
        ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $outDir $_.Name) -Force }
    Write-Host "Landing page wrapped: index.html -> game.html"
}

$files = Get-ChildItem -LiteralPath $outDir -File -Force -ErrorAction SilentlyContinue
Write-Host ""
Write-Host "Web build ready: $outDir"
$files | Sort-Object Name | ForEach-Object { Write-Host ("  {0,-28} {1,10:N0} bytes" -f $_.Name, $_.Length) }
Write-Host ""
Write-Host "Test locally (choose one):"
Write-Host "  python -m http.server 8000 --directory build\web"
Write-Host "  npx serve build\web"
Write-Host "Then open http://localhost:8000/"
Write-Host ""
Write-Host "Hosting: upload the CONTENTS of build\web to any static host (Netlify,"
Write-Host "Vercel, GitHub Pages, Firebase Hosting, an S3 bucket, or your web root)."
Write-Host "Serve .wasm as application/wasm. Keep index.html, .wasm, .pck and .js in"
Write-Host "the same folder. This build has threads disabled, so it does not need the"
Write-Host "Cross-Origin-Opener/Embedder-Policy headers."
