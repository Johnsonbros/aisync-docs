---
title: OpenClaw Agent Gateway
description: How to communicate with OpenClaw agents — WebSocket protocol, tools, and integration
sidebar_position: 4
---

# OpenClaw Agent Gateway

Each AiSync agent exposes an OpenClaw WebSocket gateway. This is **not** a REST API — it uses a persistent WebSocket connection for real-time bidirectional communication.

---

## Gateway Ports

| Agent | Port | Public? |
|-------|------|---------|
| ZEKE | 18789 | Via Cloudflare tunnel (JBP customers) |
| Forge | 18832 | Internal only |
| Odin | 18831 | Internal only |
| Heimdall | 18830 | Internal only |
| Scribe | 18840 | Internal only |
| Wolf | 18800 | Internal only |
| Keith | varies | Customer deployments |
| Jon | varies | Customer deployments |

---

## Connection

Connect via WebSocket to `ws://192.168.1.200:<port>`.

The gateway supports:
- **OpenClaw mobile/desktop apps** (iOS, Android, macOS)
- **Telegram** (configured per-agent with a bot token)
- **`openclaw agent` CLI** (from inside or outside the container)
- **OpenClaw client SDK**

**Important:** Standard HTTP POST requests to the gateway port will not work. The gateway is WebSocket-only for agent interaction.

---

## Communicating with an Agent (CLI)

From inside the container:
```bash
docker exec -d <container> sh -c "openclaw agent \
  --agent main \
  --timeout 300 \
  --message 'Your message here' \
  > /tmp/output.log 2>&1"

# Read output
docker exec <container> cat /tmp/output.log
```

From the host (if `openclaw` is installed):
```bash
openclaw client --host 192.168.1.200 --port 18789 \
  --message "Hello ZEKE"
```

---

## Telegram Integration

Each agent can have a Telegram bot configured. Messages sent to the bot are forwarded to the agent, and responses are sent back via Telegram.

Config in `openclaw.json`:
```json
{
  "plugins": {
    "telegram": {
      "enabled": true,
      "botToken": "123456:ABC-xyz",
      "allowedUsers": ["nate_johnson"]
    }
  }
}
```

---

## Agent Memory API

OpenClaw agents have a semantic memory system backed by QMD (quantized memory documents).

**Memory directory:** `<workspace>/memory/`

Files in this directory are indexed for semantic search. The agent automatically searches memory before responding.

Key memory files:
- `MEMORY.md` — Index file (root-level, injected into system prompt)
- `SOUL.md` — Agent identity and personality
- `CONTEXT_NOW.md` — Current operational context
- `PENDING_TASK.md` — Task queue for async execution

---

## Workspace File Injection

Files in the workspace root (`<workspace>/*.md`) are injected into the agent's system prompt at startup. Only root-level `.md` files — not subdirectories.

This is how you give an agent persistent context that survives restarts:

```bash
# Add a file to an agent's workspace
cat > /mnt/nvme/appdata/zeke/.openclaw/workspace/MY_CONTEXT.md << 'EOF'
# My Context
Important information for ZEKE...
EOF

# Restart to pick up new file
docker restart zeke
```

---

## Voice Integration

Agents support real-time voice through the Whisper STT proxy:

1. Audio recorded on device
2. Sent to `whisper-proxy` (`http://192.168.1.200:8786/v1/audio/transcriptions`)
3. Transcribed text sent to agent gateway
4. Agent responds with text
5. Text-to-speech rendered on device (via F5-TTS or device TTS)

F5-TTS container runs on the server for high-quality voice synthesis.

---

## OpenClaw Configuration Reference

For the complete `openclaw.json` schema and all available options, see the [Agent System](/docs/internal/agent-system) page.

Quick reference for model configuration:

```json
{
  "agents": {
    "defaults": {
      "model": {
        "primary": "ai-gateway/claude-sonnet-4-6",
        "heartbeat": "ai-gateway/local/qwen-workhorse",
        "fallbacks": [
          "ai-gateway/local/qwen-workhorse",
          "ai-gateway/anthropic/claude-opus-4-6"
        ]
      }
    }
  }
}
```

All model references must use the `ai-gateway/` prefix to route through the AI gateway — never use raw provider names like `ollama/...` or `anthropic/...` directly in production agent configs.
