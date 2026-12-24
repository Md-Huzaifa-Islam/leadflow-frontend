'use client';

import { ArrowLeft, Building2, RefreshCw, UserRoundCog } from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { ScoreBadge, StatusBadge } from '@/components/leads/badges';
import { ConversationPanel } from '@/components/followup/conversation-panel';
import { Timeline } from '@/components/leads/timeline';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { NativeSelect, Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError } from '@/lib/api';
import { formatMs, leadName, STAGE_LABEL, STRATEGY_LABEL, timeAgo } from '@/lib/display';
import { useLead, useLeadMutation, useUsers } from '@/lib/queries';
import { STAGES, type Stage } from '@/lib/shared';
import type { LeadDetail } from '@/lib/types';
import { cn } from '@/lib/utils';

function Composer({ leadId }: { leadId: string }) {
  const [type, setType] = useState<'NOTE' | 'CALL' | 'EMAIL'>('NOTE');
  const [body, setBody] = useState('');
  const add = useLeadMutation((v: { type: string; body: string }) => api(`/leads/${leadId}/activities`, { body: v }), { success: 'Logged', leadId: () => leadId });
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (body.trim()) add.mutate({ type, body: body.trim() }, { onSuccess: () => setBody('') });
      }}
    >
      <div role="tablist" aria-label="Activity type" className="inline-flex rounded-md border bg-muted/40 p-0.5 text-xs">
        {(['NOTE', 'CALL', 'EMAIL'] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={type === t} onClick={() => setType(t)} className={cn('rounded px-2.5 py-1 text-muted-foreground', type === t && 'bg-card font-medium text-foreground shadow-xs')}>
            {t === 'NOTE' ? 'Note' : t === 'CALL' ? 'Log call' : 'Log email'}
          </button>
        ))}
      </div>
      <Textarea aria-label="Activity details" placeholder={type === 'NOTE' ? 'Add a note…' : 'What happened? (counts as first contact)'} value={body} onChange={(e) => setBody(e.target.value)} rows={2} />
      <div className="flex justify-end">
        <Button type="submit" size="sm" loading={add.isPending} disabled={!body.trim()}>
          Save
        </Button>
      </div>
    </form>
  );
}

function ReassignDialog({ lead }: { lead: LeadDetail }) {
  const [open, setOpen] = useState(false);
  const [userId, setUserId] = useState('auto');
  const users = useUsers();
  const reps = (users.data ?? []).filter((u) => u.role === 'REP' && u.active && u.id !== lead.owner?.id);
  const reassign = useLeadMutation(
    (v: { userId?: string }) => api<{ userName: string }>(`/leads/${lead.id}/reassign`, { body: v }),
    { success: 'Lead reassigned', leadId: () => lead.id },
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <UserRoundCog /> {lead.owner ? 'Reassign' : 'Assign'}
      </Button>
      <DialogContent title={lead.owner ? 'Reassign lead' : 'Assign lead'} description="Capacity limits apply to manual assignments too.">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            reassign.mutate({ userId: userId === 'auto' ? undefined : userId }, { onSuccess: () => setOpen(false) });
          }}
        >
          <NativeSelect aria-label="Rep" value={userId} onChange={(e) => setUserId(e.target.value)}>
            <option value="auto">Next eligible rep (routing rules)</option>
            {reps.map((r) => (
              <option key={r.id} value={r.id} disabled={r.openLeadCount >= r.maxOpenLeads}>
                {r.name} · {r.openLeadCount}/{r.maxOpenLeads} open{r.openLeadCount >= r.maxOpenLeads ? ' (full)' : ''}
              </option>
            ))}
          </NativeSelect>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={reassign.isPending}>
              {lead.owner ? 'Reassign' : 'Assign'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate text-right font-medium">{value ?? '—'}</dd>
    </div>
  );
}

