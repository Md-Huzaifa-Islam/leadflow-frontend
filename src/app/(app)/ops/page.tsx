'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { RoleGate } from '@/components/auth/require-auth';
import { PageHeader } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { timeAgo } from '@/lib/display';
import type { FailedJob, IntakeEvent, QueueStats } from '@/lib/types';
import { cn } from '@/lib/utils';

const COUNT_KEYS = ['waiting', 'active', 'delayed', 'failed', 'completed'] as const;

function Ops() {
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const stats = useQuery({ queryKey: ['ops', 'queues'], queryFn: () => api<QueueStats>('/ops/queues'), refetchInterval: 2000 });
  const failed = useQuery({ queryKey: ['ops', 'failed'], queryFn: () => api<FailedJob[]>('/ops/jobs/failed'), refetchInterval: 5000 });
  const events = useQuery({ queryKey: ['ops', 'events', status], queryFn: () => api<IntakeEvent[]>('/ops/intake-events', { query: { status } }), refetchInterval: 5000 });
  const refresh = () => void qc.invalidateQueries({ queryKey: ['ops'] });
  const retry = useMutation({
    mutationFn: (j: FailedJob) => api(`/ops/jobs/${encodeURIComponent(j.id)}/retry`, { body: { queue: j.queue } }),
    onSuccess: () => {
      toast.success('Job moved back to waiting');
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const replay = useMutation({
    mutationFn: (id: string) => api(`/ops/intake-events/${id}/replay`, { method: 'POST' }),
    onSuccess: () => {
      toast.success('Replay queued');
      setTimeout(refresh, 800);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader title="Ops" description={stats.data ? `${stats.data.workers.length} worker process${stats.data.workers.length === 1 ? '' : 'es'} online` : 'BullMQ queues, failed jobs and raw intake events'} />
      <div className="space-y-5">
        <div className="overflow-x-auto rounded-xl border bg-card">
          {!stats.data ? (
            <Skeleton className="m-3 h-40" />
          ) : (
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Queue</th>
                  {COUNT_KEYS.map((k) => (
                    <th key={k} className="px-3 py-2 text-right font-medium capitalize">
                      {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {stats.data.queues.map((q) => (
                  <tr key={q.name} data-testid={`queue-${q.name}`}>
                    <td className="px-3 py-2 font-mono text-xs">{q.name}</td>
                    {COUNT_KEYS.map((k) => (
                      <td key={k} className={cn('px-3 py-2 text-right tabular-nums', k === 'failed' && q.counts.failed > 0 && 'font-semibold text-destructive', q.counts[k] === 0 && 'text-muted-foreground')}>
                        {q.counts[k].toLocaleString()}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Failed jobs</CardTitle>
              <CardDescription>Jobs that used all their retries. Fix the cause, then retry.</CardDescription>
            </CardHeader>
            <CardContent>
              {!failed.data ? (
                <Skeleton className="h-32" />
              ) : failed.data.length === 0 ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="size-4 text-success" /> No failed jobs.
                </p>
              ) : (
                <ul className="divide-y">
                  {failed.data.map((j) => (
                    <li key={`${j.queue}-${j.id}`} className="flex items-start gap-3 py-2.5" data-testid="failed-job">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">
                          <span className="font-mono text-xs">{j.queue}</span> · {j.name}
                          <span className="ml-2 text-xs text-muted-foreground">
                            {j.attemptsMade} attempts · {j.failedAt ? timeAgo(j.failedAt) : ''}
                          </span>
                        </p>
                        <p className="mt-0.5 break-words text-xs text-destructive">{j.failedReason}</p>
                        {typeof j.data.leadId === 'string' && j.data.leadId.length === 36 && (
                          <Link href={`/leads/${j.data.leadId}`} className="text-xs text-primary hover:underline">
                            Open lead
                          </Link>
                        )}
                      </div>
                      <Button variant="outline" size="sm" onClick={() => retry.mutate(j)} loading={retry.isPending && retry.variables?.id === j.id}>
                        <RotateCcw /> Retry
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Intake events</CardTitle>
                <CardDescription>The last 50 raw submissions. Replay re-runs one with the source&apos;s current field map.</CardDescription>
              </div>
              <NativeSelect aria-label="Event status" className="h-8 w-32 text-xs" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All</option>
                <option value="FAILED">Failed</option>
                <option value="PROCESSED">Processed</option>
                <option value="DUPLICATE">Duplicate</option>
                <option value="RECEIVED">Received</option>
              </NativeSelect>
            </CardHeader>
            <CardContent>
              {!events.data ? (
                <Skeleton className="h-32" />
              ) : (
                <ul className="max-h-[32rem] divide-y overflow-y-auto">
                  {events.data.map((e) => (
                    <li key={e.id} className="flex items-start gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm">
                          <Badge variant={e.status === 'FAILED' ? 'destructive' : e.status === 'DUPLICATE' ? 'warning' : e.status === 'PROCESSED' ? 'success' : 'secondary'}>{e.status.toLowerCase()}</Badge>
                          <span className="font-mono text-xs">{e.source.key}</span>
                          <span className="text-xs text-muted-foreground">{timeAgo(e.createdAt)}</span>
                        </p>
                        {e.lead ? (
                          <Link href={`/leads/${e.lead.id}`} className="block truncate text-xs hover:underline">
                            {e.lead.email}
                          </Link>
                        ) : (
                          <p className="truncate font-mono text-[11px] text-muted-foreground">{JSON.stringify(e.rawPayload)}</p>
                        )}
                        {e.error && <p className="text-xs text-destructive">{e.error}</p>}
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => replay.mutate(e.id)} disabled={replay.isPending}>
                        Replay
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <RoleGate role="MANAGER">
      <Ops />
    </RoleGate>
  );
}
