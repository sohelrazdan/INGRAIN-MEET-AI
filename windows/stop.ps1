<#
.SYNOPSIS
    INGRAIN MEET AI - Graceful Server Shutdown Script
.DESCRIPTION
    Stops containers cleanly while preserving all SQLite meeting records,
    Ollama models, and audio files in persistent volumes.
#>

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

Write-Host "Stopping INGRAIN MEET AI containers cleanly..." -ForegroundColor Yellow
if (Get-Command docker -ErrorAction SilentlyContinue) {
    docker compose down
    Write-Host "All containers stopped. Meeting records and audio data preserved." -ForegroundColor Green
} else {
    Write-Host "No active Docker stack found." -ForegroundColor Gray
}
