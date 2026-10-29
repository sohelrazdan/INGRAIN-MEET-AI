"""
INGRAIN MEET AI - Self-Hosted AI Microservice
FastAPI service orchestrating faster-whisper (STT) and Ollama (MOM generation)
Optimized for Windows 11 Server (CPU or NVIDIA CUDA GPU) with RAM safeguards.
"""

import os
import sys
import json
import asyncio
import logging
from typing import Optional, List
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("ingrain_ai")

app = FastAPI(
    title="INGRAIN MEET AI - Audio & MOM Engine",
    description="Local Whisper STT and Ollama Meeting Note-Taking Microservice for Ingrain Architects",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Concurrency semaphore to avoid memory exhaustion on 16GB RAM server
MAX_CONCURRENT_TRANSCRIBES = int(os.getenv("MAX_CONCURRENT_TRANSCRIBES", "2"))
transcribe_semaphore = asyncio.Semaphore(MAX_CONCURRENT_TRANSCRIBES)

OLLAMA_HOST = os.getenv("OLLAMA_HOST", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen3:4b-instruct")
WHISPER_MODEL_SIZE = os.getenv("WHISPER_MODEL_SIZE", "base")
DEVICE = os.getenv("DEVICE", "auto")

whisper_model = None


def detect_hardware():
    has_cuda = False
    try:
        import torch
        has_cuda = torch.cuda.is_available()
    except Exception:
        has_cuda = False
    return has_cuda


def load_whisper():
    global whisper_model
    if whisper_model is not None:
        return whisper_model

    try:
        from faster_whisper import WhisperModel
        has_cuda = detect_hardware()
        device = "cuda" if (DEVICE == "cuda" or (DEVICE == "auto" and has_cuda)) else "cpu"
        compute_type = "float16" if device == "cuda" else "int8"

        logger.info(f"Loading faster-whisper model '{WHISPER_MODEL_SIZE}' on device '{device}' ({compute_type})...")
        whisper_model = WhisperModel(WHISPER_MODEL_SIZE, device=device, compute_type=compute_type)
        logger.info("faster-whisper model loaded successfully.")
    except Exception as e:
        logger.warning(f"Could not initialize faster-whisper: {e}. (Will use fallback when called)")
        whisper_model = None

    return whisper_model


@app.on_event("startup")
async def startup_event():
    logger.info("Initializing INGRAIN AI Microservice...")
    load_whisper()


@app.get("/health")
async def health_check():
    has_cuda = detect_hardware()
    ollama_ready = False
    models = []

    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            resp = await client.get(f"{OLLAMA_HOST}/api/tags")
            if resp.status_code == 200:
                ollama_ready = True
                data = resp.json()
                models = [m.get("name") for m in data.get("models", [])]
    except Exception:
        ollama_ready = False

    return {
        "status": "healthy",
        "service": "ingrain_ai_service",
        "whisper_ready": whisper_model is not None,
        "whisper_model_size": WHISPER_MODEL_SIZE,
        "gpu_available": has_cuda,
        "ollama_ready": ollama_ready,
        "ollama_host": OLLAMA_HOST,
        "ollama_model": OLLAMA_MODEL,
        "available_ollama_models": models,
    }


@app.post("/transcribe")
async def transcribe(
    file: UploadFile = File(...),
    language: Optional[str] = Form(None),
):
    async with transcribe_semaphore:
        temp_path = f"/tmp/{file.filename}"
        try:
            content = await file.read()
            with open(temp_path, "wb") as f:
                f.write(content)

            model = load_whisper()
            if model is None:
                raise HTTPException(status_code=503, detail="faster-whisper engine is not initialized.")

            # Multilingual faster-whisper transcription with VAD filter
            lang_param = language if (language and language not in ["auto", "multilingual"]) else None
            segments, info = model.transcribe(
                temp_path,
                language=lang_param,
                beam_size=5,
                vad_filter=True,
                vad_parameters=dict(min_silence_duration_ms=500),
            )

            seg_list = []
            full_text_parts = []
            for s in segments:
                text_clean = s.text.strip()
                if text_clean:
                    full_text_parts.append(text_clean)
                    seg_list.append({
                        "start": round(s.start, 2),
                        "end": round(s.end, 2),
                        "text": text_clean,
                    })

            full_text = " ".join(full_text_parts)
            detected_lang = info.language if info else (language or "en")

            return {
                "success": True,
                "text": full_text,
                "language": detected_lang,
                "language_probability": round(info.language_probability, 3) if info else 1.0,
                "segments": seg_list,
            }
        except Exception as e:
            logger.error(f"Transcription failure: {e}")
            raise HTTPException(status_code=500, detail=str(e))
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)


class MomRequest(BaseModel):
    transcript: str
    title: str
    language: Optional[str] = "en"
    instruction: Optional[str] = None


@app.post("/generate-mom")
async def generate_mom(req: MomRequest):
    if not req.transcript.strip():
        raise HTTPException(status_code=400, detail="Transcript is required.")

    lang_label = "English"
    if req.language == "hi":
        lang_label = "Hindi (हिंदी)"
    elif req.language == "mr":
        lang_label = "Marathi (मराठी)"

    prompt = f"""You are INGRAIN MEET AI for Ingrain Architects, Mumbai.
Generate professional, truthful Minutes of Meeting in valid JSON only.
Translate output to {lang_label}. Never invent decisions, action owners, or deadlines.
Use "Not specified" for missing fields.

TRANSCRIPT:
{req.transcript}

Return JSON with keys: meetingTitle, date, duration, detectedLanguage, outputLanguage, attendees (list of {{name, role, organization, isVerified}}), agendaTopics (list), keyDiscussionPoints (list of {{topic, points}}), decisionsTaken (list), actionItems (list of {{id, task, responsiblePerson, deadline, status}}), pendingPoints (list), nextMeeting, executiveSummary."""

    try:
        async with httpx.AsyncClient(timeout=90.0) as client:
            resp = await client.post(
                f"{OLLAMA_HOST}/api/generate",
                json={
                    "model": OLLAMA_MODEL,
                    "prompt": prompt,
                    "format": "json",
                    "stream": False,
                    "options": {
                        "temperature": 0.1,
                        "num_ctx": 8192,
                    },
                },
            )
            if resp.status_code != 200:
                raise HTTPException(status_code=resp.status_code, detail=f"Ollama error: {resp.text}")

            result = resp.json()
            raw_json = result.get("response", "{}")
            parsed_mom = json.loads(raw_json)
            return {"success": True, "mom": parsed_mom}
    except Exception as e:
        logger.error(f"MOM generation failure: {e}")
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
