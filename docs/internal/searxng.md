---
id: searxng
title: SearXNG Search Engine
description: Private self-hosted meta-search engine for agent web search (port 8888)
sidebar_position: 12
---

# SearXNG Search Engine

SearXNG is the private meta-search engine that agents use for web search. It aggregates results from Brave, DuckDuckGo, Startpage, and Wikipedia without logging queries or tracking users.

## Container

| Setting | Value |
|---------|-------|
| Container | `searxng` |
| Host port | 8888 (maps to internal 8080) |
| Config | `/mnt/nvme/appdata/searxng/settings.yml` |

## Web UI

Browse and search manually at `http://192.168.1.200:8888`

## JSON API

The JSON API endpoint is the primary interface for agents. No API key required.

### Search

```
GET /search?q=<query>&format=json&categories=general
```

**Parameters:**

| Parameter | Default | Description |
|-----------|---------|-------------|
| `q` | required | Search query |
| `format` | `html` | Use `json` for API calls |
| `categories` | `general` | `general`, `news`, `images`, `science`, `files` |
| `language` | `auto` | Language code (e.g. `en-US`) |
| `time_range` | — | `day`, `week`, `month`, `year` |
| `engines` | all | Comma-separated engine list |

**Example:**

```bash
curl "http://192.168.1.200:8888/search?q=plumbing+tips&format=json&categories=general"
```

**Response shape:**

```json
{
  "query": "plumbing tips",
  "number_of_results": 10,
  "results": [
    {
      "url": "https://...",
      "title": "...",
      "content": "...",
      "engine": "brave",
      "engines": ["brave", "duckduckgo"],
      "score": 9.0,
      "category": "general",
      "publishedDate": "2026-01-15T00:00:00"
    }
  ]
}
```

## Configuration

`/mnt/nvme/appdata/searxng/settings.yml`:

```yaml
use_default_settings: true
search:
  formats:
    - html
    - json         # enables JSON API
server:
  secret_key: clawdot-searxng-2026
  limiter: false   # no rate limiting (internal only)
  image_proxy: false
```

**Active search engines:** Brave, DuckDuckGo, Startpage, Wikipedia (default set from `use_default_settings: true`)

## Using from Agents

ZEKE and other agents with web search tools call SearXNG via the internal Docker network. The typical agent tool config points to `http://searxng:8080/search` (using the container name) or `http://172.17.0.1:8888/search` (bridge IP).

```bash
# Test from another container
curl "http://172.17.0.1:8888/search?q=test&format=json" | head -c 200
```

## Restart

```bash
ssh root@192.168.1.200 "cd /mnt/nvme/appdata/stacks/infrastructure && docker compose restart searxng"
```
