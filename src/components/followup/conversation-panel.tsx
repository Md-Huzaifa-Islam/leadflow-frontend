'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  CalendarCheck,
  CircleStop,
  FlaskConical,
  MessageSquareText,
  Play,
  Send,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CopyButton } from '@/components/copy-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { timeAgo } from '@/lib/display';
import {
  CHANNEL_LABEL,
  ENROLLMENT_LABEL,
  ENROLLMENT_VARIANT,
  INTENT_LABEL,
  useConversation,
  type Conversation,
  type ConversationMessage,
} from '@/lib/followup';
import { cn, formatDateTime } from '@/lib/utils';

const AUTHOR: Record<ConversationMessage['author'], string> = {
  ai: 'AI',
  template: 'Template',
  system: 'Auto-reply',
  rep: 'Rep',
  lead: 'Lead',
};

function Bubble({ m }: { m: ConversationMessage }) {
  const inbound = m.direction === 'INBOUND';
  return (
    <li
      className={cn('flex flex-col gap-1', inbound ? 'items-start' : 'items-end')}
      data-testid="message"
      data-direction={m.direction}
    >
      <div
        className={cn(
          'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm',
          inbound ? 'rounded-bl-sm bg-muted' : 'rounded-br-sm bg-primary text-primary-foreground',
          m.status === 'FAILED' && 'bg-destructive/12 text-destructive',
        )}
      >
        {m.body}
      </div>
      <p className="flex flex-wrap items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
        <span title={formatDateTime(m.createdAt)}>{timeAgo(m.createdAt)}</span>
        <span>· {AUTHOR[m.author]}</span>
        {m.stepIndex !== null && <span>· step {m.stepIndex + 1}</span>}
        {m.aiFallback && (
          <span title="The AI text failed validation twice, so the step's template was sent">
            · template fallback
          </span>
        )}
        {!inbound && (
          <span>· {m.status === 'DELIVERED' ? 'delivered' : m.status.toLowerCase()}</span>
        )}
        {m.intent && (
          <Badge
            variant={
              m.intent === 'meeting'
                ? 'success'
                : m.intent === 'opt_out'
                  ? 'destructive'
                  : 'secondary'
            }
          >
            {INTENT_LABEL[m.intent]}
          </Badge>
        )}
        {m.error && <span className="text-destructive">· {m.error}</span>}
      </p>
    </li>
  );
}

function Status({ c }: { c: Conversation }) {
  const e = c.enrollment;
  if (!e)
    return (
      <p className="text-sm text-muted-foreground">
        {c.lead.blocker ?? 'Not enrolled in a sequence.'}
      </p>
    );
  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm" data-testid="enrollment">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={ENROLLMENT_VARIANT[e.status]}>{ENROLLMENT_LABEL[e.status]}</Badge>
        <span className="font-medium">{e.sequence.name}</span>
        <span className="text-muted-foreground">
          · {CHANNEL_LABEL[e.sequence.channel]} · {Math.min(e.currentStep, e.totalSteps)} of{' '}
          {e.totalSteps} steps sent
        </span>
      </div>
      {e.status === 'ACTIVE' && e.nextRunAt && (
        <p className="text-xs text-muted-foreground">Next message {formatDateTime(e.nextRunAt)}</p>
      )}
      {e.stopReason && e.status !== 'ACTIVE' && e.stopReason !== ENROLLMENT_LABEL[e.status] && (
        <p className="text-xs text-muted-foreground">{e.stopReason}</p>
      )}
      <div className="flex items-center gap-1 text-xs">
        <span className="text-muted-foreground">Booking link</span>
        <code className="truncate rounded bg-card px-1.5 py-0.5">{e.bookingLink}</code>
        <CopyButton value={e.bookingLink} />
      </div>
    </div>
  );
}

/** Toasts the outcome and refreshes the lead (and with it the conversation). */
function useFollowupMutation<V>(leadId: string, fn: (v: V) => Promise<unknown>, success: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => toast.success(success),
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => qc.invalidateQueries({ queryKey: ['lead', leadId] }),
  });
}

