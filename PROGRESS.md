# Progress

## Scaffold (2026-10-17)
- Done: Next.js 15 skeleton with theme tokens, providers, UI kit, health route, API proxy, Dockerfile (standalone), compose joining `leadflow-net`, CI.
- Verified: lint, typecheck, `docker compose up` → web healthy, `/api/v1/health/ready` through the web origin reaches API, Postgres and Redis.
- Next: backend phases 2–8, then UI phases 9–11.

## Phases 9–11 — Web app (2026-10-17)
- Done: cookie auth with role-aware shell, `/` search, dark mode, live SSE invalidation; leads table (URL filters, saved views, bulk), lead detail (explanation, timeline, score attempts, activities, reassign, rescore), dnd-kit pipeline; routing rule builder (sortable, recursive AND/OR, territories) + simulator; scoring, team, sources (embed snippet, CSV wizard), integrations (CRM sync, webhooks); Recharts dashboard; ops; mock HubSpot; public demo form; Playwright flow; unit tests; CI e2e job (runs when the backend repo is readable); README with screenshots.
- Verified: lint, typecheck, 6 unit tests, production build; Docker web container healthy; SSE through the production proxy; Playwright flow passes against both `pnpm dev` and the Docker stack (lead visible within 3 s, drag, rule edit, simulate); manual browser pass over every page. Found and fixed during the pass: the login cache race (guard bounced to /login) and a backend latency overflow surfaced by `/ops` (failed sweep jobs, retried from the UI after the fix).
