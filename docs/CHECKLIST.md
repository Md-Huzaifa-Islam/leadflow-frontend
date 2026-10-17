# LeadFlow Frontend — Checklist

Spec: `requirements/PROJECT_REQUIREMENTS.md`. Companion repo: `leadflow-backend`.
Legend: `[ ]` pending · `[~]` in progress · `[x]` done & verified · `[!]` blocked.

### Scaffold
- [ ] Next.js 15, Tailwind v4, pnpm, Docker (joins `leadflow-net`), CI

### Phase 9 — Core CRM
- [ ] `/login`, app shell (nav, dark mode, `/` search shortcut, toasts, skeletons)
- [ ] `/leads`: dense table, filters, search, saved views, bulk reassign/status
- [ ] `/leads/[id]`: timeline, score badge + reasons tooltip, assignment explanation, score attempts
- [ ] `/pipeline`: drag-and-drop stages
- [ ] Live updates via SSE (new leads appear without refresh)

### Phase 10 — Settings & ops
- [ ] `/settings/routing`: rule builder (AND/OR) + simulator
- [ ] `/settings/scoring`, `/settings/team`, `/settings/sources` (embed snippet), `/settings/integrations`
- [ ] `/dashboard` (Recharts), `/ops`, `/mock-hubspot`, `/demo-form`

### Phase 11 — Delivery
- [ ] Playwright: login → live lead appears → pipeline drag → edit rule → simulate
- [ ] README (hero, mermaid, assignment guarantee, load-test summary)

## Acceptance (spec §13, frontend items)
- [ ] New lead appears live within 3 s of `pnpm simulate`
- [ ] Routing simulator shows rule + rep
- [ ] Failed jobs retryable in `/ops`
- [ ] Assignment explanations and score attempts visible on the lead
