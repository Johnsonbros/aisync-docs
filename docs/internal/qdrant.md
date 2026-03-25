---
id: qdrant
title: Qdrant Vector Database
description: Vector search engine for agent memory and document embeddings (port 6333)
sidebar_position: 10
---

# Qdrant Vector Database

Qdrant is the vector store powering semantic memory and document search for all OpenClaw agents. Every agent with QMD memory backend stores and retrieves embeddings here.

## Container

| Setting | Value |
|---------|-------|
| Container | `qdrant` |
| Host ports | 6333 (REST + Web UI), 6334 (gRPC) |
| Version | 1.17.0 |
| Data | `/mnt/nvme/appdata/qdrant/` (persisted) |
| Mode | Single-node (cluster disabled) |

## Collections

| Collection | Vector Size | Distance | Points | Used By |
|------------|-------------|----------|--------|---------|
| `zeke-memory` | 768 | Cosine | 0* | ZEKE agent memory |
| `keith-docs` | 768 | Cosine | 54 | Keith customer agent |
| `jon-docs` | 768 | Cosine | 21 | Jon customer agent |
| `wolf-docs` | 768 | Cosine | 4 | Wolf trading agent |

*ZEKE uses OpenAI `text-embedding-3-small` (1536-dim) stored in a different collection — check ZEKE's openclaw config for the actual collection name.

:::info Embedding Dimensions
All collections use 768-dimension vectors, matching Ollama `nomic-embed-text`. Customer agents (keith, jon) use Ollama embeddings. Internal agents (ZEKE, wolf) use OpenAI `text-embedding-3-small` at 1536 dims — see [Embedding Providers](/internal/embedding-providers) for the full matrix.
:::

## REST API

Qdrant's REST API is available at `http://192.168.1.200:6333`. No authentication is required (internal network only).

### Health

```bash
curl http://192.168.1.200:6333/healthz
# → "healthz check passed"
```

### List Collections

```bash
curl http://192.168.1.200:6333/collections
```

```json
{
  "result": {
    "collections": [
      { "name": "keith-docs" },
      { "name": "jon-docs" },
      { "name": "wolf-docs" },
      { "name": "zeke-memory" }
    ]
  },
  "status": "ok"
}
```

### Collection Info

```bash
curl http://192.168.1.200:6333/collections/keith-docs
```

Returns config (vector size, distance metric, HNSW params) and status (points count, segments).

### Search Vectors

```bash
curl -X POST http://192.168.1.200:6333/collections/keith-docs/points/search \
  -H 'Content-Type: application/json' \
  -d '{
    "vector": [0.1, 0.2, ...],  // 768-dim embedding
    "limit": 5,
    "with_payload": true
  }'
```

### Upsert Points

```bash
curl -X PUT http://192.168.1.200:6333/collections/keith-docs/points \
  -H 'Content-Type: application/json' \
  -d '{
    "points": [{
      "id": "uuid-here",
      "vector": [...],
      "payload": { "text": "...", "source": "...", "timestamp": "..." }
    }]
  }'
```

### Create Collection

```bash
curl -X PUT http://192.168.1.200:6333/collections/new-agent-docs \
  -H 'Content-Type: application/json' \
  -d '{
    "vectors": { "size": 768, "distance": "Cosine" },
    "on_disk_payload": true
  }'
```

Use `size: 1536` for OpenAI `text-embedding-3-small` (internal agents). Use `size: 768` for Ollama `nomic-embed-text` (customer agents).

## Web UI

Qdrant ships with a built-in web UI at `http://192.168.1.200:6333/dashboard`. Useful for browsing collections and running manual search queries.

## Provisioning New Agent Collections

When deploying a new customer agent via `deploy-new-agent.sh`, the collection is created automatically by the QMD memory backend on first use. To pre-create:

```bash
# Customer agent (768-dim, Ollama nomic-embed-text)
curl -X PUT http://192.168.1.200:6333/collections/<agent-name>-docs \
  -H 'Content-Type: application/json' \
  -d '{"vectors": {"size": 768, "distance": "Cosine"}, "on_disk_payload": true}'
```

## gRPC

gRPC is available on port 6334 for high-throughput embedding operations. The QMD memory backend uses REST, not gRPC.
