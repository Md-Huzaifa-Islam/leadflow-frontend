# Decisions

One line per decision, with the reason.

- Frontend and backend are separate repositories that share no code (owner's layout). Types and enums the UI needs are copied into `src/lib/shared/` and kept in sync with `leadflow-backend/src/shared/`.
- Next.js 15 (fixed by spec), Tailwind v4, shadcn/ui-style components on Radix, TanStack Query, Recharts and dnd-kit.
- The browser talks only to the web origin; Next rewrites proxy `/api/v1/*` to the API (build arg `API_INTERNAL_URL`, default `http://api:4000`), keeping the session cookie first-party.
- LeadFlow uses a teal brand palette so it is visually distinct from the other portfolio projects.
- The session is the API's httpOnly cookie; the client asks `/me` to know who is signed in and never stores tokens. Login keeps the `me` query entry when clearing the cache so the auth guard sees the new user immediately.
- Live updates use one EventSource per tab; events only carry ids, so the UI batches invalidations (400 ms) and refetches through the normal role-filtered endpoints.
- Leads-table filters live in the URL (shareable, back button works); typing is debounced, other filters apply immediately.
- The pipeline moves cards optimistically and snaps back when the API refuses (e.g. reopening a lead whose owner is at capacity).
- Charts use a validated categorical palette (`--series-1..4`, separate light/dark steps) with neutral legend text; single-series bars use one hue with direct labels.
- Playwright signs in with the seeded demo admin (the stack must be seeded) and restores what it changes.
- The booking page is public and token-scoped, so it calls the API with plain `fetch` (not the app client, which treats a 401 as an expired session) and shows slots in the visitor's own time zone.
- The conversation query lives under `['lead', id]`, so the existing live-event and mutation invalidation refreshes it without new wiring.
