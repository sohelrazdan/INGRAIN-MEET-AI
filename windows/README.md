# INGRAIN MEET AI — Windows 11 Server Deployment Guide

## 1. System Overview
**INGRAIN MEET AI** is an internal, self-hosted AI meeting assistant and multilingual Minutes of Meeting (MOM) generator built exclusively for **Ingrain Architects**.
- **Speech-to-Text**: `faster-whisper` (multilingual: English, Hindi, Marathi, Hinglish, Marathi-English)
- **MOM Generation**: Ollama running `qwen3:4b-instruct` / `qwen2.5:7b-instruct`
- **Meeting Bot Orchestration**: Open-source Vexa meeting-bot engine (Google Meet, Teams, Zoom)
- **Persistence**: SQLite with WAL mode (`data/ingrain_meet.db`)
- **No Paid APIs**: 100% offline and self-hosted with zero per-minute or per-token fees.

---

## 2. Server Prerequisites (Windows 11 Pro)
- **OS**: Windows 11 Pro 64-bit
- **CPU**: Intel Core i5 (minimum 4 cores allocated)
- **RAM**: 16 GB Physical RAM (queue throttled to max 2 concurrent audio transcriptions)
- **GPU**: NVIDIA GPU (CUDA compute 7.0+) recommended, or CPU fallback
- **Docker Desktop**: Version 4.25+ with **WSL2** backend enabled
- **Port Allocation**:
  - `3000`: Web App & Express Backend
  - `8000`: Python FastAPI AI Microservice (Whisper)
  - `11434`: Ollama Local API
  - `5000`: Vexa Meeting Bot Runner

---

## 3. Quick Start (PowerShell)

### Step 1: Open PowerShell as Administrator
Navigate to the application directory:
```powershell
cd C:\Ingrain\ingrain-meet-ai\windows
```

### Step 2: Run Setup Verification
```powershell
.\setup.ps1
```
This checks ports, GPU/CUDA, Docker status, and prepares `.env` and directory volumes.

### Step 3: Launch INGRAIN MEET AI
```powershell
.\start.ps1 -Build
```
This boots all 4 containers in the background, pulls `qwen3:4b-instruct` into Ollama, and initializes the SQLite database.

### Step 4: Access Application
- Web Dashboard: `http://localhost:3000` (or your internal LAN IP e.g. `http://192.168.1.100:3000`)
- Health Check: `http://localhost:3000/api/health`

---

## 4. Platform Meeting Bot Details

### Google Meet (Priority #1)
- **Support**: Native out-of-the-box headless Chromium runner.
- **Workflow**:
  1. Employee pastes `meet.google.com/xxx-yyyy-zzz`.
  2. Bot requests entry as `"INGRAIN MEET AI Bot"`.
  3. Host clicks "Admit" in the Google Meet call.
  4. Bot captures permitted audio and displays status `In Call (Listening)`.
  5. Employee clicks "Stop Bot & Generate MOM" (or call ends).
  6. Whisper transcribes and Ollama delivers the MOM.

### Microsoft Teams
- **Support**: Connects via Vexa Teams runner.
- **Lobby Admittance**: Host must admit the bot from the Teams waiting room.

### Zoom
- **Support**: Supported via Zoom Meeting Web Client runner.
- **Passcode**: If the host configured a password, enter it in the optional passcode field in the dashboard.

---

## 5. Maintenance & Diagnostic Commands

- **Check System Health**:
  ```powershell
  .\verify.ps1
  ```
- **Stop Server Gracefully**:
  ```powershell
  .\stop.ps1
  ```
- **View Live Logs**:
  ```powershell
  docker compose logs -f ingrain-web
  docker compose logs -f ingrain-ai
  docker compose logs -f ingrain-ollama
  ```
