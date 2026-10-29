<#
.SYNOPSIS
    INGRAIN MEET AI - Diagnostic Verification Script
    Tests all local subsystems: Express App, SQLite DB, Whisper STT, and Ollama.
#>

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   INGRAIN MEET AI - Diagnostic Verification Check       " -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Test Node Express App & SQLite
Write-Host "`n[1/4] Testing Node.js App & SQLite (http://localhost:3000)..." -ForegroundColor White
try {
    $health = Invoke-RestMethod -Uri "http://localhost:3000/api/health" -TimeoutSec 5
    Write-Host "      Status: OK" -ForegroundColor Green
    Write-Host "      Service: $($health.service)" -ForegroundColor Gray
    Write-Host "      Database: $($health.database)" -ForegroundColor Gray
} catch {
    Write-Host "      FAIL: Node.js server unreachable on port 3000." -ForegroundColor Red
}

# 2. Test SQLite Meeting Query
Write-Host "`n[2/4] Testing SQLite Meeting Query..." -ForegroundColor White
try {
    $meetings = Invoke-RestMethod -Uri "http://localhost:3000/api/meetings" -TimeoutSec 5
    Write-Host "      Status: OK (Found $($meetings.meetings.Count) meetings stored)" -ForegroundColor Green
} catch {
    Write-Host "      FAIL: Could not query /api/meetings." -ForegroundColor Red
}

# 3. Test Local Ollama
Write-Host "`n[3/4] Testing Local Ollama API (http://localhost:11434)..." -ForegroundColor White
try {
    $tags = Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -TimeoutSec 5
    $models = ($tags.models | ForEach-Object { $_.name }) -join ", "
    Write-Host "      Status: OK (Models: $models)" -ForegroundColor Green
} catch {
    Write-Host "      NOTICE: Ollama not currently listening on port 11434. (Ensure Ollama is running or container is up)" -ForegroundColor Yellow
}

# 4. Test Python AI Microservice (Whisper)
Write-Host "`n[4/4] Testing Python AI Service (http://localhost:8000)..." -ForegroundColor White
try {
    $ai = Invoke-RestMethod -Uri "http://localhost:8000/health" -TimeoutSec 5
    Write-Host "      Status: OK (Whisper Ready: $($ai.whisper_ready), GPU: $($ai.gpu_available))" -ForegroundColor Green
} catch {
    Write-Host "      NOTICE: Python AI service not listening on port 8000. (Express uses internal local fallback)" -ForegroundColor Yellow
}

Write-Host "`nDiagnostic check finished." -ForegroundColor Cyan
