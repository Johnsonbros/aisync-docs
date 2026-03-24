---
title: SkillForge
description: SkillForge — AiSync Skill Registry. How to publish, manage, and sync skills across agents.
sidebar_position: 7
---

# SkillForge

SkillForge is the AiSync skill registry — a curated, vetted hub for agent capabilities. Skills are published here once and automatically available for deployment across any OpenClaw agent.

**Container:** `skillforge`
**Port:** `8484`
**URL:** `http://192.168.1.200:8484`
**Data directory:** `/mnt/nvme/appdata/skillforge/`
**Admin token:** `skillforge-zeke-d8dc1d0e15584ae93799ef91`

---

## Architecture

```
SkillForge Registry (port 8484)
├── /api/v1/skills        — Published skill catalog
├── /api/v1/submissions   — Community skill submissions
├── /.well-known/clawhub.json — Discovery endpoint
└── /health               — Status (77 skills, uptime, pending)

/mnt/nvme/appdata/skillforge/
├── server.js             — Express.js registry server
├── skills/               — Canonical skill source of truth
│   ├── proactive-intel/
│   ├── skillforge-admin/
│   ├── backup-automation/
│   ├── deploy-pipeline/
│   └── ... (77 total)
├── data/                 — Runtime data (symlinked into container)
├── submissions/          — Pending skill submissions
└── config/               — Registry configuration
```

---

## Skill Structure

Every skill is a directory with a `SKILL.md` file (required) and optional `scripts/` directory:

```
my-skill/
├── SKILL.md          # Skill definition — description, usage, examples
└── scripts/
    └── my-script.sh  # Executable scripts (must be chmod +x)
```

**`SKILL.md`** tells the agent:
- What the skill does
- When to invoke it
- How to call the scripts
- Expected inputs/outputs

---

## REST API

Base URL: `http://192.168.1.200:8484`
Admin auth: `Authorization: Bearer skillforge-zeke-d8dc1d0e15584ae93799ef91`

### Public Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Registry health — status, skill count, uptime |
| `GET` | `/.well-known/clawhub.json` | Discovery manifest |
| `GET` | `/api/v1/skills` | List all published skills |
| `GET` | `/api/v1/skills/{name}` | Get a specific skill |

### Admin Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/submissions` | List submissions (`?status=pending\|approved\|rejected\|all`) |
| `POST` | `/api/v1/submissions/{id}/approve` | Approve a submission |
| `POST` | `/api/v1/submissions/{id}/reject` | Reject a submission |
| `DELETE` | `/api/v1/skills/{name}` | Remove a skill |

```bash
# List all skills
curl http://192.168.1.200:8484/api/v1/skills

# Get skill details
curl http://192.168.1.200:8484/api/v1/skills/proactive-intel

# Approve a submission
curl -X POST http://192.168.1.200:8484/api/v1/submissions/abc123/approve \
  -H "Authorization: Bearer skillforge-zeke-d8dc1d0e15584ae93799ef91" \
  -d '{"notes": "Approved — meets quality standards"}'
```

---

## skillforge-admin Tool

Forge has a built-in management tool for SkillForge operations.

**Location on server:** `/mnt/nvme/appdata/skillforge/skills/skillforge-admin/scripts/skillforge-admin.sh`

**Available in:** `forge-agent` container at `/data/skillforge/skills/skillforge-admin/scripts/skillforge-admin.sh`

```bash
# Run from forge-agent container
docker exec forge-agent bash /data/skillforge/skills/skillforge-admin/scripts/skillforge-admin.sh <command>
```

| Command | Description |
|---------|-------------|
| `health` | Check SkillForge status and container |
| `stats` | Registry statistics — skill count, submissions breakdown, disk usage |
| `review` | List pending community submissions |
| `approve <id> [note]` | Approve a submission |
| `reject <id> <why>` | Reject a submission with reason |
| `audit` | Audit all skills for missing SKILL.md, non-executable scripts |
| `sync` | Push updated skills from registry to all agent skill dirs |
| `test <name>` | Test a skill's scripts (checks executability, runs without crash) |
| `discover` | Find skill gaps — demand signal, doc-only skills, unused skills |
| `publish <name> <dir>` | Direct publish from a local directory to registry |
| `delete <name>` | Remove skill (checks core profile dependencies first) |

---

## Publishing a New Skill

```bash
# 1. Create skill directory with SKILL.md
mkdir -p /tmp/my-new-skill/scripts
cat > /tmp/my-new-skill/SKILL.md << 'EOF'
# My New Skill
[skill description and usage]
EOF

# 2. Add any scripts (must be executable)
cat > /tmp/my-new-skill/scripts/run.sh << 'EOF'
#!/bin/bash
echo "skill output"
EOF
chmod +x /tmp/my-new-skill/scripts/run.sh

# 3. Publish to SkillForge
docker exec forge-agent bash /data/skillforge/skills/skillforge-admin/scripts/skillforge-admin.sh \
  publish my-new-skill /path/to/my-new-skill

# 4. Sync to agents
docker exec forge-agent bash /data/skillforge/skills/skillforge-admin/scripts/skillforge-admin.sh sync
```

---

## Agent Skill Sync

Skills installed in an agent's `.openclaw/skills/` directory are loaded automatically. The `sync` command compares modification times and pushes newer registry versions to all agents:

- `/root/.openclaw/skills/` (ZEKE bare-metal)
- `/mnt/nvme/appdata/keith-agent/.openclaw/skills/`
- `/mnt/nvme/appdata/jon-agent/.openclaw/skills/`
- `/mnt/nvme/appdata/odin-agent/.openclaw/skills/`
- `/mnt/nvme/appdata/forge-agent/.openclaw/skills/`
- `/mnt/nvme/appdata/camera-agent/.openclaw/skills/`
- `/mnt/nvme/appdata/sales-agent/.openclaw/skills/`

Agents must be restarted after skill sync to pick up new skill definitions.

---

## Forge Agent Integration

`forge-agent` has read-only access to the full SkillForge registry via volume mount:
```
/mnt/nvme/appdata/skillforge → /data/skillforge (read-only)
```

Forge's `AGENT.md` describes SkillForge as its primary creation target — when Forge builds a new tool or automation, it publishes it to SkillForge for other agents to use.