function ScoreAttempts({ lead }: { lead: LeadDetail }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!lead.scoreAttempts.length) return <p className="text-sm text-muted-foreground">Not scored yet.</p>;
  return (
    <ol className="space-y-1.5">
      {lead.scoreAttempts.map((a) => (
        <li key={a.id} className="rounded-md border text-xs">
          <button type="button" className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left" aria-expanded={open === a.id} onClick={() => setOpen(open === a.id ? null : a.id)}>
            <span className={cn('size-2 rounded-full', a.valid ? 'bg-success' : 'bg-destructive')} aria-hidden />
            <span className="font-medium">#{a.attempt}</span>
            <span>{a.provider === 'rules' ? 'Rule-based fallback' : `${a.provider} · ${a.model}`}</span>
            <span className="ml-auto text-muted-foreground tabular-nums">
              {a.latencyMs} ms · {a.tokensIn}/{a.tokensOut} tok
            </span>
          </button>
          {open === a.id && (
            <div className="space-y-1.5 border-t bg-muted/30 px-2.5 py-2">
              <p>
                <span className="text-muted-foreground">Prompt</span> {a.promptVersion} · <span className={a.valid ? 'text-success' : 'text-destructive'}>{a.valid ? 'valid JSON' : 'invalid'}</span>
              </p>
              {a.error && <p className="text-destructive">{a.error}</p>}
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded bg-card p-2 font-mono text-[11px]">{a.rawOutput}</pre>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

export default function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { atLeast } = useAuth();
  const lead = useLead(id);
  const stage = useLeadMutation((s: Stage) => api(`/leads/${id}`, { method: 'PATCH', body: { stage: s } }), { success: (s) => `Moved to ${STAGE_LABEL[s]}`, leadId: () => id });
  const rescore = useLeadMutation(() => api(`/leads/${id}/rescore`, { method: 'POST' }), { success: 'Rescoring…', leadId: () => id });

  if (lead.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-96 lg:col-span-2" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }
  if (lead.error || !lead.data) {
    return <EmptyState icon={Building2} title="Lead not found" description={lead.error instanceof ApiError && lead.error.status === 404 ? 'It may belong to another rep.' : 'Could not load this lead.'} action={<Button asChild variant="outline"><Link href="/leads">Back to leads</Link></Button>} />;
  }
  const l = lead.data;
  const active = l.assignments.find((a) => a.active);

  return (
    <div className="space-y-5">
      <Link href="/leads" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Leads
      </Link>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{leadName(l)}</h1>
            <ScoreBadge score={l.score} tier={l.tier} reasons={l.scoreReasons} nextAction={l.nextAction} />
            <StatusBadge status={l.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {[l.title, l.companyName, l.email, l.phone].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect aria-label="Stage" className="h-8 w-36 text-xs" value={l.stage} disabled={stage.isPending} onChange={(e) => stage.mutate(e.target.value as Stage)}>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABEL[s]}
              </option>
            ))}
          </NativeSelect>
          {atLeast('MANAGER') && l.status !== 'CLOSED' && <ReassignDialog lead={l} />}
          <Button variant="outline" size="sm" onClick={() => rescore.mutate(undefined)} loading={rescore.isPending}>
            <RefreshCw /> Rescore
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Why {active ? active.user.name : 'nobody yet'}?</CardTitle>
              <CardDescription>Every routing decision is stored with the matched rule and a readable explanation.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {active ? (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-3" data-testid="assignment-explanation">
                  <div className="flex items-center gap-2 text-sm">
                    <Avatar name={active.user.name} className="size-6 text-[10px]" />
                    <span className="font-medium">{active.user.name}</span>
                    {active.strategy && <Badge variant="secondary">{STRATEGY_LABEL[active.strategy]}</Badge>}
                    <span className="ml-auto text-xs text-muted-foreground">assigned {formatMs(active.latencyMs)} after intake</span>
                  </div>
                  <p className="mt-2 text-sm">{active.explanation}</p>
                </div>
              ) : (
                <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">{l.unassignedReason ?? (l.status === 'NEW' ? 'Still being enriched and scored…' : 'Not assigned.')}</p>
              )}
              {l.assignments.filter((a) => !a.active).length > 0 && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-muted-foreground">Previous assignments ({l.assignments.filter((a) => !a.active).length})</summary>
                  <ul className="mt-2 space-y-1.5">
                    {l.assignments.filter((a) => !a.active).map((a) => (
                      <li key={a.id} className="rounded-md bg-muted/40 px-2.5 py-1.5 text-xs">
                        <span className="font-medium">{a.user.name}</span> · {timeAgo(a.createdAt)} — {a.explanation}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </CardContent>
          </Card>
          <ConversationPanel leadId={l.id} />
          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <Composer leadId={l.id} />
              <Timeline activities={l.activities} />
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>AI score</CardTitle>
              <CardDescription>Strict JSON, repaired up to twice, then a rule-based fallback.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {l.scoreReasons?.length ? (
                <ul className="list-disc space-y-1 pl-4 text-sm">
                  {l.scoreReasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : null}
              {l.nextAction && <p className="rounded-md bg-accent px-2.5 py-2 text-sm text-accent-foreground">Next: {l.nextAction}</p>}
              <div>
                <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Attempts</p>
                <ScoreAttempts lead={l} />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Company</CardTitle>
              {l.websiteTitle && <CardDescription className="truncate">{l.websiteTitle}</CardDescription>}
            </CardHeader>
            <CardContent>
              <dl className="divide-y">
                <Fact label="Company" value={l.companyName} />
                <Fact label="Domain" value={l.domain} />
                <Fact label="Industry" value={l.industry} />
                <Fact label="Size" value={l.sizeBand} />
                <Fact label="Country" value={l.country} />
                <Fact label="Source" value={l.source} />
                <Fact label="First contact" value={l.firstContactedAt ? timeAgo(l.firstContactedAt) : 'Not yet'} />
                <Fact label="HubSpot" value={l.crmExternalId ? 'Synced' : 'Not synced'} />
              </dl>
            </CardContent>
          </Card>
          {l.message && (
            <Card>
              <CardHeader>
                <CardTitle>Message</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm">{l.message}</p>
              </CardContent>
            </Card>
          )}
          {l.correlationId && <p className="px-1 font-mono text-[11px] text-muted-foreground">correlation {l.correlationId}</p>}
        </div>
      </div>
    </div>
  );
}
