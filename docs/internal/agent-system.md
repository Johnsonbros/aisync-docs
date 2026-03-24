---
title: Agent System
description: All OpenClaw agents — configuration, deployment, and operations guide
sidebar_position: 3
---

# Agent System

All AiSync AI agents run on the [OpenClaw](https://github.com/openclaw/openclaw) framework — a Node.js 22 gateway with tools, memory, Telegram, voice, and plugin support.

---

## Base Image

All agents use `aisync-agent:latest` (same SHA as `keith-agent:latest`).

**Source:** `/mnt/nvme/appdata/aisync-agent-template/Dockerfile`
```dockerfile
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    git bash curl ca-certificates jq \
    && rm -rf /var/lib/apt/lists/*
RUN npm install -g openclaw @tobilu/qmd
WORKDIR /root/.openclaw
CMD ["openclaw", "gateway", "run"]
```

**Critical:** `@tobilu/qmd` (semantic memory backend) must be in the image. Without it, memory falls back to `builtin` (keyword-only search, no semantic understanding).

To rebuild the base image:
```bash
cd /mnt/nvme/appdata/aisync-agent-template
docker build -t aisync-agent:latest .
docker tag aisync-agent:latest keith-agent:latest  # backwards compat alias
```

---

## Agent Directory

| Agent | Container | Port | Role | Workspace |
|-------|-----------|------|------|-----------|
| **ZEKE** | `zeke` | 18789 | JBP operations AI — phones, scheduling, customer service | `/mnt/nvme/appdata/zeke/.openclaw/` |
| **Forge** | `forge-agent` | 18832 | Code & build assistant | `/mnt/nvme/appdata/forge-agent/.openclaw/` |
| **Odin** | `odin-agent` | 18831 | General ops agent | `/mnt/nvme/appdata/odin-agent/.openclaw/` |
| **Heimdall** | `heimdall` | 18830 | Monitoring & routing agent | `/mnt/nvme/appdata/heimdall/.openclaw/` |
| **Scribe** | `scribe-agent` | 18840 | Doc agent — owns aisync-docs site | `/mnt/nvme/appdata/scribe-agent/.openclaw/` |
| **Wolf** | `wolf-agent` | 18800 | Trading AI companion to wolf-trader | `/mnt/nvme/appdata/wolf-agent/.openclaw/` |
| **Keith** | `keith-agent` | varies | Customer agent demo | `/mnt/nvme/appdata/keith-agent/.openclaw/` |
| **Jon** | `jon-agent` | varies | Customer agent demo | `/mnt/nvme/appdata/jon-agent/.openclaw/` |

---

## OpenClaw Config Reference

Every agent has an `openclaw.json` in its `.openclaw/` directory. Key sections:

### Required Config Structure

```json
{
  "name": "AgentName",
  "version": "2026.x.x",
  "gateway": {
    "port": 18789,
    "trustedProxies": ["127.0.0.1", "172.17.0.1"]
  },
  "agents": {
    "defaults": {
      "model": {
        "primary": "ai-gateway/claude-sonnet-4-6",
        "fallbacks": [
          "ai-gateway/local/qwen-workhorse",
          "ai-gateway/anthropic/claude-opus-4-6"
        ]
      },
      "contextPruning": true,
      "memorySearch": {
        "enabled": true,
        "provider": "qmd",
        "topK": 5
      }
    }
  },
  "memory": {
    "backend": "qmd",
    "qmd": {
      "embeddingProvider": "openai",
      "embeddingModel": "text-embedding-3-small",
      "chunkSize": 512,
      "chunkOverlap": 64,
      "indexPath": ".qmd-index"
    }
  }
}
```

### Critical Config Rules

1. **Memory backend must be `qmd`** — not `builtin`. Builtin has no semantic search.
2. **Full `memory.qmd` block required** — just setting `backend: "qmd"` without the config block fails silently.
3. **`memorySearch` belongs inside `agents.defaults`** — not at the top level of config.
4. **All model references use `ai-gateway/` prefix** — never direct `ollama/` or raw model names for LLM inference.
5. **Heartbeat model:** Use `ai-gateway/local/qwen-workhorse` or `ai-gateway/anthropic/claude-haiku-4-5-20251001` — Qwen overflows on large system prompts (15k token limit), Claude Haiku is safer for agents with big SOUL.md files.
6. **Never set `contextTokens` below 16000** — agents will refuse to start with an error.

### Embedding Providers (LOCKED)

| Agent Type | Provider | Model |
|------------|----------|-------|
| Internal (ZEKE, forge, odin, wolf, scribe, heimdall) | `openai` | `text-embedding-3-small` |
| Customer agents (keith, jon, all new) | `ollama` | `nomic-embed-text` |

**Do not change without restore script:** `ssh root@192.168.1.200 "bash /root/.openclaw/scripts/restore-embeddings.sh"`

---

## Deploying a New Agent

Use the template script — never start from scratch or copy from `keith-agent:latest`.

```bash
ssh root@192.168.1.200
bash /mnt/nvme/appdata/aisync-agent-template/deploy-new-agent.sh \
  <name> <bot-token> <tenant-key> <port>
```

**Example:**
```bash
bash /mnt/nvme/appdata/aisync-agent-template/deploy-new-agent.sh \
  myagent 123456:ABC-xyz abc123 18850
```

This creates:
- `/mnt/nvme/appdata/myagent/.openclaw/openclaw.json` (from template)
- `/mnt/nvme/appdata/myagent/docker-compose.yml`
- Starts the container automatically

---

## Restarting Agents

```bash
# Restart (keeps existing image — good for config changes)
docker restart <container-name>

# Force-recreate (picks up new image after a rebuild)
cd /mnt/nvme/appdata/<agent-dir>
docker compose up -d --force-recreate
```

---

## Workspace File Injection

OpenClaw injects workspace `.md` files into the agent's system prompt at boot. Rules:

- Only **root-level** `.md` files are injected — subdirectory files are excluded
- `bootstrapMaxChars` in `openclaw.json` caps per-file injection size (default was 8K — increased to 16K for ZEKE after MEMORY.md truncation)
- `SOUL.md` = agent identity and personality
- `MEMORY.md` = persistent cross-conversation memory index (points to memory files)

---

## ZEKE Startup

ZEKE is the production agent for Johnson Bros Plumbing. It runs in a Docker container but also has a startup script on the Unraid host for the bare-metal process (for SSH-based management):

**Startup script:** `/boot/config/scripts/zeke-gateway.sh` (while-true restart loop)
**Logs:** `/var/log/zeke-gateway.log`

**Kill the right process** — `killall openclaw` kills ALL openclaw processes including containers (forge, odin, heimdall). Always kill by PID:
```bash
pgrep -a openclaw
kill <specific-pid>
```

---

## Scribe — Doc Agent

Scribe is a special agent that autonomously maintains the AiSync documentation site.

**Owns:** `/mnt/nvme/appdata/aisync-docs/site/docs/`

**Rebuild docs after Scribe edits:**
```bash
ssh root@192.168.1.200 "cd /mnt/nvme/appdata/portainer/compose/21 && docker compose up -d --force-recreate aisync-docs"
```

**Scribe heartbeat schedule:**
- Every 30 minutes: checks for pending tasks in `PENDING_TASK.md`
- 2 AM nightly: full doc audit and site scrape

**To send Scribe a task directly:**
```bash
# Write task file (Scribe picks it up on next heartbeat)
ssh root@192.168.1.200 "cat > /mnt/nvme/appdata/scribe-agent/.openclaw/workspace/memory/PENDING_TASK.md << 'EOF'
## Pending Task
[task instructions here]
EOF"

# Force immediate execution
docker exec -d scribe-agent sh -c "openclaw agent --agent main --timeout 900 \
  --message 'Read PENDING_TASK.md and execute all steps.' \
  > /tmp/scribe-task.log 2>&1"
```

---

## Agent Gateway Protocol

OpenClaw agents expose a **WebSocket** gateway — not HTTP REST. Standard HTTP POSTs to the agent port will fail.

**Correct way to communicate with agents:**
- Via the OpenClaw app (iOS/Android/macOS)
- Via Telegram bot (configured per-agent)
- Via `openclaw agent` CLI tool inside the container
- Via the OpenClaw client SDK

**Direct message (from inside agent container):**
```bash
docker exec -d <agent> sh -c "openclaw agent --agent main \
  --message 'Your message here' \
  > /tmp/agent-output.log 2>&1"
```

---

## Shared PostgreSQL

All agents share an OpenClaw PostgreSQL instance for conversation history and session state.

**Container:** `openclaw-postgres-1`
**Port:** `5433` (host) → `5432` (container)
**Image:** PostgreSQL 16
