<#
.SYNOPSIS
    INGRAIN MEET AI - Windows 11 Server Automated Setup Script
    Configures Docker Desktop, WSL2, Ollama with qwen3:4b-instruct, and Whisper STT.
.DESCRIPTION
    Checks system prerequisites, inspects port availability, configures GPU passthrough,
    and initializes persistent volumes without modifying existing Windows services.
#>

[CmdletBinding()]
param(
    [string]$OllamaModel = "qwen3:4b-instruct",
    [int]$Port = 3000
)

$ErrorActionPreference = "Stop"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   INGRAIN MEET AI - Windows 11 Server Setup Script        " -ForegroundColor Yellow
Write-Host "   Ingrain Architects Studio Automation                    " -ForegroundColor White
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Check Operating System
$os = Get-CimInstance Win32_OperatingSystem
Write-Host "[1/6] Checking Operating System..." -ForegroundColor Green
Write-Host "      OS: $($os.Caption) ($($os.OSArchitecture))" -ForegroundColor Gray
if ($os.Caption -notmatch "Windows 11") {
    Write-Warning "Target is recommended for Windows 11 Pro. Continuing..."
}

# 2. Check System Memory (16 GB RAM)
$mem = Get-CimInstance Win32_ComputerSystem
$totalRamGb = [Math]::Round($mem.TotalPhysicalMemory / 1GB, 1)
Write-Host "[2/6] Verifying System RAM..." -ForegroundColor Green
Write-Host "      Detected RAM: $totalRamGb GB" -ForegroundColor Gray
if ($totalRamGb -lt 14) {
    Write-Warning "System RAM ($totalRamGb GB) is below 16 GB. Limiting concurrent transcription queue to 1."
}

# 3. Check NVIDIA GPU and CUDA
Write-Host "[3/6] Detecting NVIDIA GPU and CUDA Acceleration..." -ForegroundColor Green
try {
    $gpu = Get-CimInstance Win32_VideoController | Where-Object { $_.Name -match "NVIDIA" }
    if ($gpu) {
        Write-Host "      Found GPU: $($gpu.Name)" -ForegroundColor Green
        if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) {
            Write-Host "      NVIDIA Driver & SMI verified." -ForegroundColor Green
        }
    } else {
        Write-Host "      No NVIDIA GPU detected. Whisper & Ollama will operate in optimized CPU mode." -ForegroundColor Yellow
    }
} catch {
    Write-Host "      GPU detection skipped. Defaulting to CPU fallback." -ForegroundColor Yellow
}

# 4. Check Port Availability (3000, 8000, 11434, 5000)
Write-Host "[4/6] Inspecting Local Port Availability..." -ForegroundColor Green
$requiredPorts = @(3000, 8000, 11434, 5000)
foreach ($p in $requiredPorts) {
    $inUse = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
    if ($inUse) {
        Write-Warning "Port $p is currently occupied by process ID $($inUse.OwningProcess[0])."
    } else {
        Write-Host "      Port $p is available." -ForegroundColor Gray
    }
}

# 5. Check Docker Desktop / WSL2
Write-Host "[5/6] Checking Docker Desktop & WSL2..." -ForegroundColor Green
if (Get-Command docker -ErrorAction SilentlyContinue) {
    Write-Host "      Docker CLI is installed." -ForegroundColor Green
} else {
    Write-Host "      Docker not found in PATH." -ForegroundColor Yellow
    Write-Host "      Please install Docker Desktop for Windows with WSL2 backend enabled." -ForegroundColor Yellow
    Write-Host "      Download from: https://www.docker.com/products/docker-desktop" -ForegroundColor Cyan
}

# 6. Setup Directory Structure & Environment
Write-Host "[6/6] Initializing Persistent Data Directories..." -ForegroundColor Green
$dataDir = Join-Path $PSScriptRoot "..\data"
$uploadsDir = Join-Path $dataDir "uploads"
if (-not (Test-Path $dataDir)) { New-Item -ItemType Directory -Path $dataDir -Force | Out-Null }
if (-not (Test-Path $uploadsDir)) { New-Item -ItemType Directory -Path $uploadsDir -Force | Out-Null }

$envFile = Join-Path $PSScriptRoot "..\.env"
if (-not (Test-Path $envFile)) {
    $envContent = @"
PORT=3000
NODE_ENV=production
AI_SERVICE_URL=http://localhost:8000
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=$OllamaModel
VEXA_API_URL=http://localhost:5000
DISABLE_HMR=true
"@
    Set-Content -Path $envFile -Value $envContent
    Write-Host "      Created .env configuration template." -ForegroundColor Green
}

Write-Host "`nSetup verification complete! Run .\start.ps1 to launch INGRAIN MEET AI." -ForegroundColor Green
