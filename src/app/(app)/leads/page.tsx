'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/shell/app-shell';
import { BulkBar } from '@/components/leads/bulk-bar';
import { LeadFiltersBar } from '@/components/leads/lead-filters';
import { LeadsTable } from '@/components/leads/leads-table';
import { Button } from '@/components/ui/button';
import { useLeads, type LeadFilters } from '@/lib/queries';

const LIST_KEYS = ['status', 'stage', 'tier'] as const;
const PAGE_SIZE = 50;

function parse(params: URLSearchParams): LeadFilters & { sort: string; page: number } {
  const f: LeadFilters & { sort: string; page: number } = { sort: params.get('sort') ?? '-createdAt', page: Number(params.get('page') ?? 1) || 1 };
  for (const k of ['q', 'owner', 'source', 'from', 'to'] as const) {
    const v = params.get(k);
    if (v) f[k] = v;
  }
  for (const k of LIST_KEYS) {
    const v = params.get(k);
    if (v) f[k] = v.split(',');
  }
  return f;
}

function LeadsPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const state = useMemo(() => parse(new URLSearchParams(params.toString())), [params]);
  const [q, setQ] = useState(state.q ?? '');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const push = (next: LeadFilters & { sort?: string; page?: number }) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v === undefined || v === '' || (Array.isArray(v) && !v.length) || (k === 'page' && v === 1) || (k === 'sort' && v === '-createdAt')) continue;
      sp.set(k, Array.isArray(v) ? v.join(',') : String(v));
    }
    router.replace(`${pathname}${sp.size ? `?${sp}` : ''}`, { scroll: false });
    setSelected(new Set());
  };

  // Keep the box in sync with header searches; debounce typing into the URL.
  useEffect(() => setQ(state.q ?? ''), [state.q]);
  useEffect(() => {
    if ((state.q ?? '') === q) return;
    const t = setTimeout(() => push({ ...state, q: q || undefined, page: 1 }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const { sort, page, ...filters } = state;
  const leads = useLeads({ ...filters, sort, page, pageSize: PAGE_SIZE });
  const total = leads.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader title="Leads" description={leads.data ? `${total.toLocaleString()} lead${total === 1 ? '' : 's'} · new ones appear live` : 'Loading…'} />
      <LeadFiltersBar
        filters={{ ...filters, q }}
        onChange={(f) => {
          // Typing is debounced through `q`; every other change (filters, saved views) applies immediately.
          const { q: nextQ, ...rest } = f;
          const { q: _q, ...current } = filters;
          if (JSON.stringify(rest) === JSON.stringify(current)) setQ(nextQ ?? '');
          else {
            setQ(nextQ ?? '');
            push({ ...f, sort, page: 1 });
          }
        }}
      />
      <LeadsTable rows={leads.data?.items} loading={leads.isPending} selected={selected} onSelect={setSelected} sort={sort} onSort={(s) => push({ ...state, sort: s, page: 1 })} />
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-3 flex items-center justify-end gap-2 text-sm text-muted-foreground">
          <span className="tabular-nums">
            Page {page} of {pages}
          </span>
          <Button variant="outline" size="icon" className="size-8" disabled={page <= 1} onClick={() => push({ ...state, page: page - 1 })} aria-label="Previous page">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon" className="size-8" disabled={page >= pages} onClick={() => push({ ...state, page: page + 1 })} aria-label="Next page">
            <ChevronRight />
          </Button>
        </nav>
      )}
      {selected.size > 0 && <BulkBar ids={[...selected]} onDone={() => setSelected(new Set())} />}
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <LeadsPage />
    </Suspense>
  );
}
