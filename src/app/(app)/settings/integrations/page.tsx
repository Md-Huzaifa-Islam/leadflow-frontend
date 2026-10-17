'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw, Send, Trash2, Webhook } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { RoleGate } from '@/components/auth/require-auth';
import { useAuth } from '@/components/auth/auth-provider';
import { CopyButton } from '@/components/copy-button';
import { PageHeader } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import { timeAgo } from '@/lib/display';
import { WEBHOOK_EVENTS } from '@/lib/shared';
import type { CrmSyncLog, WebhookDelivery, WebhookEndpoint } from '@/lib/types';

interface CrmStatus {
  provider: 'mock' | 'hubspot';
  enabled: boolean;
  pullIntervalMinutes: number;
  lastPullAt: string | null;
  failuresLast24h: number;
  syncedLeads: number;
}

function CrmCard() {
  const { atLeast } = useAuth();
  const qc = useQueryClient();
  const status = useQuery({ queryKey: ['crm-status'], queryFn: () => api<CrmStatus>('/crm/status'), refetchInterval: 10_000 });
  const logs = useQuery({ queryKey: ['crm-logs'], queryFn: () => api<CrmSyncLog[]>('/crm/sync-logs', { query: { limit: 25 } }), refetchInterval: 10_000 });
  const pull = useMutation({
    mutationFn: () => api('/crm/pull', { method: 'POST' }),
    onSuccess: () => {
      toast.success('Pull queued');
      setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ['crm-status'] });
        void qc.invalidateQueries({ queryKey: ['crm-logs'] });
      }, 1500);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const s = status.data;
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>HubSpot sync</CardTitle>
          <CardDescription>
            Leads are pushed as contacts when assigned or changed; stage changes made in HubSpot are pulled every {s?.pullIntervalMinutes ?? 10} min.
          </CardDescription>
        </div>
        {atLeast('ADMIN') && (
          <Button variant="outline" size="sm" onClick={() => pull.mutate()} loading={pull.isPending}>
            <RefreshCw /> Pull now
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {s ? (
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">Provider</dt>
              <dd className="font-medium">
                {s.provider === 'mock' ? (
                  <Link href="/mock-hubspot" className="text-primary hover:underline">
                    Mock HubSpot
                  </Link>
                ) : (
                  'HubSpot'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Synced leads</dt>
              <dd className="font-medium tabular-nums">{s.syncedLeads}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Last pull</dt>
              <dd className="font-medium">{s.lastPullAt ? timeAgo(s.lastPullAt) : 'Never'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Failures (24 h)</dt>
              <dd className={s.failuresLast24h ? 'font-medium text-destructive' : 'font-medium'}>{s.failuresLast24h}</dd>
            </div>
          </dl>
        ) : (
          <Skeleton className="h-12" />
        )}
        <div className="max-h-72 overflow-y-auto rounded-md border">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-muted text-left text-muted-foreground">
              <tr>
                <th className="px-2 py-1.5 font-medium">When</th>
                <th className="px-2 py-1.5 font-medium">Direction</th>
                <th className="px-2 py-1.5 font-medium">Lead</th>
                <th className="px-2 py-1.5 font-medium">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(logs.data ?? []).map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap px-2 py-1.5 text-muted-foreground">{timeAgo(l.createdAt)}</td>
                  <td className="px-2 py-1.5">{l.direction === 'PUSH' ? 'LeadFlow → CRM' : 'CRM → LeadFlow'}</td>
                  <td className="max-w-48 truncate px-2 py-1.5">{l.lead ? <Link href={`/leads/${l.lead.id}`} className="hover:underline">{l.lead.email}</Link> : '—'}</td>
                  <td className="px-2 py-1.5">
                    {l.status === 'SUCCESS' ? (
                      <span className="text-success">{l.direction === 'PULL' && l.detail.to ? `${String(l.detail.from)} → ${String(l.detail.to)}` : 'ok'}</span>
                    ) : (
                      <span className="text-destructive" title={l.error ?? ''}>
                        failed
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {logs.data?.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-2 py-4 text-center text-muted-foreground">
                    No sync activity yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function Deliveries({ endpoint }: { endpoint: WebhookEndpoint }) {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['deliveries', endpoint.id], queryFn: () => api<WebhookDelivery[]>(`/webhooks/${endpoint.id}/deliveries`), refetchInterval: 3000 });
  const redeliver = useMutation({
    mutationFn: (id: string) => api(`/webhooks/deliveries/${id}/redeliver`, { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['deliveries', endpoint.id] }),
  });
  if (!list.data) return <Skeleton className="h-24" />;
  if (!list.data.length) return <p className="text-xs text-muted-foreground">No deliveries yet.</p>;
  return (
    <div className="max-h-64 overflow-y-auto rounded-md border text-xs">
      <table className="w-full">
        <tbody className="divide-y">
          {list.data.map((d) => (
            <tr key={d.id}>
              <td className="whitespace-nowrap px-2 py-1.5 text-muted-foreground">{timeAgo(d.createdAt)}</td>
              <td className="px-2 py-1.5 font-mono">{d.event}</td>
              <td className="px-2 py-1.5">
                <Badge variant={d.status === 'SUCCESS' ? 'success' : d.status === 'FAILED' ? 'destructive' : 'warning'}>{d.status.toLowerCase()}</Badge>
              </td>
              <td className="px-2 py-1.5 tabular-nums text-muted-foreground">
                {d.attempts} {d.attempts === 1 ? 'attempt' : 'attempts'}
                {d.responseStatus ? ` · ${d.responseStatus}` : ''}
              </td>
              <td className="max-w-48 truncate px-2 py-1.5 text-destructive" title={d.lastError ?? ''}>
                {d.lastError}
              </td>
              <td className="px-2 py-1.5 text-right">
                {d.status === 'FAILED' && (
                  <Button variant="ghost" size="sm" className="h-6" onClick={() => redeliver.mutate(d.id)}>
                    Redeliver
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WebhooksCard() {
  const { atLeast } = useAuth();
  const isAdmin = atLeast('ADMIN');
  const qc = useQueryClient();
  const endpoints = useQuery({ queryKey: ['webhooks'], queryFn: () => api<WebhookEndpoint[]>('/webhooks'), enabled: isAdmin });
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState<string[]>(['lead.created', 'lead.assigned', 'lead.status_changed']);
  const [secret, setSecret] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: ['webhooks'] });
  const create = useMutation({
    mutationFn: () => api<WebhookEndpoint>('/webhooks', { body: { url, events } }),
    onSuccess: (ep) => {
      setAdding(false);
      setUrl('');
      setSecret(ep.secret ?? null);
      refresh();
    },
  });

  if (!isAdmin) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Outbound webhooks</CardTitle>
          <CardDescription>Only admins can manage webhook endpoints.</CardDescription>
        </CardHeader>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Outbound webhooks</CardTitle>
          <CardDescription>Signed with HMAC-SHA256 (X-LeadFlow-Signature) and retried with exponential backoff. See integrations/n8n in the backend repo for an example receiver.</CardDescription>
        </div>
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus /> Endpoint
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {!endpoints.data ? (
          <Skeleton className="h-24" />
        ) : endpoints.data.length === 0 ? (
          <EmptyState icon={Webhook} title="No endpoints" description="Send lead.created, lead.assigned and lead.status_changed to Slack, n8n, Zapier or your own service." />
        ) : (
          endpoints.data.map((ep) => (
            <div key={ep.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{ep.url}</span>
                {!ep.active && <Badge variant="outline">paused</Badge>}
                <label className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <input type="checkbox" className="size-3.5 accent-[var(--primary)]" checked={ep.active} onChange={() => api(`/webhooks/${ep.id}`, { method: 'PATCH', body: { active: !ep.active } }).then(refresh)} />
                  Active
                </label>
                <Button variant="ghost" size="sm" className="h-7" onClick={() => api(`/webhooks/${ep.id}/test`, { method: 'POST' }).then(() => toast.success('Test event queued')).then(() => setOpen(ep.id))}>
                  <Send /> Test
                </Button>
                <Button variant="ghost" size="sm" className="h-7" onClick={() => setOpen(open === ep.id ? null : ep.id)} aria-expanded={open === ep.id}>
                  Deliveries ({ep._count?.deliveries ?? 0})
                </Button>
                <ConfirmDialog
                  trigger={
                    <Button variant="ghost" size="icon" className="size-7" aria-label="Delete endpoint">
                      <Trash2 />
                    </Button>
                  }
                  title="Delete this endpoint?"
                  description="Pending retries stop and its delivery history is removed."
                  confirmLabel="Delete"
                  onConfirm={() => api(`/webhooks/${ep.id}`, { method: 'DELETE' }).then(refresh)}
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {ep.events.join(', ')} · secret {ep.secretHint}
              </p>
              {open === ep.id && (
                <div className="mt-2">
                  <Deliveries endpoint={ep} />
                </div>
              )}
            </div>
          ))
        )}
      </CardContent>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent title="Add webhook endpoint">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <Field label="URL" htmlFor="wh-url" error={create.error instanceof ApiError ? create.error.fieldErrors.url : undefined}>
              <Input id="wh-url" type="url" placeholder="https://hooks.example.com/leadflow" value={url} onChange={(e) => setUrl(e.target.value)} required />
            </Field>
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Events</legend>
              <div className="flex flex-wrap gap-3">
                {WEBHOOK_EVENTS.map((ev) => (
                  <label key={ev} className="inline-flex items-center gap-1.5 font-mono text-xs">
                    <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={events.includes(ev)} onChange={(e) => setEvents(e.target.checked ? [...events, ev] : events.filter((x) => x !== ev))} />
                    {ev}
                  </label>
                ))}
              </div>
            </fieldset>
            {create.error && !(create.error instanceof ApiError && create.error.fieldErrors.url) && <p className="text-sm text-destructive">{errorMessage(create.error)}</p>}
            <div className="flex justify-end">
              <Button type="submit" loading={create.isPending} disabled={!url || !events.length}>
                Add endpoint
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={!!secret} onOpenChange={(o) => !o && setSecret(null)}>
        <DialogContent title="Signing secret" description="Copy it now: it won't be shown again. Use it to verify X-LeadFlow-Signature.">
          <div className="space-y-3">
            <code className="block break-all rounded-md border bg-muted/40 p-3 font-mono text-xs">{secret}</code>
            <div className="flex justify-end">
              <CopyButton value={secret ?? ''} label="Copy secret" />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export default function Page() {
  return (
    <RoleGate role="MANAGER">
      <PageHeader title="Integrations" description="CRM sync and outbound webhooks." />
      <div className="grid gap-5 xl:grid-cols-2">
        <CrmCard />
        <WebhooksCard />
      </div>
    </RoleGate>
  );
}
