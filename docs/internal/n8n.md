---
id: n8n
title: n8n Workflow Automation
description: Low-code automation platform for integrations and scheduled workflows (port 5678)
sidebar_position: 11
---

# n8n Workflow Automation

n8n is the automation layer for AiSync — handling scheduled jobs, webhook integrations, and cross-service workflows that don't belong inside an agent's conversation loop.

## Container

| Setting | Value |
|---------|-------|
| Container | `n8n` |
| Host port | 5678 |
| Version | latest (stable) |
| Data | `/mnt/nvme/appdata/n8n/` |
| Database | SQLite at `/mnt/nvme/appdata/n8n/database.sqlite` |
| Shared volume | `/mnt/nvme/appdata/wolf-data` → `/wolf-data` (Wolf Trader data access) |

## Access

**Web UI:** `http://192.168.1.200:5678`

n8n has a public REST API enabled. The API key is generated per-user in the web UI:
`Settings → API → Create API Key`

## REST API

Base URL: `http://192.168.1.200:5678/api/v1`

All endpoints require the header:
```
X-N8N-API-KEY: <your-api-key>
```

### Key Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/workflows` | GET | List all workflows |
| `/workflows/:id` | GET | Get workflow by ID |
| `/workflows/:id/activate` | POST | Activate a workflow |
| `/workflows/:id/deactivate` | POST | Deactivate a workflow |
| `/executions` | GET | List workflow executions |
| `/executions/:id` | GET | Get execution details |
| `/credentials` | GET | List credentials (names only) |
| `/webhooks` | GET | List registered webhooks |

### List Workflows

```bash
curl http://192.168.1.200:5678/api/v1/workflows \
  -H 'X-N8N-API-KEY: <key>'
```

### Trigger a Workflow via Webhook

Workflows with a Webhook trigger node can be called directly:

```bash
curl -X POST http://192.168.1.200:5678/webhook/<workflow-path> \
  -H 'Content-Type: application/json' \
  -d '{ "data": "..." }'
```

### Get Execution Logs

```bash
curl "http://192.168.1.200:5678/api/v1/executions?limit=10&workflowId=<id>" \
  -H 'X-N8N-API-KEY: <key>'
```

## Configuration

n8n is configured via environment variables in the infrastructure compose stack:

```yaml
environment:
  - N8N_PUBLIC_API_ENABLED=true
  - N8N_API_DISABLED=false
```

The encryption key for stored credentials is at `/mnt/nvme/appdata/n8n/config`:
```json
{ "encryptionKey": "Fvf/bdXk6fCCgKE7QhHrHeu+CKXGso0x" }
```

:::warning
Back up `/mnt/nvme/appdata/n8n/` before any migration. The encryption key is required to decrypt stored credentials — without it, all integrations (Twilio, Anthropic, HCP, etc.) must be re-entered.
:::

## Compose Stack

n8n runs in the infrastructure stack:

```bash
# Restart
ssh root@192.168.1.200 "cd /mnt/nvme/appdata/stacks/infrastructure && docker compose restart n8n"

# View logs
ssh root@192.168.1.200 "docker logs n8n --tail 50"
```

Stack file: `/mnt/nvme/appdata/stacks/infrastructure/docker-compose.yml`

## Wolf Data Integration

The `/wolf-data` volume mount gives n8n workflows read access to Wolf Trader's data directory. This enables workflows that process trading reports, trigger alerts on position changes, or export data to external systems without going through Wolf's REST API.
