---
id: jbp-answering
title: JBP Answering Service
description: 24/7 AI phone answering and SMS service for Johnson Bros. Plumbing
sidebar_position: 8
---

# JBP Answering Service

24/7 AI phone answering and SMS service for Johnson Bros. Plumbing & Drain Cleaning. Answers calls with Nate's cloned voice, collects job details, and creates bookings in HCP.

## Call Flow

```
Customer calls +18577546617
  → Twilio STT webhook → /voice/incoming (greeting)
  → Customer speaks → /voice/respond (LLM turn)
  → ... (multiple turns until all slots filled) ...
  → Booking attempt → HCP API
  → SMS confirmation to customer
  → Call logged to SQLite
```

Emergency keywords trigger an immediate warm transfer to Nate's cell.

## Stack

| Component | Value |
|-----------|-------|
| Container | `tjb-answering` |
| Internal port | 8900 |
| Host port | 8901 |
| Public URL | `https://aisync.tail5b81a2.ts.net:8900` (Tailscale Funnel) |
| LLM primary | Claude Sonnet (Anthropic API) |
| LLM fallback | Ollama `qwen3:30b-a3b` |
| TTS | ElevenLabs — Nate's voice clone `7ZxKpU6EbWxrhZgWoRDv` |
| TTS fallback | Twilio Polly.Matthew |
| STT | Twilio built-in speech recognition |
| Database | SQLite at `/app/logs/calls.db` |
| Transcripts | JSON files at `/app/logs/transcripts/<CallSid>.json` |
| Code | Volume-mounted at `/app/` (not baked — edits take effect on restart) |

## Conversation State Machine

Each call gets an in-memory session keyed by Twilio `CallSid`. The LLM fills 6 slots through natural conversation:

| Slot | Description |
|------|-------------|
| `name` | Customer name |
| `phone` | Caller phone (pre-filled from `From` header) |
| `address` | Service address |
| `issue` | Issue description |
| `urgency` | `normal` \| `emergency` |
| `preferred_date` | Requested service date |

**Emergency detection** happens before the LLM — keywords like `flood`, `burst pipe`, `gas leak`, `sewage backup`, `fire` trigger immediate escalation to Nate regardless of conversation state.

**Actions returned by LLM:**
- `continue` — gather more speech, loop back to `/voice/respond`
- `hangup` — call complete, save transcript, log outcome
- `escalate` — warm transfer to `NATE_PHONE`, send SMS if no answer

## API Endpoints

All voice/SMS endpoints are Twilio webhooks — they receive `application/x-www-form-urlencoded` POST bodies from Twilio and return TwiML XML.

### `GET /health`

Health check.

**Response:**
```json
{ "status": "ok", "service": "jbp-answering", "uptime": 12345.6 }
```

---

### `POST /voice/incoming`

Twilio calls this when a new call arrives. Creates session, generates greeting TTS, returns TwiML `<Gather>` waiting for speech.

**Twilio fields used:** `CallSid`, `From`, `To`

**Returns:** TwiML with `<Gather input="speech" action="/voice/respond">`

---

### `POST /voice/respond`

Handles each speech turn. Runs LLM, generates TTS response, returns next TwiML action.

**Twilio fields used:** `CallSid`, `SpeechResult`, `Confidence`

**Returns:** TwiML with one of:
- `<Gather>` (continue conversation)
- `<Dial>` to Nate's number (escalate)
- `<Hangup>` (call complete)

---

### `POST /voice/escalation-status`

Twilio calls this after a warm transfer attempt. If Nate didn't answer (`DialCallStatus != 'completed'`), continues the conversation and sends Nate an urgent SMS.

**Twilio fields used:** `CallSid`, `DialCallStatus`

---

### `POST /voice/status`

Call status callback. Updates outcome and duration in SQLite, saves transcript JSON.

**Twilio fields used:** `CallSid`, `CallStatus`, `CallDuration`

**Returns:** `200 OK`

---

### `POST /sms/incoming`

Handles SMS conversations. Routes to `sms-handler.js` which maintains its own session state.

**Twilio fields used:** `From`, `Body`

**Returns:** TwiML `<Response><Message>…</Message></Response>`

---

### `GET /dashboard`

Returns call statistics from SQLite.

**Response:**
```json
{
  "total": 42,
  "today": 3,
  "booked": 28,
  "escalated": 4,
  "recent": [
    {
      "call_sid": "CA1234...",
      "caller_id": "+16175551234",
      "timestamp": "2026-03-24T14:23:00.000Z",
      "intent": "booking",
      "outcome": "booked"
    }
  ]
}
```

---

### `GET /audio/:filename`

Serves generated TTS audio files (WAV/MP3). Twilio fetches these during calls.

## Database Schema

Table: `calls` (SQLite at `/app/logs/calls.db`)

| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER PK | Auto-increment |
| `call_sid` | TEXT UNIQUE | Twilio CallSid |
| `caller_id` | TEXT | Caller phone number |
| `timestamp` | TEXT | Call start (ISO 8601) |
| `duration_seconds` | INTEGER | Call duration |
| `intent` | TEXT | Classified intent |
| `outcome` | TEXT | `in_progress` \| `booked` \| `escalated` \| `abandoned` |
| `customer_name` | TEXT | Collected via LLM |
| `customer_phone` | TEXT | Caller's phone |
| `customer_address` | TEXT | Service address |
| `issue_description` | TEXT | Problem description |
| `urgency` | TEXT | `normal` \| `emergency` |
| `hcp_job_id` | TEXT | HCP job ID if booked |
| `hcp_customer_id` | TEXT | HCP customer ID |
| `transcript_path` | TEXT | Path to transcript JSON |
| `booking_success` | BOOLEAN | HCP booking succeeded |
| `sms_sent` | BOOLEAN | Confirmation SMS sent |
| `slots_filled` | INTEGER | Count of filled slots |

## Twilio Configuration

| Setting | Value |
|---------|-------|
| Phone number | +1 (857) 754-6617 |
| Voice webhook | `https://aisync.tail5b81a2.ts.net:8900/voice/incoming` |
| SMS webhook | `https://aisync.tail5b81a2.ts.net:8900/sms/incoming` |
| Status callback | `https://aisync.tail5b81a2.ts.net:8900/voice/status` |

## Known Issues

- **HCP job creation blocked** — API key lacks `write:jobs` permission. Falls back to SMS notification to Nate (`NATE_PHONE`). Fix: get HCP to grant job creation permissions to the API key.
- **Ollama fallback unreliable** — Ollama may not have qwen3:30b-a3b loaded. If both LLMs fail, call escalates to Nate.
- **Sessions are in-memory** — Container restart loses all active call sessions. Calls mid-flight during a deploy will fail and Twilio will retry the webhook.

## Deployment

```bash
# On Unraid server
ssh root@192.168.1.200
cd /opt/jbp-answering
docker compose down && docker compose build && docker compose up -d

# Or via deploy.sh
docker exec tjb-answering bash /app/deploy.sh
```

:::note
Unlike most AiSync containers, `tjb-answering` has its source code **volume-mounted**, not baked into the image. Editing files on the host takes effect on container restart (no rebuild needed).
:::

## Viewing Transcripts

```bash
# Latest call transcripts
ssh root@192.168.1.200 "ls -lt /opt/jbp-answering/logs/transcripts/ | head -10"

# Read a specific transcript
ssh root@192.168.1.200 "cat /opt/jbp-answering/logs/transcripts/<CallSid>.json"

# Dashboard stats
curl http://192.168.1.200:8901/dashboard
```
