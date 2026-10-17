'use client';

import { Inbox } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip } from '@/components/ui/tooltip';
import { useLiveListener } from '@/hooks/use-live-events';
import { leadName, timeAgo } from '@/lib/display';
import type { LeadRow } from '@/lib/types';
import { cn } from '@/lib/utils';
import { ScoreBadge, StageBadge, StatusBadge } from './badges';

const SORTABLE = { createdAt: 'Created', score: 'Score' } as const;

export function LeadsTable({
  rows,
  loading,
  selected,
  onSelect,
  sort,
  onSort,
}: {
  rows: LeadRow[] | undefined;
  loading: boolean;
  selected: Set<string>;
  onSelect: (ids: Set<string>) => void;
  sort: string;
  onSort: (s: string) => void;
}) {
  // Rows that arrived over the live stream get a brief highlight.
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useLiveListener((e) => {
    if (e.type !== 'lead.created') return;
    setFresh((s) => new Set(s).add(e.leadId));
    setTimeout(() => setFresh((s) => {
      const n = new Set(s);
      n.delete(e.leadId);
      return n;
    }), 6000);
  });

  if (loading && !rows) {
    return (
      <div className="space-y-1.5 rounded-xl border bg-card p-3">
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    );
  }
  if (!rows?.length) return <EmptyState icon={Inbox} title="No leads match" description="Try clearing filters, or run pnpm simulate to stream demo leads in." />;

  const all = rows.every((r) => selected.has(r.id));
  const sortHeader = (key: keyof typeof SORTABLE) => {
    const dir = sort === key ? 'ascending' : sort === `-${key}` ? 'descending' : 'none';
    return (
      <th scope="col" aria-sort={dir} className="px-3 py-2 font-medium">
        <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => onSort(sort === `-${key}` ? key : `-${key}`)}>
          {SORTABLE[key]}
          <span aria-hidden className="text-[10px]">{dir === 'ascending' ? '▲' : dir === 'descending' ? '▼' : ''}</span>
        </button>
      </th>
    );
  };

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[860px] text-sm">
        <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="w-9 px-3 py-2">
              <input
                type="checkbox"
                aria-label="Select all on this page"
                checked={all}
                onChange={() => onSelect(all ? new Set() : new Set(rows.map((r) => r.id)))}
                className="size-3.5 accent-[var(--primary)]"
              />
            </th>
            <th scope="col" className="px-3 py-2 font-medium">Lead</th>
            {sortHeader('score')}
            <th scope="col" className="px-3 py-2 font-medium">Status</th>
            <th scope="col" className="px-3 py-2 font-medium">Stage</th>
            <th scope="col" className="px-3 py-2 font-medium">Owner</th>
            <th scope="col" className="px-3 py-2 font-medium">Source</th>
            {sortHeader('createdAt')}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((l) => (
            <tr key={l.id} data-testid="lead-row" className={cn('transition-colors hover:bg-muted/40', selected.has(l.id) && 'bg-accent/50', fresh.has(l.id) && 'animate-[pulse_1.5s_ease-in-out_2] bg-primary/10')}>
              <td className="px-3 py-1.5">
                <input
                  type="checkbox"
                  aria-label={`Select ${leadName(l)}`}
                  checked={selected.has(l.id)}
                  onChange={() => {
                    const n = new Set(selected);
                    if (n.has(l.id)) n.delete(l.id);
                    else n.add(l.id);
                    onSelect(n);
                  }}
                  className="size-3.5 accent-[var(--primary)]"
                />
              </td>
              <td className="max-w-72 px-3 py-1.5">
                <Link href={`/leads/${l.id}`} className="block truncate font-medium hover:text-primary hover:underline">
                  {leadName(l)}
                </Link>
                <span className="block truncate text-xs text-muted-foreground">
                  {[l.title, l.companyName ?? l.domain, l.country].filter(Boolean).join(' · ') || l.email}
                </span>
              </td>
              <td className="px-3 py-1.5">
                <ScoreBadge score={l.score} tier={l.tier} reasons={l.scoreReasons} nextAction={l.nextAction} />
              </td>
              <td className="px-3 py-1.5">
                {l.status === 'UNASSIGNED' && l.unassignedReason ? (
                  <Tooltip content={l.unassignedReason}>
                    <span tabIndex={0}>
                      <StatusBadge status={l.status} />
                    </span>
                  </Tooltip>
                ) : (
                  <StatusBadge status={l.status} />
                )}
              </td>
              <td className="px-3 py-1.5">
                <StageBadge stage={l.stage} />
              </td>
              <td className="px-3 py-1.5">
                {l.owner ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Avatar name={l.owner.name} className="size-5 text-[9px]" />
                    <span className="truncate">{l.owner.name}</span>
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </td>
              <td className="px-3 py-1.5 text-xs text-muted-foreground">{l.source}</td>
              <td className="whitespace-nowrap px-3 py-1.5 text-xs text-muted-foreground" title={new Date(l.createdAt).toLocaleString()}>
                {timeAgo(l.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
