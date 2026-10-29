<#
.SYNOPSIS
    INGRAIN MEET AI - 1-Click Server Startup Script for Windows 11
.DESCRIPTION
    Launches Ollama, Whisper AI service, Vexa meeting bot runner, and Express Web application
    using Docker Compose or native services without touching existing company applications.
#>

[CmdletBinding()]
param(
    [switch]$Build
)

$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Starting INGRAIN MEET AI (Self-Hosted Architecture)    " -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Start Ollama and pull qwen3:4b-instruct model if needed
if (Get-Command ollama -ErrorAction SilentlyContinue) {
    Write-Host "[1/3] Ensuring local Ollama daemon is active..." -ForegroundColor Yellow
    Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    Write-Host "      Checking Ollama model (qwen3:4b-instruct)..." -ForegroundColor Gray
    ollama pull qwen3:4b-instruct
}

# 2. Launch Containers via Docker Compose
if (Get-Command docker -ErrorAction SilentlyContinue) {
    Write-Host "[2/3] Launching Docker Compose stack (Node + FastAPI + Ollama + Vexa)..." -ForegroundColor Yellow
    if ($Build) {
        docker compose up -d --build
    } else {
        docker compose up -d
    }
} else {
    Write-Warning "Docker not found. Falling back to local Node.js process..."
    Start-Process -FilePath "npm" -ArgumentList "start" -WorkingDirectory $root
}

# 3. Wait and Verify Health
Write-Host "[3/3] Verifying server health on http://localhost:3000..." -ForegroundColor Yellow
Start-Sleep -Seconds 4
try {
    $res = Invoke-RestMethod -Uri "http://localhost:3000/api/health" -TimeoutSec 10
    Write-Host "`nINGRAIN MEET AI is ONLINE and ready!" -ForegroundColor Green
    Write-Host "  Web Dashboard: http://localhost:3000" -ForegroundColor Cyan
    Write-Host "  Local SQLite:   $($res.database)" -ForegroundColor Gray
    Write-Host "  AI Engine:      $($res.aiStatus.systemSummary)" -ForegroundColor Gray
} catch {
    Write-Warning "Server is still starting up. Please check http://localhost:3000 in a few moments."
}
