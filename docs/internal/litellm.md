---
id: litellm
title: LiteLLM Gateway
description: Model routing and OpenAI-compatible proxy layer (port 4001)
sidebar_position: 9
---

# LiteLLM Gateway

LiteLLM is the model proxy layer sitting between the AI Router Controller (port 4000) and the actual model backends. It presents a single OpenAI-compatible API that agents never call directly — the router controller calls it.

```
Agent → port 4000 (router-controller) → port 4001 (LiteLLM) → vLLM (8010) or Claude API or Max proxy (3456)
```

## Container

| Setting | Value |
|---------|-------|
| Container | `ai-litellm-gateway` |
| Internal/Host port | 4001 |
| Config file | `/mnt/nvme/appdata/ai-gateway/litellm.config.yaml` |
| Master key | `dummy-internal-only` (internal only, never exposed externally) |

The master key is internal-only — LiteLLM is not exposed outside the server. All external auth is handled by the router controller at port 4000.

## Model Names

These are the `model` strings to use in API calls to the router controller (port 4000). LiteLLM translates them to the actual backend.

### Local Models (vLLM, port 8010)

| Model Name | Backend | Context Limit | Notes |
|------------|---------|---------------|-------|
| `local/qwen-workhorse` | `vllm:8010` — Qwen2.5-32B-Instruct-AWQ | 15K tokens | Max input 9K, max output 2.5K |

### Cloud Models (Anthropic API key)

| Model Name | Actual Model |
|------------|--------------|
| `anthropic/claude-haiku-4-5:primary` | `claude-haiku-4-5-20251001` |
| `anthropic/claude-sonnet-4-5:primary` | `claude-sonnet-4-5` |
| `anthropic/claude-opus-4-5:primary` | `claude-opus-4-5` |

### Claude Max Proxy (port 3456 — $0 per-token)

Routes through the Claude Code CLI OAuth subscription. No per-token cost.

| Model Name | Actual Model |
|------------|--------------|
| `anthropic/claude-sonnet-4-6:max` | `claude-sonnet-4` via Max proxy |
| `anthropic/claude-opus-4:max` | `claude-opus-4` via Max proxy |
| `anthropic/claude-haiku-4:max` | `claude-haiku-4` via Max proxy |

### Bare Aliases (customer agents — Keith, Jon, etc.)

These alias names route through the Max subscription proxy:

| Alias | Routes to |
|-------|-----------|
| `claude-sonnet-4-6` | Max proxy → `claude-sonnet-4` |
| `claude-opus-4-6` | Max proxy → `claude-opus-4` |

:::tip
Always use `ai-gateway/` prefix in agent configs (e.g. `ai-gateway/local/qwen-workhorse`) to route through the router controller. Never call LiteLLM (port 4001) directly.
:::

## Context Window Fallbacks

LiteLLM is configured to automatically fall back when the local model hits its context limit:

```
local/qwen-workhorse (15K limit)
  → claude-sonnet-4-6 (Max proxy)
  → anthropic/claude-sonnet-4-6:max (API)
```

This is configured in `litellm.config.yaml` under `context_window_fallbacks`.

## Key Settings

```yaml
litellm_settings:
  json_logs: true
  drop_params: true        # strips unknown params (prevents errors with non-Claude models)
  set_verbose: false
```

`drop_params: true` is critical — it silently drops parameters that aren't supported by a given model (e.g. `top_k` on Claude, `system` on some local models).

## OpenAI-Compatible Endpoints

LiteLLM exposes standard OpenAI-compatible endpoints at port 4001. These are called by the router controller, not agents directly.

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check (requires `Authorization: Bearer dummy-internal-only`) |
| `/v1/chat/completions` | POST | Chat completions |
| `/v1/models` | GET | List available model names |
| `/model/info` | GET | Detailed model info including context limits |

## Config File

Located at `/mnt/nvme/appdata/ai-gateway/litellm.config.yaml`. Changes require container restart:

```bash
ssh root@192.168.1.200
cd /mnt/nvme/appdata/ai-gateway
docker compose restart ai-litellm-gateway
```

Adding a new model requires adding an entry to `model_list` in the config, then restarting. No code changes needed.
