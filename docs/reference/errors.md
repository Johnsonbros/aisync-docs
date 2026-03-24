---
title: Error Reference
description: Common errors, what they mean, and how to fix them
sidebar_position: 1
---

# Error Reference

## HTTP Status Codes

| Status | Meaning | Common cause |
|--------|---------|--------------|
| `200` | Success | — |
| `401` | Unauthorized | Missing or malformed `Authorization` header |
| `403` | Forbidden | Invalid API key |
| `502` | Bad Gateway | All model pools failed |
| `500` | Internal Server Error | Router or database error |

---

## Common Errors & Fixes

### `401 — Missing bearer token`
```json
{ "detail": "Missing bearer token" }
```
**Fix:** Add `Authorization: Bearer <your-key>` header.

---

### `403 — Invalid bearer token`
```json
{ "detail": "Invalid bearer token" }
```
**Fix:** Check the key matches `ROUTER_API_KEY` in `/mnt/nvme/appdata/ai-gateway/.env`.

---

### `502 — All models failed`
```json
{ "detail": "All models failed: ..." }
```
**Causes:**
- vllm GPU is down or OOM (check `docker logs vllm-qwen`)
- Claude Max proxy (port 3456) is not running
- Anthropic API key expired

**Fix:**
```bash
# Check vllm health
curl http://192.168.1.200:8010/health

# Check pool health
curl -H "Authorization: Bearer <admin-key>" \
  http://192.168.1.200:4000/health/pools

# Restart vllm if needed
ssh root@192.168.1.200
cd /mnt/nvme/appdata/vllm
docker compose up -d --force-recreate
```

---

### `FailoverError: Model context window too small (8000 tokens). Minimum is 16000.`
**Cause:** OpenClaw agent config has `contextTokens` set below 16000.

**Fix:** Remove `contextTokens` from `openclaw.json` (let it default) or set it ≥ 16000.
```bash
# Find and remove contextTokens from agent config
ssh root@192.168.1.200
cat /mnt/nvme/appdata/<agent>/.openclaw/openclaw.json | grep contextTokens
# Edit to remove or increase the value, then restart the container
```

---

### `502 status code (no body)` — Timeout
**Cause:** vllm is accepting connections but not responding (GPU stuck, OOM, or overloaded).

**Fix:** The health probe should catch this and mark `local_interactive` as `degraded`, triggering cloud fallback. If fallback is also failing:
```bash
# Check if vllm is actually processing
curl -X POST http://192.168.1.200:8010/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"Qwen/Qwen2.5-32B-Instruct-AWQ","messages":[{"role":"user","content":"hi"}],"max_tokens":3}'

# Restart vllm if it's stuck
ssh root@192.168.1.200 "cd /mnt/nvme/appdata/vllm && docker compose up -d --force-recreate"
```

---

### `ENOENT: qmd binary not found`
**Cause:** Agent container was built without `@tobilu/qmd` — old image.

**Fix:**
```bash
ssh root@192.168.1.200
cd /mnt/nvme/appdata/aisync-agent-template
docker build -t aisync-agent:latest .
# Then force-recreate the affected agent
cd /mnt/nvme/appdata/<agent>
docker compose up -d --force-recreate
```

---

### `docker: name already in use`
**Cause:** Container exists from a different compose project.

**Fix:**
```bash
docker stop <container-name> && docker rm <container-name>
docker compose up -d
```

---

### OpenClaw agent stuck at 0 memory search results
**Cause:** Agent was built with `memory.backend: builtin` instead of `qmd`, or QMD index is empty.

**Fix:** Check `openclaw.json` for:
```json
{
  "memory": {
    "backend": "qmd",
    "qmd": {
      "embeddingProvider": "openai",
      "embeddingModel": "text-embedding-3-small"
    }
  }
}
```
If `backend` is `builtin`, update it and restart the container.

---

## Checking System Health

```bash
# Overall gateway health
curl http://192.168.1.200:4000/health

# All pool health states (needs admin key)
curl -H "Authorization: Bearer <admin-key>" \
  http://192.168.1.200:4000/health/pools

# vllm GPU inference test
curl -X POST http://192.168.1.200:8010/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"Qwen/Qwen2.5-32B-Instruct-AWQ","messages":[{"role":"user","content":"hi"}],"max_tokens":3}'

# All running containers
ssh root@192.168.1.200 "docker ps --format 'table {{.Names}}\t{{.Status}}'"

# Recent router logs
ssh root@192.168.1.200 "docker logs ai-router-controller --tail 50"
```
