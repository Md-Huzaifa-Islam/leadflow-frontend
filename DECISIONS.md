# Decisions

One line per decision, with the reason.

- Frontend and backend are separate repositories that share no code (owner's layout). Types and enums the UI needs are copied into `src/lib/shared/` and kept in sync with `leadflow-backend/src/shared/`.
- Next.js 15 (fixed by spec), Tailwind v4, shadcn/ui-style components on Radix, TanStack Query, Recharts and dnd-kit.
- The browser talks only to the web origin; Next rewrites proxy `/api/v1/*` to the API (build arg `API_INTERNAL_URL`, default `http://api:4000`), keeping the session cookie first-party.
- LeadFlow uses a teal brand palette so it is visually distinct from the other portfolio projects.
