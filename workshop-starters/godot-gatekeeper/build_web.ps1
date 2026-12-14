# Build the web version of Who Goes There? 3D.
# Usage:  .\build_web.ps1
# Needs Godot 4.7+ with Web export templates installed.

param(
    [string]$Godot = ""
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not $Godot) {
    $cmd = Get-Command godot -ErrorAction SilentlyContinue
    if ($cmd) { $Godot = $cmd.Source }
}
if (-not $Godot) {
    $guess = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Recurse -Filter "Godot_v4*-stable_win64_console.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($guess) { $Godot = $guess.FullName }
}
if (-not $Godot -or -not (Test-Path $Godot)) {
    throw "Godot 4 not found. Pass it with -Godot 'C:\path\to\Godot_v4.7-stable_win64_console.exe'."
}

$version = & $Godot --version
Write-Host "Using Godot $version"
if ($version -notmatch "^4\.") { throw "This project needs Godot 4." }

$out = Join-Path $here "build\web"
New-Item -ItemType Directory -Force -Path $out | Out-Null

Write-Host "Importing resources..."
& $Godot --headless --path $here --import

Write-Host "Exporting web build to build\web ..."
& $Godot --headless --path $here --export-release "Web" (Join-Path $out "index.html")

Write-Host ""
Write-Host "Done. Your game is in: $out"
Write-Host "Open build\web\index.html in a browser, or upload the build\web folder."
Write-Host "Serve it over HTTP (not file://) so the .wasm loads:"
Write-Host "  python -m http.server 8000 --directory `"$out`""
