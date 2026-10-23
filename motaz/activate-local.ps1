param([switch]$StatusOnly)
$ErrorActionPreference = 'Stop'
$env:SALIS_MOTAZ_ROOT = $PSScriptRoot
if ($StatusOnly) {
    & (Join-Path $PSScriptRoot 'mvp-conductor.ps1') -Action Status
} else {
    & (Join-Path $PSScriptRoot 'mvp-conductor.ps1') -Action Monitor
}
