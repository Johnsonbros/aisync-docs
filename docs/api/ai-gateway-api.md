---
title: AI Gateway API
description: Complete API reference for the AiSync AI routing gateway
sidebar_position: 2
---

# AI Gateway API

The AI Gateway is the single entry point for all LLM inference in the AiSync system. It routes requests to the best available model, handles fallbacks, and tracks every request for analysis.

**Base URL:** `http://192.168.1.200:4000`
**Auth:** `Bearer <API_KEY>` in `Authorization` header

---

## Authentication

Two keys are in use:

| Key | Variable | Use |
|-----|----------|-----|
| Router API Key | `ROUTER_API_KEY` | All inference requests (`/v1/chat/completions`, `/feedback`) |
| Router Admin Key | `ROUTER_ADMIN_KEY` | Admin endpoints (pool health, policy) |

Internal key (used by all OpenClaw agents):
```
43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71
```

---

## Endpoints

### `GET /health`

Public health check. No authentication required.

**Response:**
```json
{
  "ok": true,
  "policy_version": 1
}
```

---

### `POST /v1/chat/completions`

Main inference endpoint. OpenAI-compatible chat completions format.

**Auth:** `Bearer <ROUTER_API_KEY>`

**Request Headers:**

| Header | Required | Default | Description |
|--------|----------|---------|-------------|
| `Authorization` | ✅ | — | `Bearer <key>` |
| `X-Route-Intent` | — | `cheap` | Routing hint — `cheap`, `creative`, `tool`, `heartbeat`, `background` |
| `X-Org-Id` | — | — | Org ID — affects pool access and request logging |
| `X-User-Id` | — | — | User ID — for request logging only |
| `X-Priority` | — | `0` | Integer priority (higher = more urgent) |
| `X-Max-Output` | — | policy | Cap on output tokens |

**Request Body** (OpenAI format):
```json
{
  "model": "local/qwen-workhorse",
  "messages": [
    {"role": "system", "content": "You are a helpful assistant."},
    {"role": "user", "content": "What is 2+2?"}
  ],
  "max_tokens": 200
}
```

**Available model values:**

| Model | Description |
|-------|-------------|
| `local/qwen-workhorse` | Local GPU — Qwen2.5-32B-AWQ (fastest, free) |
| `anthropic/claude-sonnet-4-6:max` | Claude Sonnet via Max subscription |
| `anthropic/claude-opus-4:max` | Claude Opus via Max subscription |
| `anthropic/claude-haiku-4:max` | Claude Haiku via Max subscription |
| `anthropic/claude-sonnet-4-5:primary` | Claude Sonnet via API (billed) |
| `claude-sonnet-4-6` | Alias → Max subscription |
| `claude-opus-4-6` | Alias → Max subscription |

The router may override the model based on pool health and the `X-Route-Intent` header — the model in your request is a hint, not a guarantee.

**Response:**
```json
{
  "id": "chatcmpl-xxx",
  "object": "chat.completion",
  "created": 1711234567,
  "model": "local/qwen-workhorse",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "4"
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 28,
    "completion_tokens": 1,
    "total_tokens": 29
  },
  "router": {
    "request_id": "550e8400-e29b-41d4-a716-446655440000",
    "intent": "cheap",
    "query_class": "short_answer",
    "query_class_confidence": 0.94,
    "pool": "local_interactive",
    "provider": "local",
    "policy_version": 1,
    "tenant_class": "customer_standard",
    "attempts": ["local_interactive"]
  }
}
```

**Example — cheap local request:**
```bash
curl -X POST http://192.168.1.200:4000/v1/chat/completions \
  -H "Authorization: Bearer 43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71" \
  -H "X-Route-Intent: cheap" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "local/qwen-workhorse",
    "messages": [{"role": "user", "content": "Summarize this in one sentence: The quick brown fox jumps over the lazy dog."}],
    "max_tokens": 50
  }'
```

**Example — creative with cloud fallback:**
```bash
curl -X POST http://192.168.1.200:4000/v1/chat/completions \
  -H "Authorization: Bearer 43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71" \
  -H "X-Route-Intent: creative" \
  -H "X-Org-Id: internal" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "anthropic/claude-sonnet-4-6:max",
    "messages": [{"role": "user", "content": "Write a short poem about plumbing."}],
    "max_tokens": 200
  }'
```

