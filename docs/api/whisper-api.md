---
title: Whisper STT API
description: Speech-to-text API — GPU-accelerated with automatic cloud fallback
sidebar_position: 3
---

# Whisper Speech-to-Text API

AiSync runs a multi-tier speech-to-text (STT) pipeline with automatic failover from GPU → CPU → OpenAI cloud.

**Base URL:** `http://192.168.1.200:8786`

---

## Architecture

| Tier | Backend | Speed | When Used |
|------|---------|-------|-----------|
| 1 | GPU Whisper on AiSync (RTX 3090, large-v3) | ~500ms | Primary |
| 2 | CPU Whisper on Nate-PC (int8) | 2–5s | When GPU unavailable |
| 3 | OpenAI Whisper API (cloud) | 2–10s | Last resort |

The proxy health-checks all backends every 30 seconds and routes transparently to the healthiest available tier.

---

## Endpoints

### `POST /v1/audio/transcriptions`

OpenAI-compatible transcription endpoint.

**Content-Type:** `multipart/form-data`

| Field | Required | Description |
|-------|----------|-------------|
| `file` | ✅ | Audio file (WAV, MP3, M4A, FLAC, WebM, etc.) |
| `model` | — | Ignored (uses backend's model automatically) |
| `language` | — | ISO 639-1 language code (e.g., `en`) — optional hint |
| `response_format` | — | `json` or `text` (default: `json`) |

**Response:**
```json
{
  "text": "Hello, this is a test transcription."
}
```

**Example:**
```bash
curl -X POST http://192.168.1.200:8786/v1/audio/transcriptions \
  -F "file=@recording.wav" \
  -F "model=whisper-1"
```

---

### `POST /transcribe`

Simpler multipart endpoint (file only).

```bash
curl -X POST http://192.168.1.200:8786/transcribe \
  -F "file=@recording.wav"
```

---

## Direct GPU Access

If you need to bypass the proxy and hit GPU whisper directly:

**Port:** `8787`
**Model:** `Systran/faster-whisper-large-v3`

```bash
curl -X POST http://192.168.1.200:8787/v1/audio/transcriptions \
  -F "file=@audio.wav" \
  -F "model=Systran/faster-whisper-large-v3"
```

---

## Python Example

```python
import httpx

def transcribe(audio_path: str) -> str:
    with open(audio_path, "rb") as f:
        response = httpx.post(
            "http://192.168.1.200:8786/v1/audio/transcriptions",
            files={"file": (audio_path, f, "audio/wav")},
            data={"model": "whisper-1"},
            timeout=30,
        )
    return response.json()["text"]

text = transcribe("recording.wav")
print(text)
```

---

## Supported Audio Formats

- **WAV** (recommended — no transcoding overhead)
- **MP3**
- **M4A / AAC**
- **FLAC**
- **OGG**
- **WebM**

---

## Notes

- The proxy is stateless — each request is independent
- If all tiers fail, the proxy returns HTTP 503
- No authentication required (internal service)
- The Tier 2 CPU backend (Nate-PC) requires Tailscale connectivity (`100.93.92.38`)
