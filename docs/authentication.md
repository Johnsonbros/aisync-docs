---
title: Authentication
description: API keys, required headers, and security best practices
sidebar_position: 3
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Authentication

All requests to the AiSync AI Gateway require a bearer token in the `Authorization` header.

---

## Required Headers

| Header | Value | Required |
|--------|-------|----------|
| `Authorization` | `Bearer <your-api-key>` | ✅ Yes |
| `Content-Type` | `application/json` | ✅ Yes |
| `X-Route-Intent` | `cheap` \| `creative` \| `tool` \| `heartbeat` \| `background` | Recommended |
| `X-Org-Id` | Your org or tenant ID | Optional |
| `X-User-Id` | End user ID | Optional |

---

## API Keys

### Router API Key
Used for all inference requests (`/v1/chat/completions`, `/feedback`).

**Internal default:** `43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71`

Set in `/mnt/nvme/appdata/ai-gateway/.env` as `ROUTER_API_KEY`.

### Router Admin Key
Used for admin endpoints: pool health, policy management.

Set in `/mnt/nvme/appdata/ai-gateway/.env` as `ROUTER_ADMIN_KEY`.

---

## Using the API Key

<Tabs groupId="language">
<TabItem value="curl" label="cURL">

```bash
curl -X POST http://192.168.1.200:4000/v1/chat/completions \
  -H "Authorization: Bearer 43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71" \
  -H "Content-Type: application/json" \
  -H "X-Route-Intent: cheap" \
  -d '{"model": "local/qwen-workhorse", "messages": [{"role": "user", "content": "Hi"}]}'
```

</TabItem>
<TabItem value="python" label="Python">

```python
import os
import httpx

# Best practice: load from environment variable
API_KEY = os.environ.get("AISYNC_API_KEY", "43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71")

client = httpx.Client(
    base_url="http://192.168.1.200:4000",
    headers={"Authorization": f"Bearer {API_KEY}"},
)
```

</TabItem>
<TabItem value="typescript" label="TypeScript">

```typescript
import OpenAI from "openai";

// Best practice: load from environment variable
const client = new OpenAI({
  apiKey: process.env.AISYNC_API_KEY ?? "43a2eee19a77592ec83ab237e25e3d4f040757c2a4298c71",
  baseURL: "http://192.168.1.200:4000/v1",
});
```

</TabItem>
</Tabs>

---

## Tenant Classification

The `X-Org-Id` header determines which model pools your requests can access:

| Org ID value | Tenant class | Access |
|-------------|-------------|--------|
| `internal`, `root`, `ops` | `internal_privileged` | All pools |
| `internal-*` | `internal_standard` | All pools |
| `premium-*` | `customer_premium` | All pools |
| *(any other)* | `customer_standard` | All pools |

:::info
Currently all tenant classes have access to all pools. This will change as tiered access is rolled out.
:::

---

## OpenClaw Agents

OpenClaw agents authenticate automatically using the `ai-gateway/` model prefix in their config. No manual header management required:

```json
{
  "agents": {
    "defaults": {
      "model": {
        "primary": "ai-gateway/claude-sonnet-4-6"
      }
    }
  }
}
```

The `ai-gateway/` prefix routes through the gateway with the configured `ROUTER_API_KEY`.

---

## Security Best Practices

- **Use environment variables** — never hardcode API keys in source code
- **Use `X-Org-Id`** — helps attribute costs and debug requests by org
- **Use `X-User-Id`** — enables per-user request tracking in the audit log
- Rotate keys by updating `ROUTER_API_KEY` in the `.env` file and restarting the router container
