---
title: Models
description: All available models, capabilities, context limits, and cost
sidebar_position: 4
---

# Models

The AiSync gateway routes to models across two tiers: **local GPU** (free, fast) and **cloud** (fallback, unlimited context).

---

## Model Capability Matrix

| Model | Alias | Context | Cost | Best for |
|-------|-------|---------|------|----------|
| **Qwen2.5-32B-AWQ** | `local/qwen-workhorse` | 15k tokens | $0 | Everything that fits in 15k ctx |
| **Claude Sonnet 4.6** | `anthropic/claude-sonnet-4-6:max` | 200k tokens | $0 (Max sub) | Complex reasoning, long docs |
| **Claude Opus 4** | `anthropic/claude-opus-4:max` | 200k tokens | $0 (Max sub) | Most capable tasks |
| **Claude Haiku 4** | `anthropic/claude-haiku-4:max` | 200k tokens | $0 (Max sub) | Fast, cheap tasks |
| **Claude Sonnet 4.5** | `anthropic/claude-sonnet-4-5:primary` | 200k tokens | API billed | High-volume production |
| **Claude Opus 4.5** | `anthropic/claude-opus-4-5:primary` | 200k tokens | API billed | Best quality, billed |
| **Claude Haiku 4.5** | `anthropic/claude-haiku-4-5:primary` | 200k tokens | API billed | Fast, billed |

---

## Local Models

### Qwen/Qwen2.5-32B-Instruct-AWQ
`local/qwen-workhorse`

The primary local model. Runs on the RTX 3090 GPU. All requests are **$0**.

- **Context window:** 15,000 tokens (hard limit set by vllm config)
- **Max output:** 2,500 tokens
- **Hardware:** NVIDIA RTX 3090 (24GB VRAM)
- **Inference server:** vllm at `http://192.168.1.200:8010`
- **Quantization:** AWQ (4-bit) — ~18GB VRAM loaded

:::warning Context limit
If your prompt + expected output exceeds ~12,000 tokens, the gateway will automatically fall back to a cloud model via LiteLLM's context window fallback.
:::

**Optimizations applied automatically for local inference:**
- `/no_think` prefix injected for `heartbeat_ping`, `short_answer`, `rewrite`, `tool_call` queries — disables chain-of-thought to reduce latency
- `stream: false` always (router never streams)

---

## Cloud Models (Anthropic)

All cloud models route through LiteLLM → either the **Claude Max subscription proxy** (port 3456, $0 per token) or the **Anthropic API** (billed).

### Claude Sonnet 4.6 (Max)
`anthropic/claude-sonnet-4-6:max` | alias: `claude-sonnet-4-6`

Best balance of speed and capability. Primary cloud fallback for most tasks.

### Claude Opus 4 (Max)
`anthropic/claude-opus-4:max` | alias: `claude-opus-4-6`

Most capable. Used for complex reasoning, long-form generation, planning.

### Claude Haiku 4 (Max)
`anthropic/claude-haiku-4:max`

Fastest cloud model. Agent heartbeats on large system prompts use this to avoid overwhelming the local GPU.

---

## Model Pools

The router groups models into pools. You don't specify a pool directly — the router selects based on `X-Route-Intent` and pool health.

| Pool | Models | Concurrency |
|------|--------|------------|
| `local_interactive` | Qwen2.5-32B | 4 concurrent |
| `local_heavy` | Qwen2.5-32B | 1 concurrent |
| `cloud_premium` | Claude Sonnet/Opus/Haiku (Max) | Unlimited |
| `cloud_premium_api` | Claude Sonnet/Opus/Haiku (API) | Unlimited |

---

## Automatic Fallback

The router falls back automatically when:
1. Local GPU is `down` or `degraded` (health probe failed)
2. Request context exceeds 15k tokens (LiteLLM context fallback)
3. Local queue exceeds high-watermark during peak hours (7–9 PM ET)

You can see which model actually handled your request in `response.router.pool` and `response.router.attempts`.

---

## Embeddings

Embeddings are **not** routed through the AI gateway — they go directly to the embedding provider.

| Agent type | Provider | Model |
|------------|----------|-------|
| Internal agents | OpenAI API | `text-embedding-3-small` |
| Customer agents | Ollama (local) | `nomic-embed-text` |

See [Embedding Providers](/internal/embedding-providers) for details.