export function ConversationPanel({ leadId }: { leadId: string }) {
  const conv = useConversation(leadId);
  const [body, setBody] = useState('');
  const [simulate, setSimulate] = useState('');
  const listRef = useRef<HTMLOListElement>(null);
  const count = conv.data?.messages.length ?? 0;
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [count]);

  const send = useFollowupMutation(
    leadId,
    (text: string) => api(`/leads/${leadId}/messages`, { body: { body: text } }),
    'Message sent',
  );
  const reply = useFollowupMutation(
    leadId,
    (text: string) => api(`/leads/${leadId}/messages/simulate-inbound`, { body: { body: text } }),
    'Reply received',
  );
  const start = useFollowupMutation(
    leadId,
    () => api(`/leads/${leadId}/followup`, { body: {} }),
    'Follow-up started',
  );
  const stop = useFollowupMutation(
    leadId,
    () => api(`/leads/${leadId}/followup`, { method: 'DELETE' }),
    'Follow-up stopped',
  );

  if (conv.isPending) return <Skeleton className="h-64" />;
  if (!conv.data) return null;
  const c = conv.data;
  const active = c.enrollment?.status === 'ACTIVE';
  const waClosed = c.channel === 'WHATSAPP' && !c.lead.whatsappWindowOpen;
  const upcoming = c.meetings.filter(
    (m) => m.status === 'BOOKED' && new Date(m.endsAt).getTime() > Date.now(),
  );

  return (
    <Card data-testid="conversation">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            <MessageSquareText className="size-4" aria-hidden /> Follow-up
          </CardTitle>
          <CardDescription>
            {CHANNEL_LABEL[c.channel]} to {c.lead.phoneE164 ?? c.lead.phone ?? 'no number'}
            {c.provider === 'mock' && ' · demo provider (no real texts)'}
          </CardDescription>
        </div>
        {active ? (
          <ConfirmDialog
            trigger={
              <Button variant="outline" size="sm">
                <CircleStop /> Stop
              </Button>
            }
            title="Stop the follow-up?"
            description="No more automatic messages go to this lead. You can still reply yourself."
            confirmLabel="Stop follow-up"
            onConfirm={() => stop.mutateAsync(undefined)}
          />
        ) : (
          c.lead.canMessage &&
          c.enrollment?.status !== 'BOOKED' && (
            <Button
              variant="outline"
              size="sm"
              loading={start.isPending}
              onClick={() => start.mutate(undefined)}
            >
              <Play /> {c.enrollment ? 'Restart' : 'Start'} follow-up
            </Button>
          )
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <Status c={c} />
        {upcoming.map((m) => (
          <p
            key={m.id}
            className="flex items-center gap-2 rounded-lg border border-success/40 bg-success/10 p-3 text-sm"
            data-testid="meeting"
          >
            <CalendarCheck className="size-4 text-success" aria-hidden />
            Call with {m.rep.name} on {formatDateTime(m.startsAt)}
            {m.provider === 'calcom' && <Badge variant="secondary">Cal.com</Badge>}
          </p>
        ))}
        {c.messages.length ? (
          <ol
            ref={listRef}
            className="max-h-96 space-y-3 overflow-y-auto pr-1"
            aria-label="Messages"
          >
            {c.messages.map((m) => (
              <Bubble key={m.id} m={m} />
            ))}
          </ol>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Bot className="size-4" aria-hidden /> No messages yet.
          </p>
        )}
        {c.lead.canMessage ? (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (body.trim()) send.mutate(body.trim(), { onSuccess: () => setBody('') });
            }}
          >
            <Textarea
              aria-label="Reply to lead"
              rows={2}
              value={body}
              disabled={waClosed}
              placeholder={
                waClosed
                  ? 'WhatsApp only allows templates until the lead writes back (24-hour window).'
                  : `Write ${c.channel === 'SMS' ? 'an SMS' : 'a WhatsApp message'}… (stops the automatic sequence)`
              }
              onChange={(e) => setBody(e.target.value)}
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                loading={send.isPending}
                disabled={!body.trim() || waClosed}
              >
                <Send /> Send
              </Button>
            </div>
          </form>
        ) : (
          c.lead.blocker && (
            <p className="rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
              {c.lead.blocker}: messaging is off for this lead.
            </p>
          )
        )}
        {c.provider === 'mock' && !c.lead.optedOutAt && c.lead.phoneE164 && (
          <form
            className="flex gap-2 rounded-lg border border-dashed p-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (simulate.trim())
                reply.mutate(simulate.trim(), { onSuccess: () => setSimulate('') });
            }}
          >
            <FlaskConical className="mt-2 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              aria-label="Simulated lead reply"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              placeholder="Demo: reply as the lead (try “Can we talk Thursday?” or “STOP”)"
              value={simulate}
              onChange={(e) => setSimulate(e.target.value)}
            />
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              loading={reply.isPending}
              disabled={!simulate.trim()}
            >
              Simulate reply
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
