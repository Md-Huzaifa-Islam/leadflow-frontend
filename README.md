# LeadFlow — Frontend (Web)

**AI lead scoring and routing CRM.** New leads stream in live with an AI score, land with the
right rep in milliseconds, and every routing decision explains itself.

> The API, worker, load test and integrations are in the companion repository **`leadflow-backend`**.

Next.js 15 (App Router) · TypeScript · Tailwind v4 · Radix/shadcn-style components · TanStack Query · dnd-kit · Recharts · Playwright

<!-- Hero GIF of leads arriving live: TODO (owner), see leadflow-backend/docs/portfolio.md -->
![Leads table with live updates](docs/screenshots/leads.png)

| Lead detail: why this rep, timeline, AI score attempts | Routing rules + simulator |
|---|---|
| ![Lead detail](docs/screenshots/lead-detail.png) | ![Routing](docs/screenshots/routing.png) |
| **Pipeline (drag and drop)** | **Dashboard** |
| ![Pipeline](docs/screenshots/pipeline.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| **Follow-up: AI text in seconds, reply, booking link** | **Lead's booking page** |
| ![Follow-up conversation](docs/screenshots/followup-conversation.png) | ![Booking page](docs/screenshots/booking.png) |
| **Follow-up sequences and settings** | |
| ![Follow-up settings](docs/screenshots/followup-settings.png) | |

Case study, Loom script and the remaining owner items (live demo URL, recordings, API keys) are in the backend repo's `docs/portfolio.md`.

## Features

- **Leads** (`/leads`): dense table, filters (tier, status, stage, owner, source, date), search with the `/` shortcut, saved views, bulk stage change and reassignment, score badge with the AI's three reasons on hover; new leads appear live over SSE.
- **Lead detail** (`/leads/[id]`): “Why this rep?” with the stored routing explanation, activity timeline (created, merged, enriched, scored, assigned, SLA, stage, notes, calls, emails, CRM sync), every scoring attempt with raw output, notes/calls/emails, reassign, rescore.
- **Follow-up** (lead page): the SMS/WhatsApp conversation with sequence status (step, next send, stop reason), the AI/template/auto-reply source of each message, delivery state and reply intent, upcoming calls, the lead's booking link, a reply box for the rep (stops the sequence; WhatsApp is locked to templates outside the 24-hour window), start/stop, and *Simulate reply* when the demo provider is active.
- **Follow-up settings** (`/settings/followup`): sequences with AI or template steps, delays, tiers and WhatsApp template ids (validated with the backend's own schema), on/off, per-sequence reply and booking rates; quiet hours, company name and auto booking-link reply.
- **Booking page** (`/book/[token]`, public): the owner's free 30-minute slots in the visitor's time zone, a clear "booked" state, or a hand-off to Cal.com.
- **Pipeline** (`/pipeline`): New → Contacted → Qualified → Proposal → Won/Lost with drag and drop (optimistic, snaps back if the API refuses, e.g. reopening for a rep at capacity).
- **Routing** (`/settings/routing`): sortable rules, recursive AND/OR condition builder, strategies (round robin, weighted, least loaded, territory with a country map), and a simulator that shows the matched rule, the rep and why.
- **Settings:** scoring ICP and HOT-lead SLA, team capacity/hours/weights, intake sources with a copy-paste embed snippet and a CSV import wizard (map → preview → background import with per-row errors), integrations (HubSpot sync status and logs, signed webhook endpoints with deliveries and redelivery).
- **Dashboard** (`/dashboard`): first text after routing (p50/p90), leads texted, reply rate, calls booked, leads per day by source, tier distribution, speed-to-lead, intake → rep latency, conversion by source, rep workload vs capacity.
- **Ops** (`/ops`): live BullMQ queue counts and workers, failed jobs with retry, the last 50 raw intake events with replay.
- **Mock HubSpot** (`/mock-hubspot`): the contacts the mock CRM received; change a lifecycle stage there and pull to see the lead move.
- **Public demo form** (`/demo-form`): posts to the real intake endpoint, with an optional mobile number and SMS/WhatsApp consent.
- Dark mode, skeletons, toasts, keyboard-accessible controls, role-aware navigation (admin / manager / rep).

## Run it

```bash
# 1. backend (creates the leadflow-net network)
cd ../leadflow-backend && docker compose up -d --build && pnpm seed
# 2. web
cd ../leadflow-frontend && docker compose up -d --build     # http://localhost:3000
# 3. demo traffic
cd ../leadflow-backend && pnpm simulate
```

Sign in with `admin@leadflow.dev`, `manager@leadflow.dev` or `rep1@leadflow.dev` (password `Demo1234!`; the login page has one-click buttons).

The browser only talks to the web origin: Next rewrites `/api/v1/*` (including the SSE stream) to the API, so the httpOnly session cookie stays first-party. Writes send `X-Requested-With`, which the API requires for cookie-authenticated requests (CSRF protection).

## Development

```bash
pnpm install
API_INTERNAL_URL=http://localhost:4000 pnpm dev    # backend compose running
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm test:e2e      # Playwright against a running, seeded stack (E2E_BASE_URL, default :3000)
```

The Playwright flow follows the spec: sign in → a lead posted to intake appears live (within 3 s) with its score → its assignment explanation → drag it on the pipeline → edit a routing rule → simulate. CI runs it against the real backend when the backend repository is readable (see `.github/workflows/ci.yml`).

Types, enums and the rule evaluator the UI needs are copied from the backend into `src/lib/shared/` (the repositories share no code).
