# Dockerfile for INGRAIN MEET AI Local Whisper + Ollama AI Microservice
# Optimized for CPU & CUDA GPU execution on Windows Docker Desktop with WSL2
FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    curl \
    git \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

ENV OLLAMA_HOST=http://host.docker.internal:11434
ENV OLLAMA_MODEL=qwen3:4b-instruct
ENV WHISPER_MODEL_SIZE=base
ENV DEVICE=auto

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
