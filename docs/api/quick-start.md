---
title: Quick Start
description: Make your first AI Gateway request in under 2 minutes
sidebar_position: 1
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Quick Start

Make your first request to the AiSync AI Gateway in under 2 minutes.

## Prerequisites

- Access to the AiSync network (`192.168.1.200`)
- Your API key (internal default: `43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71`)

---

## Step 1 — Make a request

<Tabs groupId="language">
<TabItem value="curl" label="cURL">

```bash
curl -X POST http://192.168.1.200:4000/v1/chat/completions \
  -H "Authorization: Bearer 43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71" \
  -H "Content-Type: application/json" \
  -H "X-Route-Intent: cheap" \
  -d '{
    "model": "local/qwen-workhorse",
    "messages": [{"role": "user", "content": "Hello! What can you do?"}],
    "max_tokens": 200
  }'
```

</TabItem>
<TabItem value="python" label="Python">

```python
import httpx

client = httpx.Client(
    base_url="http://192.168.1.200:4000",
    headers={
        "Authorization": "Bearer 43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71",
        "X-Route-Intent": "cheap",
    },
)

response = client.post("/v1/chat/completions", json={
    "model": "local/qwen-workhorse",
    "messages": [{"role": "user", "content": "Hello! What can you do?"}],
    "max_tokens": 200,
})

print(response.json()["choices"][0]["message"]["content"])
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: "43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71",
  baseURL: "http://192.168.1.200:4000/v1",
  defaultHeaders: { "X-Route-Intent": "cheap" },
});

const response = await client.chat.completions.create({
  model: "local/qwen-workhorse",
  messages: [{ role: "user", content: "Hello! What can you do?" }],
  max_tokens: 200,
});

console.log(response.choices[0].message.content);
// Check which pool handled it:
console.log((response as any).router.pool);
```

</TabItem>
</Tabs>

---

## Step 2 — Read the response

Every response includes a `router` object with routing metadata:

```json
{
  "choices": [{
    "message": { "role": "assistant", "content": "I'm a local AI assistant..." },
    "finish_reason": "stop"
  }],
  "usage": { "prompt_tokens": 12, "completion_tokens": 48, "total_tokens": 60 },
  "router": {
    "request_id": "550e8400-e29b-41d4-a716-446655440000",
    "intent": "cheap",
    "query_class": "short_answer",
    "query_class_confidence": 0.94,
    "pool": "local_interactive",
    "provider": "local",
    "policy_version": 1,
    "attempts": ["local_interactive"]
  }
}
```

The `router.pool` field tells you which model pool handled the request. If local GPU was busy, the router fell back automatically.

---

## Step 3 — Choose your intent

Set `X-Route-Intent` to match your task:

| Intent | Use for | Primary pool |
|--------|---------|--------------|
| `cheap` | Short answers, Q&A, summaries | Local GPU |
| `creative` | Long-form content, complex reasoning | Local GPU (heavy) → Cloud |
| `tool` | Structured JSON output, tool planning | Local GPU |
| `heartbeat` | Agent liveness checks | Local GPU |
| `background` | Batch jobs, non-interactive work | Local GPU (heavy) |

:::tip Free local inference
Requests routed to `local_interactive` or `local_heavy` cost **$0** — they run on the local RTX 3090. Cloud fallback only triggers when the GPU is unavailable.
:::

---

## Next steps

- [Authentication →](/authentication) — API keys, headers, security
- [Models →](/models) — All available models and their capabilities
- [AI Gateway API →](/api/ai-gateway-api) — Full API reference
- [Error Reference →](/reference/errors) — What to do when things go wrong
