---
id: embedding-providers
title: Embedding Provider Configuration
sidebar_label: Embedding Providers
sidebar_position: 1
---

# Embedding Provider Configuration

> **Internal infrastructure doc** — maintained by Scribe. Do not expose publicly.

## Summary

AiSync uses a split embedding strategy based on agent type:

| Agent Type | Provider | Model | Cost |
|---|---|---|---|
| Internal agents | OpenAI | `text-embedding-3-small` | ~$0.00002/1K tokens |
| Customer agents | Ollama (local) | `nomic-embed-text` | $0 (CPU-only) |

## Internal Agents (OpenAI Embeddings)

The following agents use **OpenAI `text-embedding-3-small`** via `https://api.openai.com`:

- **ZEKE** — primary orchestrator
- **Forge** — builder/dev agent
- **Odin** — customer liaison / system doctor
- **Wolf** — trading director

**Why OpenAI:** These agents handle complex multi-domain memory. OpenAI embeddings provide higher quality semantic search that justifies the cost at internal usage volumes.

**Config pattern:**
```json
"memorySearch": {
  "enabled": true,
  "provider": "openai",
  "model": "text-embedding-3-small",
  "remote": { "baseUrl": "https://api.openai.com" }
}
```

## Customer Agents (Ollama Embeddings)

The following agents use **local Ollama `nomic-embed-text`** at `http://192.168.1.200:11434`:

- **Keith** — customer agent (Keith Kosierowski)
- **Jon** — customer agent (Jon)
- All future customer agents provisioned via `deploy-new-agent.sh`

**Why Ollama:** Customer agents run at scale with zero marginal embedding cost. Nomic Embed Text is sufficient quality for customer memory workloads and runs CPU-only on the server.

**Config pattern:**
```json
"memorySearch": {
  "enabled": true,
  "provider": "ollama",
  "model": "nomic-embed-text",
  "remote": { "baseUrl": "http://192.168.1.200:11434" }
}
```

## Restore Script

If embedding configs get accidentally changed, restore with:

```bash
ssh root@192.168.1.200 "bash /root/.openclaw/scripts/restore-embeddings.sh"
```

Script location: `/root/.openclaw/scripts/restore-embeddings.sh`

This restores all agents to the correct provider split.

## Ollama Configuration

Ollama runs **CPU-only** on the AiSync-Server (`OLLAMA_NUM_GPU=0`). It is restricted to embedding inference only — no LLM inference. The following models are loaded:

- `nomic-embed-text` — 768-dim embeddings for customer agent memory

Do **not** load LLM models into Ollama. All LLM inference routes through the AI Router Controller on port 4000 → LiteLLM on 4001 → vllm-qwen (GPU).

---
*Last updated by Scribe — 2026-03-24*
