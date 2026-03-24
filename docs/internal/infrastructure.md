---
title: Infrastructure & DevOps
description: Cloudflare tunnel, Gitea, n8n, Grafana, Whisper, and other infrastructure services
sidebar_position: 6
---

# Infrastructure & DevOps

---

## Cloudflare Tunnel

All public traffic routes through a Cloudflare tunnel (token-based, no local config file). No reverse proxy (Caddy is configured but NOT running).

**Tunnel routing:** Docker bridge IP `172.17.0.1:<port>` — containers are reachable by the host's bridge address, not `localhost`.

**Credentials:** `/mnt/nvme/appdata/zeke/.openclaw/workspace/.env`
```
CF_API_TOKEN=...
CF_ZONE_ID=...
CF_TUNNEL_ID=...
CF_ACCOUNT_ID=...
```

### Public Subdomains

| Subdomain | Internal Target | Service |
|-----------|----------------|---------|
| `aisyncservices.com` | `172.17.0.1:8093` | AiSync main website |
| `docs.aisyncservices.com` | `172.17.0.1:3001` | Docusaurus docs |
| `thejohnsonbros.com` | `172.17.0.1:8091` | Johnson Bros Plumbing website |

### Adding a New Subdomain

Requires two steps:
1. **Add tunnel ingress rule** — update tunnel configuration via Cloudflare API
2. **Create DNS CNAME** — point `subdomain.domain.com` → `<tunnel-id>.cfargotunnel.com`

```bash
# Source credentials
source /mnt/nvme/appdata/zeke/.openclaw/workspace/.env

# 1. Get current tunnel config
curl -s "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT_ID/cfd_tunnel/$CF_TUNNEL_ID/configurations" \
  -H "Authorization: Bearer $CF_API_TOKEN"

# 2. PUT updated config with new ingress rule added
# 3. Create CNAME DNS record
curl -X POST "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/dns_records" \
  -H "Authorization: Bearer $CF_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"type":"CNAME","name":"newsubdomain","content":"<tunnel-id>.cfargotunnel.com","proxied":true}'
```

---

## Gitea — Self-Hosted Git

**Container:** `gitea`
**Ports:** `3003` (web), `2222` (SSH)
**URL:** `http://192.168.1.200:3003`
**Image:** `gitea/gitea:latest`

Private Git hosting for all AiSync repos. Mirrors of GitHub repos are also kept here for offline/faster access.

---

## n8n — Workflow Automation

**Container:** `n8n`
**Port:** `5678`
**URL:** `http://192.168.1.200:5678`
**Version:** 2.11.3
**Data:** `/mnt/nvme/appdata/n8n/`

n8n is used for workflow automation — connecting services, triggering agents, processing webhooks. Workflows are stored in SQLite (`database.sqlite`).

---

## Grafana — Metrics & Dashboards

**Container:** `grafana`
**Port:** `3000`
**URL:** `http://192.168.1.200:3000`

Metrics visualization. Used to monitor AI gateway request rates, latency, agent health.

---

## SearXNG — Self-Hosted Search

**Container:** `searxng`
**Port:** `8888`
**URL:** `http://192.168.1.200:8888`

Privacy-respecting metasearch engine. Agents can use this as a web search backend instead of calling Google/Bing directly.

---

## SkillForge

**Container:** `skillforge`
**Port:** `8484`
**URL:** `http://192.168.1.200:8484`

AiSync skill and tool framework service.

---

## Whisper — Speech-to-Text Stack

Three-tier STT setup with automatic failover:

### Tier 1: GPU Whisper (Primary)
**Container:** `whisper`
**Port:** `8787`
**Image:** `fedirz/faster-whisper-server:latest-cuda`
**Model:** `Systran/faster-whisper-large-v3`
**Hardware:** RTX 3090
**Speed:** ~500ms (real-time or faster)

### Tier 2: CPU Whisper (Fallback)
**Host:** Nate-PC (Tailscale: `100.93.92.38`)
**Port:** `8787`
**Model:** `faster-whisper` (int8 CPU)
**Speed:** 2–5 seconds

### Tier 3: OpenAI API (Cloud Fallback)
**Model:** `whisper-1`
**Speed:** 2–10 seconds (depends on OpenAI load)

### Unified Proxy

**Container:** `whisper-proxy`
**Port:** `8786`

Exposes a single `/transcribe` and `/v1/audio/transcriptions` endpoint. Automatically routes to the healthiest available tier. Health checks all backends every 30 seconds.

```bash
# Transcribe a file
curl -X POST http://192.168.1.200:8786/v1/audio/transcriptions \
  -F "file=@audio.wav" \
  -F "model=whisper-1"
```

---

## Portainer

**Container:** `portainer`
**Port:** `9443` (HTTPS)
**URL:** `https://192.168.1.200:9443` (external)
**URL:** `https://localhost:9443` (from server SSH)
**User:** `njohnson89`

Stack IDs of note:
- Stack 21: `aisync-docs`
- Stack 38: `wolf` (wolf-trader + wolf-dashboard)

---

## Qdrant — Vector Stores

Two Qdrant instances running:

| Container | Port | Use |
|-----------|------|-----|
| `qdrant` | 6333-6334 | Main AiSync vector store |
| `tjb-vectorstore` | 6416 | JBP-specific vector store |

REST API: `http://192.168.1.200:6333`
Dashboard: `http://192.168.1.200:6333/dashboard`

---

## OpenClaw PostgreSQL

**Container:** `openclaw-postgres-1`
**Port:** `5433` (host) → `5432` (container)
**Image:** PostgreSQL 16

Shared database for all OpenClaw agents — conversation history, session state, memory metadata.

---

## Docker Operations Cheatsheet

```bash
# Always use compose plugin (no hyphen)
docker compose up -d
docker compose down

# Restart with new image
docker compose up -d --force-recreate

# Container name conflict
docker stop <c> && docker rm <c>
docker compose up -d

# Run Python in wolf-trader
docker exec wolf-trader python /app/script.py
# (python3 does NOT exist in this container)

# Heredoc scripts via SSH (avoid brace/backtick issues)
cat > /tmp/script.py << 'EOF'
print("hello")
EOF
docker cp /tmp/script.py wolf-trader:/app/script.py

# Kill openclaw by PID (not killall — hits containers too)
pgrep -a openclaw
kill <pid>
```

---

## SSH Keys & Access

- **Unraid server:** `ssh root@192.168.1.200` (key auth from WSL, no password)
- **Tech (Pixel 8 / ClawFone):** `ssh -p 8022 u0_a369@100.115.95.24` (Tailscale)
- **Nate-PC (Tailscale):** `100.93.92.38` (whisper tier 2)

ZEKE manages Tech via SSH over Tailscale — Tech is not a gateway node in the OpenClaw network.
