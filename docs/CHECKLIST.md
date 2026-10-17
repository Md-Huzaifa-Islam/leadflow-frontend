# LeadFlow Frontend — Checklist

Spec: `requirements/PROJECT_REQUIREMENTS.md`. Companion repo: `leadflow-backend`.
Legend: `[ ]` pending · `[~]` in progress · `[x]` done & verified · `[!]` blocked.

### Scaffold
- [x] Next.js 15, Tailwind v4, pnpm, Docker (joins `leadflow-net`), CI

### Phase 9 — Core CRM
- [x] `/login`, app shell (nav, dark mode, `/` search shortcut, toasts, skeletons)
- [x] `/leads`: dense table, filters, search, saved views, bulk reassign/status
- [x] `/leads/[id]`: timeline, score badge + reasons tooltip, assignment explanation, score attempts
- [x] `/pipeline`: drag-and-drop stages
- [x] Live updates via SSE (new leads appear without refresh)

### Phase 10 — Settings & ops
- [x] `/settings/routing`: rule builder (AND/OR) + simulator
- [x] `/settings/scoring`, `/settings/team`, `/settings/sources` (embed snippet), `/settings/integrations`
- [x] `/dashboard` (Recharts), `/ops`, `/mock-hubspot`, `/demo-form`

### Phase 11 — Delivery
- [x] Playwright: login → live lead appears → pipeline drag → edit rule → simulate
- [x] README (hero, mermaid, assignment guarantee, load-test summary)

## Acceptance (spec §13, frontend items)
- [x] New lead appears live within 3 s of `pnpm simulate`
- [x] Routing simulator shows rule + rep
- [x] Failed jobs retryable in `/ops`
- [x] Assignment explanations and score attempts visible on the lead
