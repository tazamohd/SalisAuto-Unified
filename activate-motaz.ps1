param([switch]$StatusOnly)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
& (Join-Path $PSScriptRoot 'motaz\activate-local.ps1') -StatusOnly:$StatusOnly
