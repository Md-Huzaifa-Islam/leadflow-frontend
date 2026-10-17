'use client';

import { X } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/input';
import { api } from '@/lib/api';
import { STAGE_LABEL } from '@/lib/display';
import { useLeadMutation, useUsers } from '@/lib/queries';
import { STAGES } from '@/lib/shared';

interface BulkResult {
  total: number;
  succeeded: number;
}

export function BulkBar({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const { atLeast } = useAuth();
  const users = useUsers();
  const reps = (users.data ?? []).filter((u) => u.role === 'REP' && u.active);
  const bulk = useLeadMutation((body: object) => api<BulkResult>('/leads/bulk', { body }));
  const run = (body: object) =>
    bulk.mutate(body, {
      onSuccess: (r) => {
        const res = r as BulkResult;
        if (res.succeeded === res.total) onDone();
      },
    });

  return (
    <div role="region" aria-label="Bulk actions" className="sticky bottom-4 z-20 mx-auto mt-3 flex w-fit flex-wrap items-center gap-3 rounded-xl border bg-popover px-4 py-2.5 text-sm shadow-lg">
      <span className="font-medium tabular-nums">{ids.length} selected</span>
      <NativeSelect
        aria-label="Set stage"
        className="h-8 w-36 text-xs"
        value=""
        disabled={bulk.isPending}
        onChange={(e) => e.target.value && run({ action: 'stage', ids, stage: e.target.value })}
      >
        <option value="">Set stage…</option>
        {STAGES.map((s) => (
          <option key={s} value={s}>
            {STAGE_LABEL[s]}
          </option>
        ))}
      </NativeSelect>
      {atLeast('MANAGER') && (
        <NativeSelect
          aria-label="Reassign"
          className="h-8 w-44 text-xs"
          value=""
          disabled={bulk.isPending}
          onChange={(e) => e.target.value && run({ action: 'reassign', ids, userId: e.target.value === 'auto' ? undefined : e.target.value })}
        >
          <option value="">Reassign…</option>
          <option value="auto">Next eligible rep (rules)</option>
          {reps.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.openLeadCount}/{r.maxOpenLeads})
            </option>
          ))}
        </NativeSelect>
      )}
      {bulk.data ? (
        <span className="text-xs text-muted-foreground">
          {(bulk.data as BulkResult).succeeded}/{(bulk.data as BulkResult).total} updated
        </span>
      ) : null}
      <Button variant="ghost" size="icon" className="size-7" onClick={onDone} aria-label="Clear selection">
        <X />
      </Button>
    </div>
  );
}
