---
title: AI Routing Stack
description: Complete technical documentation for the AiSync AI routing infrastructure
sidebar_position: 2
---

# AI Routing Stack

The AI routing stack intelligently routes inference requests to the best available model — local GPU first, cloud fallback when needed. It tracks pool health, classifies queries, and logs every request for analysis and self-tuning.

---

## Architecture

```
Agent / Client
    │
    │  POST /v1/chat/completions
    │  Authorization: Bearer <ROUTER_API_KEY>
    │  X-Route-Intent: cheap | creative | tool | heartbeat | background
    ▼
┌─────────────────────────────────────────┐
│  ai-router-controller  (port 4000)      │
│  Python FastAPI                          │
│  • Query classification                  │
│  • Pool selection (policy.json)          │
│  • Health check + fallback chain         │
│  • Request logging (router.db SQLite)    │
└─────────────────────────────────────────┘
    │
    │  POST /v1/chat/completions
    │  (model alias resolved)
    ▼
┌─────────────────────────────────────────┐
│  ai-litellm-gateway  (port 4001)        │
│  LiteLLM proxy                           │
│  • Model alias → provider mapping        │
│  • Context window fallbacks              │
└─────────────────────────────────────────┘
    │
    ├──────────────────────────────────────┐
    ▼                                      ▼
┌──────────────────┐         ┌────────────────────────────────┐
│ vllm-qwen        │         │  Claude Max Proxy  (port 3456) │
│ port 8010        │         │  (Claude subscription via CC)  │
│ Qwen2.5-32B-AWQ  │         └────────────────────────────────┘
│ RTX 3090         │                       │
│ max 15k ctx      │              ┌────────┴────────┐
└──────────────────┘              ▼                 ▼
                          claude-sonnet-4-6   claude-opus-4
                          claude-haiku-4      (Max subscription)
```

---

## Model Pools

Pools are defined in `/mnt/nvme/appdata/ai-gateway/policy/policy.json`.

| Pool | Provider | Model | Capabilities |
|------|----------|-------|--------------|
| `local_interactive` | Local GPU | `local/qwen-workhorse` (Qwen2.5-32B-AWQ) | cheap, heartbeat, tool, background |
| `local_heavy` | Local GPU | `local/qwen-workhorse` | creative, background, tool |
| `cloud_premium` | Anthropic (Max sub) | claude-sonnet-4-6, claude-opus-4, claude-haiku-4 | all capabilities |
| `cloud_premium_api` | Anthropic (API key) | claude-sonnet-4-5, claude-opus-4-5, claude-haiku-4-5 | all capabilities |
| `cloud_cheap` | OpenAI | gpt-4o-mini | cheap, tool, background *(disabled — no API key)* |
| `cloud_backup` | OpenAI | gpt-4o-mini | cheap, tool, backup *(disabled — no API key)* |

---

## Query Classification

Every request is automatically classified into a query class before routing. Classification uses the `X-Route-Intent` header plus prompt content analysis.

| Query Class | Default Pool | Token Budget | Latency SLO | Description |
|-------------|-------------|--------------|-------------|-------------|
| `heartbeat_ping` | local_interactive | 96 | 3s | Tiny liveness/ack requests |
| `tool_call` | local_interactive | 256 | 5s | Structured tool planning |
| `short_answer` | local_interactive | 160 | 5s | Short direct answers |
| `rewrite` | local_interactive | 320 | 7s | Editing, formatting |
| `summarization` | local_heavy | 512 | 8s | Condensing long context |
| `planning` | local_heavy | 900 | 12s | Multi-part structured reasoning |
| `coding` | local_heavy | 1200 | 15s | Code gen, debugging |
| `long_form` | local_heavy | 1800 | 18s | Long output, deep reasoning |
| `customer_support` | local_interactive | 384 | 7s | Business ops messaging |
| `background_batch` | local_heavy | 1200 | 25s | Deferred batch tasks |

---

## Routing Logic

### Intent → Pool Mapping

| Intent | Primary Pool | Fallback Chain |
|--------|-------------|----------------|
| `heartbeat` | local_interactive | cloud_backup |
| `tool` | local_interactive | local_heavy → cloud_premium → cloud_premium_api → cloud_backup |
| `cheap` | local_interactive | local_heavy → cloud_premium → cloud_premium_api → cloud_backup |
| `creative` | local_heavy | cloud_premium → cloud_premium_api → cloud_backup |
| `background` | local_heavy | cloud_premium → cloud_premium_api → cloud_backup |

### Request Headers

| Header | Default | Description |
|--------|---------|-------------|
| `Authorization` | required | `Bearer <ROUTER_API_KEY>` |
| `X-Route-Intent` | `cheap` | Routing hint — see intents above |
| `X-Org-Id` | none | Org/tenant ID — affects tenant class |
| `X-User-Id` | none | User ID — for request logging |
| `X-Priority` | `0` | Request priority (higher = more urgent) |
| `X-Max-Output` | policy default | Cap on output tokens |

### Tenant Classes

Derived from `X-Org-Id` header:

| Tenant Class | Condition |
|-------------|-----------|
| `internal_privileged` | Org ID is `internal`, `root`, or `ops` |
| `internal_standard` | Org ID starts with `internal-` |
| `customer_premium` | Org ID starts with `premium-` |
| `customer_standard` | All others |

---

## Health Probe

The `ai-router-health` container polls services every 30 seconds and updates pool health in the router's SQLite database.

**What it checks:**
- **vllm** (port 8010): Real inference probe — sends a 3-token request to verify GPU is responding
- **Ollama** (port 11434): `/v1/models` endpoint — confirms embeddings are available
- **LiteLLM** (port 4001): `/health/liveliness` endpoint

**Critical rule:** `local_interactive` and `local_heavy` pool health is driven by **vllm**, not Ollama. Ollama is CPU-only for embeddings and is always up — if we checked Ollama for local pool health, those pools would always appear healthy even when the GPU is stuck.

Health probe code: `/mnt/nvme/appdata/ai-gateway/router-health/health_probe.py`

---

## Router API Reference

Base URL: `http://192.168.1.200:4000`

### `GET /health`
Public health check. No auth required.
```json
{ "ok": true, "policy_version": 1 }
```

### `POST /v1/chat/completions`
Main inference endpoint. Accepts OpenAI-compatible chat completions payload.

**Auth:** `Bearer <ROUTER_API_KEY>`
**Key:** `43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71`

```bash
curl -X POST http://192.168.1.200:4000/v1/chat/completions \
  -H "Authorization: Bearer 43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71" \
  -H "X-Route-Intent: cheap" \
  -H "Content-Type: application/json" \
  -d '{"model": "local/qwen-workhorse", "messages": [{"role":"user","content":"Hello"}]}'
```

**Response** includes a `router` object with routing metadata:
```json
{
  "choices": [...],
  "router": {
    "request_id": "uuid",
    "intent": "cheap",
    "query_class": "short_answer",
    "query_class_confidence": 0.92,
    "pool": "local_interactive",
    "provider": "local",
    "policy_version": 1,
    "tenant_class": "customer_standard",
    "attempts": [...]
  }
}
```

### `GET /health/pools` *(admin)*
Returns health state of all pools.
**Auth:** `Bearer <ROUTER_ADMIN_KEY>`

### `POST /health/pools` *(admin)*
Update pool health state (used by health probe).
**Auth:** `Bearer <ROUTER_ADMIN_KEY>`
```json
{
  "pool_name": "local_interactive",
  "health_state": "healthy",
  "queue_depth": 0,
  "active_requests": 0,
  "timeout_rate_5m": 0.0
}
```

### `GET /policy` *(admin)*
Returns active routing policy summary.

### `POST /policy/rollback` *(admin)*
Rollback to a previous policy version.
```json
{ "version": 3 }
```

### `POST /feedback`
Submit quality feedback for a completed request.
**Auth:** `Bearer <ROUTER_API_KEY>`
```json
{
  "request_id": "uuid-from-router-response",
  "feedback": 1,
  "comment": "Great response"
}
```

---

## LiteLLM Model Aliases

LiteLLM listens on port 4001 and maps model names to providers.

| Alias | Provider | Notes |
|-------|----------|-------|
| `local/qwen-workhorse` | vllm @ 8010 | Max 15k ctx, 2.5k output |
| `anthropic/claude-sonnet-4-6:max` | Max proxy @ 3456 | $0 per token (subscription) |
| `anthropic/claude-opus-4:max` | Max proxy @ 3456 | $0 per token |
| `anthropic/claude-haiku-4:max` | Max proxy @ 3456 | $0 per token |
| `claude-sonnet-4-6` | Max proxy @ 3456 | Bare alias for legacy agents |
| `claude-opus-4-6` | Max proxy @ 3456 | Bare alias for legacy agents |
| `anthropic/claude-sonnet-4-5:primary` | Anthropic API | Billed per token |
| `anthropic/claude-opus-4-5:primary` | Anthropic API | Billed per token |
| `anthropic/claude-haiku-4-5:primary` | Anthropic API | Billed per token |

---

## Policy Self-Tuning

The stack includes two optional containers for policy optimization:

**`ai-router-tuner`** (`restart: "no"`) — Analyzes the last 7 days of request data and proposes parameter adjustments (token budgets, SLOs). Run manually.

**`ai-router-evolver`** (`restart: "no"`) — Benchmarks candidate policies and auto-applies if improvement exceeds threshold. `allow_auto_apply: true` but set conservatively.

Policy files: `/mnt/nvme/appdata/ai-gateway/policy/`
Request database: `/mnt/nvme/appdata/ai-gateway/data/router.db` (SQLite)

---

## Patching the Router Controller

The router controller code is baked into its Docker image. To patch:

```bash
# 1. Edit the source
nano /mnt/nvme/appdata/ai-gateway/router-controller/app.py

# 2. Rebuild + redeploy
cd /mnt/nvme/appdata/ai-gateway
docker compose build router-controller
docker compose up -d --force-recreate router-controller
```

Same process for `router-health`, `router-tuner`, `router-evolver`.
