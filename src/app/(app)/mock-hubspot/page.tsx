'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { RoleGate } from '@/components/auth/require-auth';
import { PageHeader } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { timeAgo } from '@/lib/display';
import type { MockContact } from '@/lib/types';

const LIFECYCLE = ['subscriber', 'lead', 'marketingqualifiedlead', 'salesqualifiedlead', 'opportunity', 'customer', 'evangelist', 'other'];
const LEAD_STATUS = ['', 'NEW', 'OPEN', 'IN_PROGRESS', 'OPEN_DEAL', 'UNQUALIFIED', 'ATTEMPTED_TO_CONTACT', 'CONNECTED', 'BAD_TIMING'];

/** A stand-in for HubSpot's contact list, backed by the mock CRM provider. */
function MockHubSpot() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const contacts = useQuery({ queryKey: ['mock-crm', q], queryFn: () => api<MockContact[]>('/mock-crm/contacts', { query: { q } }), refetchInterval: 5000 });
  const update = useMutation({
    mutationFn: (v: { id: string; lifecycleStage?: string; leadStatus?: string | null }) => api(`/mock-crm/contacts/${v.id}`, { method: 'PATCH', body: { lifecycleStage: v.lifecycleStage, leadStatus: v.leadStatus } }),
    onSuccess: () => {
      toast.success('Contact updated in "HubSpot". Pull now (or wait for the 10-minute sync) to apply it to the lead.');
      void qc.invalidateQueries({ queryKey: ['mock-crm'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const pull = useMutation({ mutationFn: () => api('/crm/pull', { method: 'POST' }), onSuccess: () => toast.success('Pull queued'), onError: (e) => toast.error(errorMessage(e)) });

  return (
    <div className="rounded-xl border-2 border-[#ff7a59]/40 p-4">
      <PageHeader
        title="Mock HubSpot · Contacts"
        description="What the mock CRM provider has received. Change a lifecycle stage here to see the pull direction update the lead."
        actions={
          <>
            <Input type="search" aria-label="Search contacts" placeholder="Search contacts" className="h-8 w-56" value={q} onChange={(e) => setQ(e.target.value)} />
            <Button size="sm" className="bg-[#ff7a59] text-white hover:bg-[#ff7a59]/90" onClick={() => pull.mutate()} loading={pull.isPending}>
              Sync to LeadFlow now
            </Button>
          </>
        }
      />
      <div className="overflow-x-auto rounded-lg border bg-card">
        {!contacts.data ? (
          <Skeleton className="m-3 h-64" />
        ) : (
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Contact</th>
                <th className="px-3 py-2 font-medium">Company</th>
                <th className="px-3 py-2 font-medium">Contact owner</th>
                <th className="px-3 py-2 font-medium">Score</th>
                <th className="px-3 py-2 font-medium">Lifecycle stage</th>
                <th className="px-3 py-2 font-medium">Lead status</th>
                <th className="px-3 py-2 font-medium">Last modified</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {contacts.data.map((c) => (
                <tr key={c.id} data-testid="crm-contact">
                  <td className="px-3 py-1.5">
                    <span className="block font-medium">{[c.firstName, c.lastName].filter(Boolean).join(' ') || '—'}</span>
                    <span className="block text-xs text-muted-foreground">{c.email}</span>
                  </td>
                  <td className="px-3 py-1.5">{c.company ?? '—'}</td>
                  <td className="px-3 py-1.5 text-xs">{c.ownerEmail ?? '—'}</td>
                  <td className="px-3 py-1.5 tabular-nums">{c.leadScore ?? '—'}</td>
                  <td className="px-3 py-1.5">
                    <NativeSelect aria-label={`Lifecycle stage for ${c.email}`} className="h-7 w-48 text-xs" value={c.lifecycleStage} onChange={(e) => update.mutate({ id: c.id, lifecycleStage: e.target.value, leadStatus: e.target.value === 'other' ? 'UNQUALIFIED' : c.leadStatus })}>
                      {LIFECYCLE.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </NativeSelect>
                  </td>
                  <td className="px-3 py-1.5">
                    <NativeSelect aria-label={`Lead status for ${c.email}`} className="h-7 w-44 text-xs" value={c.leadStatus ?? ''} onChange={(e) => update.mutate({ id: c.id, leadStatus: e.target.value || null })}>
                      {LEAD_STATUS.map((s) => (
                        <option key={s} value={s}>
                          {s || '—'}
                        </option>
                      ))}
                    </NativeSelect>
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5 text-xs text-muted-foreground">{timeAgo(c.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <RoleGate role="MANAGER">
      <MockHubSpot />
    </RoleGate>
  );
}
