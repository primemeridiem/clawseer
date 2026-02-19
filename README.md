# clawseer

Self-hosted monitoring dashboard for [OpenClaw](https://github.com/anthropics/openclaw) — captures diagnostic events, tracks LLM usage, monitors HTTP traffic, groups errors into issues, and visualises heartbeat & cron health.

## Stack

| Layer | Tech |
|---|---|
| Runtime | [Bun](https://bun.sh) |
| Backend | [Elysia.js](https://elysiajs.com) + SQLite (`bun:sqlite`) |
| Frontend | React + Vite + [shadcn/ui](https://ui.shadcn.com) + Tailwind v4 |
| Monorepo | Bun workspaces |

## Packages

```
packages/
  plugin/   — OpenClaw plugin that forwards events to the server
  server/   — Elysia HTTP server + SQLite storage
  ui/       — React dashboard
scripts/
  mock.ts   — seed script for local development
```

## Getting started

```bash
# Install dependencies
bun install

# Start the server (port 4321)
bun dev:server

# Start the UI dev server (port 5173)
bun dev:ui
```

Open [http://localhost:5173](http://localhost:5173).

## Mock data

Seed the database with realistic fake events:

```bash
bun mock
# or with options:
bun run scripts/mock.ts --url http://localhost:4321 --count 100
```

## OpenClaw plugin

Install the plugin into your OpenClaw instance:

```bash
openclaw plugins install -l ./packages/plugin
openclaw config set plugins.clawseer.url "http://localhost:4321"
```

The plugin forwards the following event types to clawseer:

| Event | Description |
|---|---|
| `diagnostic.heartbeat` | Process health pings |
| `message.processed` | Agent message completions |
| `message.queued` | Queued messages |
| `session.stuck` | Stuck sessions |
| `model.usage` | LLM token usage |
| `run.attempt` | Run attempt outcomes |
| `webhook.error` | Webhook failures |
| `http.request` | Outbound HTTP calls (model APIs, webhooks) |
| `tool.call` | Agent tool/skill invocations |
| `cron.run` | Scheduled job executions |

## Dashboard tabs

- **Monitors** — live heartbeat cards, cron job table, 30-event uptime history per source
- **Usage** — LLM token usage by model, estimated cost, prompt log with tool counts
- **Network** — outbound HTTP request/response log with body inspection
- **Issues** — error groups deduplicated by fingerprint
- **Events** — raw event feed

## Production build

```bash
bun build        # builds UI into packages/server/public
bun dev:server   # serves UI + API on port 4321
```
