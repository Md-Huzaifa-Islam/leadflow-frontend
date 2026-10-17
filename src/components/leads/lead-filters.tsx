'use client';

import { Bookmark, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input, NativeSelect } from '@/components/ui/input';
import { useAuth } from '@/components/auth/auth-provider';
import { api, errorMessage } from '@/lib/api';
import { STAGE_LABEL, STATUS_LABEL } from '@/lib/display';
import { LEAD_STATUSES, STAGES, TIERS } from '@/lib/shared';
import { useSavedViews, useUsers, type LeadFilters } from '@/lib/queries';
import { cn } from '@/lib/utils';

function Chips<T extends string>({ label, values, options, render, onChange }: { label: string; values: string[] | undefined; options: readonly T[]; render: (v: T) => string; onChange: (v: string[]) => void }) {
  const selected = new Set(values ?? []);
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-1 rounded-md border bg-card p-0.5">
      {options.map((o) => {
        const on = selected.has(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => {
              const next = new Set(selected);
              if (on) next.delete(o);
              else next.add(o);
              onChange([...next]);
            }}
            className={cn('rounded px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground', on && 'bg-accent font-medium text-accent-foreground')}
          >
            {render(o)}
          </button>
        );
      })}
    </div>
  );
}

const SOURCES = ['website', 'demo-request', 'partner-webhook', 'csv-import'];

export function LeadFiltersBar({ filters, onChange }: { filters: LeadFilters; onChange: (f: LeadFilters) => void }) {
  const { user, atLeast } = useAuth();
  const users = useUsers();
  const views = useSavedViews();
  const qc = useQueryClient();
  const reps = (users.data ?? []).filter((u) => u.role === 'REP');
  const [naming, setNaming] = useState(false);
  const [viewName, setViewName] = useState('');
  const active = Object.entries(filters).some(([k, v]) => k !== 'q' && (Array.isArray(v) ? v.length : v));

  const save = useMutation({
    mutationFn: (name: string) => api('/saved-views', { body: { name, filters } }),
    onSuccess: () => {
      toast.success('View saved');
      setNaming(false);
      setViewName('');
      void qc.invalidateQueries({ queryKey: ['saved-views'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/saved-views/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['saved-views'] }),
  });

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <Input
        type="search"
        aria-label="Filter by name, email or company"
        placeholder="Filter…"
        className="h-8 w-48"
        value={filters.q ?? ''}
        onChange={(e) => onChange({ ...filters, q: e.target.value || undefined })}
      />
      <Chips label="Tier" values={filters.tier} options={TIERS} render={(t) => t[0] + t.slice(1).toLowerCase()} onChange={(tier) => onChange({ ...filters, tier })} />
      <Chips label="Status" values={filters.status} options={LEAD_STATUSES} render={(s) => STATUS_LABEL[s]} onChange={(status) => onChange({ ...filters, status })} />
      <NativeSelect aria-label="Stage" className="h-8 w-32 text-xs" value={filters.stage?.[0] ?? ''} onChange={(e) => onChange({ ...filters, stage: e.target.value ? [e.target.value] : undefined })}>
        <option value="">Any stage</option>
        {STAGES.map((s) => (
          <option key={s} value={s}>
            {STAGE_LABEL[s]}
          </option>
        ))}
      </NativeSelect>
      {user?.role !== 'REP' && (
        <NativeSelect aria-label="Owner" className="h-8 w-40 text-xs" value={filters.owner ?? ''} onChange={(e) => onChange({ ...filters, owner: e.target.value || undefined })}>
          <option value="">Any owner</option>
          <option value="none">Unowned</option>
          {reps.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </NativeSelect>
      )}
      <NativeSelect aria-label="Source" className="h-8 w-40 text-xs" value={filters.source ?? ''} onChange={(e) => onChange({ ...filters, source: e.target.value || undefined })}>
        <option value="">Any source</option>
        {SOURCES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </NativeSelect>
      <label className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        From
        <Input type="date" aria-label="Created from" className="h-8 w-36 text-xs" value={filters.from ?? ''} onChange={(e) => onChange({ ...filters, from: e.target.value || undefined })} />
      </label>
      {active && (
        <Button variant="ghost" size="sm" onClick={() => onChange({ q: filters.q })}>
          <X /> Clear
        </Button>
      )}
      <div className="ml-auto">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <Bookmark /> Views
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>Saved views</DropdownMenuLabel>
            {user?.role !== 'REP' && <DropdownMenuItem onSelect={() => onChange({ status: ['UNASSIGNED'] })}>Unassigned queue</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => onChange({ tier: ['HOT'], status: ['ASSIGNED'], stage: ['NEW'] })}>HOT, not contacted</DropdownMenuItem>
            {atLeast('MANAGER') || <DropdownMenuItem onSelect={() => onChange({ stage: ['NEW', 'CONTACTED'] })}>Needs follow-up</DropdownMenuItem>}
            {(views.data ?? []).map((v) => (
              <DropdownMenuItem key={v.id} onSelect={() => onChange(v.filters as LeadFilters)} className="justify-between">
                <span className="truncate">{v.name}</span>
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label={`Delete view ${v.name}`}
                  className="rounded p-0.5 text-muted-foreground hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    remove.mutate(v.id);
                  }}
                >
                  <Trash2 className="size-3.5" />
                </span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={!active && !filters.q}
              onSelect={() => setNaming(true)}
            >
              Save current filters…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Dialog open={naming} onOpenChange={setNaming}>
        <DialogContent title="Save view" description="Saved views are personal and appear in the Views menu.">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (viewName.trim()) save.mutate(viewName.trim());
            }}
          >
            <Input autoFocus aria-label="View name" placeholder="e.g. HOT EU leads" value={viewName} onChange={(e) => setViewName(e.target.value)} maxLength={80} />
            <Button type="submit" loading={save.isPending} disabled={!viewName.trim()}>
              Save
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
