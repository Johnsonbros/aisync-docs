---
title: Server Overview
description: Complete map of all services, containers, and ports on AiSync-Server (192.168.1.200)
sidebar_position: 1
---

# Server Overview

**AiSync-Server** — Unraid 6.x, RTX 3090 GPU, NVMe primary storage
**Local IP:** `192.168.1.200` | **SSH:** `ssh root@192.168.1.200` (key auth)
**Portainer:** `https://192.168.1.200:9443` (user: `njohnson89`)

---

## Storage Layout

| Path | Type | Use |
|------|------|-----|
| `/mnt/nvme/appdata/` | NVMe (fast) | All active appdata — agent workspaces, AI gateway, GPU services |
| `/mnt/user/appdata/` | Array (parity) | Stacks, compose files, less-frequently-written data |
| `/root` | RAM disk | **Wiped on reboot** — never store persistent data here |

**Stack compose files:** `/mnt/user/appdata/stacks/<name>/docker-compose.yml`
**Portainer-managed stacks:** `/mnt/nvme/appdata/portainer/compose/<id>/docker-compose.yml`

---

## All Running Containers

### AI Inference & Routing

| Container | Port | Image | Description |
|-----------|------|-------|-------------|
| `vllm-qwen` | 8010 | `vllm/vllm-openai` | GPU inference — Qwen2.5-32B-Instruct-AWQ (RTX 3090), max 15k ctx |
| `ollama` | 11434 | `ollama/ollama` | CPU-only embeddings — `nomic-embed-text` for customer agents, `text-embedding-3-small` via OpenAI |
| `ai-router-controller` | 4000 | `ai-gateway-router-controller` | Smart routing layer — classifies queries, selects pool, logs requests |
| `ai-litellm-gateway` | 4001 | `ghcr.io/berriai/litellm` | Model abstraction — maps aliases to providers |
| `ai-router-health` | — | `ai-gateway-router-health` | Health probe — polls vllm + LiteLLM, updates pool health every 30s |
| `whisper` | 8787 | `fedirz/faster-whisper-server:latest-cuda` | GPU speech-to-text — faster-whisper large-v3 |
| `whisper-proxy` | 8786 | `whisper-proxy` | Multi-tier STT proxy — GPU→CPU→OpenAI API fallback |

### OpenClaw Agents

| Container | Port | Role | Embedding |
|-----------|------|------|-----------|
| `zeke` | 18789 | ZEKE — JBP operations AI (production) | OpenAI `text-embedding-3-small` |
| `forge-agent` | 18832 | Forge — code/build assistant | OpenAI `text-embedding-3-small` |
| `odin-agent` | 18831 | Odin — general ops agent | OpenAI `text-embedding-3-small` |
| `heimdall` | 18830 | Heimdall — monitoring/routing agent | OpenAI `text-embedding-3-small` |
| `scribe-agent` | 18840 | Scribe — doc agent, owns aisync-docs | OpenAI `text-embedding-3-small` |
| `wolf-agent` | 18800 | Wolf — trading AI, companion to wolf-trader | OpenAI `text-embedding-3-small` |
| `keith-agent` | varies | Keith — customer agent demo | Ollama `nomic-embed-text` |
| `jon-agent` | varies | Jon — customer agent demo | Ollama `nomic-embed-text` |

All agents use `aisync-agent:latest` image (same SHA as `keith-agent:latest`).
Base image: `/mnt/nvme/appdata/aisync-agent-template/Dockerfile`
Includes: `openclaw` + `@tobilu/qmd` (semantic memory backend)

### Trading System

| Container | Port | Description |
|-----------|------|-------------|
| `wolf-trader` | 8000 | FastAPI trading engine — Turtle + MR + Hybrid strategies, DRY_RUN mode |
| `wolf-dashboard` | 8094 | Nginx — static wolf trading dashboard UI |

### Johnson Bros Plumbing & Drain (JBP)

| Container | Port | Description |
|-----------|------|-------------|
| `tjb-frontend` | 8098 | JBP website frontend |
| `tjb-crm` | 8097 | JBP CRM app (Cory's patched version) |
| `tjb-answering` | 8901 | JBP phone answering system |
| `tjb-website` | 8091 | JBP main website (nginx static) |
| `tjb-plumbing-exam` | 8495 | Plumbing exam training tool |
| `tjb-db` | — (internal) | PostgreSQL 15 — JBP data |
| `tjb-vectorstore` | 6416 | Qdrant — JBP vector search |
| `tjb-redis` | — (internal) | Redis 7 — JBP caching |

### AiSync Websites & Apps

| Container | Port | Description |
|-----------|------|-------------|
| `aisync-website` | 8093 | Main marketing site (aisyncservices.com) |
| `aisync-chat` | 8095 | Chat widget/interface |
| `aisync-docs` | 3001 | Docusaurus docs site (docs.aisyncservices.com) |

### Dev Tools & Infrastructure

| Container | Port | Description |
|-----------|------|-------------|
| `gitea` | 3003 (HTTP), 2222 (SSH) | Self-hosted Git — private repos |
| `n8n` | 5678 | Workflow automation — n8n 2.11.3 |
| `grafana` | 3000 | Metrics dashboards |
| `portainer` | 9443 | Container management UI |
| `searxng` | 8888 | Self-hosted search engine |
| `skillforge` | 8484 | AiSync skill/tool framework |
| `cloudflared-tunnel` | — | Cloudflare tunnel (no local port) |
| `openclaw-postgres` | 5433 | PostgreSQL 16 — shared OpenClaw DB |
| `qdrant` | 6333-6334 | Main Qdrant vector store |

### Misc / Other

| Container | Port | Description |
|-----------|------|-------------|
| `jbp-pipe-rescue` | 8085 | Pipe rescue landing page |
| `advisors-website` | 8092 | Advisors website |
| `build-012-clearbound-app` | 8102 | Clearbound app build |

---

## Key Networking Rules

- **Docker plugin** on Unraid — use `docker compose` (no hyphen), NOT `docker-compose`
- **`docker restart`** keeps the old image — to pick up a rebuilt image always use:
  `docker compose up -d --force-recreate`
- **Cloudflare tunnel** routes by Docker bridge IP `172.17.0.1:<port>` — no Caddy/reverse proxy needed
- **All agent-to-agent communication** goes through the AI gateway on port 4000
- **Embedding providers are LOCKED** — do not change without running restore script:
  - Internal agents (ZEKE, forge, odin, wolf, scribe, heimdall): OpenAI `text-embedding-3-small`
  - Customer agents (keith, jon, all new): Ollama `nomic-embed-text`
  - Restore: `ssh root@192.168.1.200 "bash /root/.openclaw/scripts/restore-embeddings.sh"`

---

## Public Domains (Cloudflare Tunnel)

| Domain | Internal Port | Service |
|--------|---------------|---------|
| `aisyncservices.com` | 8093 | Main AiSync website |
| `docs.aisyncservices.com` | 3001 | Docusaurus docs |
| `thejohnsonbros.com` | 8091 | JBP website |
| *(others — see Cloudflare tunnel config)* | | |

---

## GPU & Hardware

- **GPU:** NVIDIA RTX 3090 (24GB VRAM) — used by vllm-qwen + whisper
- **vllm model:** Qwen/Qwen2.5-32B-Instruct-AWQ — loaded at boot, max 15,000 context tokens
- **Ollama:** CPU only — never load LLM models into Ollama (embeddings only)