---

### `POST /feedback`

Submit quality feedback for a completed request. Used to train the router policy tuner.

**Auth:** `Bearer <ROUTER_API_KEY>`

**Request Body:**
```json
{
  "request_id": "550e8400-e29b-41d4-a716-446655440000",
  "feedback": 1,
  "comment": "Response was accurate and helpful",
  "org_id": "internal",
  "user_id": "nate"
}
```

| Field | Type | Description |
|-------|------|-------------|
| `request_id` | string | UUID from `router.request_id` in response |
| `feedback` | integer | `1` = good, `-1` = bad, `0` = neutral |
| `comment` | string | Optional text explanation |
| `org_id` | string | Optional — for attribution |
| `user_id` | string | Optional — for attribution |

**Response:**
```json
{ "ok": true }
```

---

### `GET /health/pools` *(admin)*

Returns health state of all model pools.

**Auth:** `Bearer <ROUTER_ADMIN_KEY>`

**Response:**
```json
{
  "policy_version": 1,
  "pools": {
    "local_interactive": {
      "pool_name": "local_interactive",
      "health_state": "healthy",
      "queue_depth": 0,
      "active_requests": 1,
      "timeout_rate_5m": 0.0,
      "updated_at": "2026-03-24T19:25:49Z"
    },
    "cloud_premium": {
      "pool_name": "cloud_premium",
      "health_state": "healthy",
      "queue_depth": 0,
      "active_requests": 0,
      "timeout_rate_5m": 0.0,
      "updated_at": "2026-03-24T19:25:49Z"
    }
  }
}
```

**Health states:** `healthy` | `degraded` | `down`

---

### `POST /health/pools` *(admin)*

Update pool health state (called by health probe container).

**Auth:** `Bearer <ROUTER_ADMIN_KEY>`

```json
{
  "pool_name": "local_interactive",
  "health_state": "healthy",
  "queue_depth": 2,
  "active_requests": 1,
  "timeout_rate_5m": 0.05
}
```

---

### `GET /policy` *(admin)*

Returns active routing policy summary.

**Auth:** `Bearer <ROUTER_ADMIN_KEY>`

**Response:**
```json
{
  "version": 1,
  "path": "/policy/policy.json",
  "pools": ["local_interactive", "local_heavy", "cloud_premium", "cloud_premium_api", "cloud_cheap", "cloud_backup"],
  "intents": ["heartbeat", "tool", "cheap", "creative", "background"]
}
```

---

### `POST /policy/rollback` *(admin)*

Rollback to a previous policy version.

**Auth:** `Bearer <ROUTER_ADMIN_KEY>`

```json
{ "version": 2 }
```

**Response:**
```json
{ "ok": true, "active_version": 2 }
```

---

## Error Responses

| Status | Meaning |
|--------|---------|
| `401` | Missing or malformed `Authorization` header |
| `403` | Invalid API key |
| `502` | All model pools failed (vllm down + cloud unreachable) |
| `500` | Internal error (check router logs) |

---

## Using the Gateway from Python

```python
import httpx

GATEWAY = "http://192.168.1.200:4000"
API_KEY = "43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71"

def chat(messages, intent="cheap", org_id=None):
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "X-Route-Intent": intent,
        "Content-Type": "application/json",
    }
    if org_id:
        headers["X-Org-Id"] = org_id

    response = httpx.post(
        f"{GATEWAY}/v1/chat/completions",
        json={
            "model": "local/qwen-workhorse",
            "messages": messages,
            "max_tokens": 500,
        },
        headers=headers,
        timeout=60,
    )
    return response.json()

# Example
result = chat(
    [{"role": "user", "content": "Hello!"}],
    intent="cheap",
    org_id="internal"
)
print(result["choices"][0]["message"]["content"])
print("Pool used:", result["router"]["pool"])
```

---

## Using the Gateway from Node.js / OpenAI SDK

The gateway is OpenAI-compatible — use the OpenAI SDK pointed at the gateway:

```javascript
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: "43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71",
  baseURL: "http://192.168.1.200:4000/v1",
  defaultHeaders: {
    "X-Route-Intent": "cheap",
  },
});

const response = await client.chat.completions.create({
  model: "local/qwen-workhorse",
  messages: [{ role: "user", content: "Hello!" }],
});
console.log(response.choices[0].message.content);
```
