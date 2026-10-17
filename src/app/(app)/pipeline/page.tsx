'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { PipelineBoard } from '@/components/pipeline/board';
import { PageHeader } from '@/components/shell/app-shell';
import { NativeSelect } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { STAGE_LABEL } from '@/lib/display';
import { useInvalidateLeads, usePipeline, useUsers } from '@/lib/queries';
import { TIERS } from '@/lib/shared';

export default function PipelinePage() {
  const { user } = useAuth();
  const [owner, setOwner] = useState('');
  const [tier, setTier] = useState('');
  const users = useUsers();
  const board = usePipeline({ owner: owner || undefined, tier: tier ? [tier] : undefined });
  const invalidate = useInvalidateLeads();

  return (
    <>
      <PageHeader
        title="Pipeline"
        description="Drag leads between stages. Won and lost free up the rep's capacity."
        actions={
          <>
            {user?.role !== 'REP' && (
              <NativeSelect aria-label="Owner" className="h-8 w-40 text-xs" value={owner} onChange={(e) => setOwner(e.target.value)}>
                <option value="">Everyone</option>
                {(users.data ?? []).filter((u) => u.role === 'REP').map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </NativeSelect>
            )}
            <NativeSelect aria-label="Tier" className="h-8 w-28 text-xs" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="">Any tier</option>
              {TIERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </NativeSelect>
          </>
        }
      />
      {board.data ? (
        <PipelineBoard
          columns={board.data.stages}
          onMove={async (id, _from, to) => {
            try {
              await api(`/leads/${id}`, { method: 'PATCH', body: { stage: to } });
              toast.success(`Moved to ${STAGE_LABEL[to]}`);
            } catch (err) {
              toast.error(errorMessage(err));
              throw err;
            } finally {
              invalidate(id);
            }
          }}
        />
      ) : (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-96 w-64 shrink-0" />
          ))}
        </div>
      )}
    </>
  );
}
