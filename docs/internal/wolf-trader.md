---
title: Wolf Trader
description: Wolf Trader trading system — architecture, API, strategies, and operations
sidebar_position: 5
---

# Wolf Trader

Wolf Trader is an automated algorithmic trading system built on FastAPI. It runs in DRY_RUN mode (paper trading) with multiple quantitative strategies. The Wolf AI agent (`wolf-agent`, port 18800) serves as the trading AI companion.

---

## Architecture

```
wolf-trader (port 8000)
├── FastAPI REST API
├── Alpaca brokerage integration (paper + live)
├── yfinance market data
├── SQLite database (trade history, state)
├── Strategy engine
│   ├── Turtle (breakout/trend) — Sharpe 1.77
│   ├── Mean Reversion — PF 2.07 (paused, needs API keys)
│   └── Hybrid (needs tuning)
└── Wolf AI agent companion (port 18800)
    └── Reads trade data, suggests strategy adjustments
```

**Status:** Phase 2 (Validate) — DRY_RUN mode, Turtle active
**Benchmark note:** No strategy yet beats SPY buy-and-hold (+15.82% vs best +13.94%)

---

## Deployment

**Code location:** Baked into image — NOT volume-mounted
- Edits to `/mnt/nvme/appdata/wolf-trader/app/` have NO effect on running container
- To patch: write locally → scp to server → docker cp into container

**Patch workflow:**
```bash
# Write file locally, then:
scp /tmp/myfile.py root@192.168.1.200:/tmp/
docker cp /tmp/myfile.py wolf-trader:/app/app/path/file.py
```

**Stack:** `/mnt/nvme/appdata/stacks/wolf/docker-compose.yml` (Portainer stack ID 38)
**Wolf-agent workspace:** `/mnt/nvme/appdata/wolf-agent/.openclaw/workspace/`
**Data directory:** `/mnt/nvme/appdata/wolf-data/`

---

## REST API

Base URL: `http://192.168.1.200:8000`

### Status & Accounts

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/status` | System status — all accounts, strategies, scheduler |
| `GET` | `/api/account/{name}` | Account details (balance, positions, P&L) |
| `GET` | `/api/positions` | All open positions across accounts |
| `GET` | `/api/risk` | Current risk metrics |
| `GET` | `/api/exposure` | Portfolio exposure by sector/symbol |

### Portfolio & Performance

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/portfolio/history` | Portfolio value over time |
| `GET` | `/api/portfolio/summary` | Summary stats (total value, returns, drawdown) |
| `GET` | `/api/portfolio/daily-report` | Today's P&L breakdown |

### Analytics

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/indicators/{symbol}` | Technical indicators for a symbol |
| `GET` | `/api/scan` | Market scan — signals across watchlist |
| `GET` | `/api/tearsheet/{strategy}` | Full backtest tearsheet (JSON) |
| `GET` | `/api/tearsheet/{strategy}/html` | Full backtest tearsheet (HTML) |
| `GET` | `/api/snapshots` | Market snapshots |

### Strategy Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/strategy/{name}` | Strategy config and state |
| `POST` | `/api/strategy/{name}/pause` | Pause a strategy |
| `POST` | `/api/strategy/{name}/resume` | Resume a strategy |
| `POST` | `/api/strategy/{name}/config` | Update strategy parameters |
| `POST` | `/api/backtest/{strategy}` | Run a backtest |
| `POST` | `/api/strategy/{strategy}/propose` | AI-propose parameter changes |
| `GET` | `/api/param-history/{strategy}` | Parameter change history |

### Risk & Controls

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/scorecard` | Overall risk scorecard |
| `GET` | `/scorecard/{account}` | Per-account scorecard |
| `GET` | `/risk-gate` | Risk gate status (halt checks) |
| `POST` | `/risk-gate/unhalt/{account}` | Manually lift halt on account |
| `POST` | `/risk-gate/unhalt-portfolio` | Lift portfolio-wide halt |

### Audit & Reports

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/audit/trades` | Full trade audit log |
| `GET` | `/api/analytics/slippage` | Slippage analysis |
| `GET` | `/api/activities/fills` | Order fills |
| `GET` | `/api/activities/dividends` | Dividend activity |
| `GET` | `/api/activities/fees` | Fee activity |
| `GET` | `/api/reports/daily` | Daily report (JSON) |
| `GET` | `/api/reports/daily/text` | Daily report (plain text) |

### Plans & Intelligence

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/plans` | All active trading plans |
| `GET` | `/plans/journal` | Trading journal entries |
| `GET` | `/plans/{account}` | Plans for specific account |
| `GET` | `/plans/{account}/{symbol}` | Plan for specific position |
| `GET` | `/regime` | Current market regime assessment |
| `GET` | `/recent` | Recent news (from news tracker) |
| `GET` | `/blocks` | News blocks (categorized) |

### Alerts

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/alerts` | All active alerts |

### Dashboard

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/dashboard` | HTML trading dashboard |
| `GET` | `/streaming` | Live streaming data endpoint |

---

## Strategies

### Turtle (Active)

Classic Donchian channel breakout system.
- **Sharpe Ratio:** 1.77
- **Mechanism:** Buy on N-day high breakout, sell on N-day low breakdown
- **Status:** Live in DRY_RUN, actively trading

### Mean Reversion (Paused)

Statistical mean reversion on overbought/oversold conditions.
- **Profit Factor:** 2.07
- **Status:** Paused — needs MR broker API keys

### Hybrid (Paused)

Combined trend + mean reversion signals.
- **Status:** Paused — needs tuning

---

## Key Technical Notes

- **yfinance v1.2.0** returns 2D `(N,1)` arrays — always call `.flatten()` before array operations
- **`docker exec wolf-trader python`** works — `python3` does not exist in this container
- **DRY_RUN** flag prevents real order submission — all positions are simulated
- **Alpaca integration:** Supports paper and live accounts (`ACCOUNTS` config)

---

## Wolf Dashboard

Static trading dashboard served at `http://192.168.1.200:8094` (nginx container: `wolf-dashboard`).
Source: `/mnt/nvme/appdata/wolf-data/` or similar static files directory.
