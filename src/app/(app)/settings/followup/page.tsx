'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquareText, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { RoleGate } from '@/components/auth/require-auth';
import { PageHeader } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import { CHANNEL_LABEL, formatDelay, useSequences, type Sequence } from '@/lib/followup';
import { CHANNELS, PLACEHOLDERS, sequenceSchema, TIERS, type Channel, type FollowupSettings, type SequenceStep, type Tier } from '@/lib/shared';
import { cn } from '@/lib/utils';

type Settings = FollowupSettings & { messagingProvider: 'mock' | 'twilio'; bookingProvider: 'native' | 'calcom' };

function SettingsCard() {
  const { atLeast } = useAuth();
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: ['followup-settings'], queryFn: () => api<Settings>('/followup/settings') });
  const [draft, setDraft] = useState<FollowupSettings | null>(null);
  useEffect(() => {
    if (settings.data) {
      const { enabled, sendFrom, sendUntil, autoReplyBooking, companyName } = settings.data;
      setDraft({ enabled, sendFrom, sendUntil, autoReplyBooking, companyName });
    }
  }, [settings.data]);
  const save = useMutation({
    mutationFn: (v: FollowupSettings) => api('/followup/settings', { method: 'PATCH', body: v }),
    onSuccess: () => {
      toast.success('Follow-up settings saved');
      void qc.invalidateQueries({ queryKey: ['followup-settings'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (!settings.data || !draft) return <Skeleton className="h-56" />;
  const s = settings.data;
  const readOnly = !atLeast('ADMIN');
  return (
    <Card>
      <CardHeader>
        <CardTitle>Settings</CardTitle>
        <CardDescription>
          Texts via <Badge variant="secondary">{s.messagingProvider === 'twilio' ? 'Twilio' : 'Demo provider'}</Badge> · bookings via{' '}
          <Badge variant="secondary">{s.bookingProvider === 'calcom' ? 'Cal.com' : 'built-in page'}</Badge>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(draft);
          }}
        >
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={draft.enabled} disabled={readOnly} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} />
            Follow up automatically when a lead is assigned
          </label>
          <Field label="Company name in messages" htmlFor="companyName" className="sm:col-span-2">
            <Input id="companyName" value={draft.companyName} disabled={readOnly} onChange={(e) => setDraft({ ...draft, companyName: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 items-start gap-3 sm:col-span-2">
            <Field label="Send from" htmlFor="sendFrom" hint="Lead's local time">
              <Input id="sendFrom" type="time" value={draft.sendFrom} disabled={readOnly} onChange={(e) => setDraft({ ...draft, sendFrom: e.target.value })} />
            </Field>
            <Field label="Send until" htmlFor="sendUntil">
              <Input id="sendUntil" type="time" value={draft.sendUntil} disabled={readOnly} onChange={(e) => setDraft({ ...draft, sendUntil: e.target.value })} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={draft.autoReplyBooking} disabled={readOnly} onChange={(e) => setDraft({ ...draft, autoReplyBooking: e.target.checked })} />
            When a lead asks for a call, reply with their booking link
          </label>
          {!readOnly && (
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" loading={save.isPending}>
                Save settings
              </Button>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

const EMPTY_STEP: SequenceStep = { delayMinutes: 0, mode: 'ai', text: 'Hi {firstName}, {repName} from {company} here. Happy to help on a short call: {bookingLink}' };
const DELAYS = [0, 60, 240, 1440, 2880, 4320, 7200, 10080];

function SequenceDialog({ sequence, trigger }: { sequence?: Sequence; trigger: React.ReactNode }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<Channel>('SMS');
  const [tiers, setTiers] = useState<Tier[]>(['HOT', 'WARM']);
  const [steps, setSteps] = useState<SequenceStep[]>([EMPTY_STEP]);
  const [error, setError] = useState<string | null>(null);
  const reset = () => {
    setName(sequence?.name ?? '');
    setChannel(sequence?.channel ?? 'SMS');
    setTiers(sequence?.tiers ?? ['HOT', 'WARM']);
    setSteps(sequence?.steps ?? [EMPTY_STEP]);
    setError(null);
  };
  const save = useMutation({
    mutationFn: (body: unknown) => (sequence ? api(`/sequences/${sequence.id}`, { method: 'PATCH', body }) : api('/sequences', { body })),
    onSuccess: () => {
      toast.success(sequence ? 'Sequence saved' : 'Sequence created');
      void qc.invalidateQueries({ queryKey: ['sequences'] });
      setOpen(false);
    },
    onError: (e) => setError(e instanceof ApiError ? Object.values(e.fieldErrors)[0] ?? e.message : errorMessage(e)),
  });
  const setStep = (i: number, patch: Partial<SequenceStep>) => setSteps(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) reset();
        setOpen(o);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={sequence ? `Edit ${sequence.name}` : 'New sequence'} description={`Placeholders: ${PLACEHOLDERS.map((p) => `{${p}}`).join(' ')}`} className="max-w-2xl">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const body = { name, channel, tiers, steps, enabled: sequence?.enabled ?? true };
            const parsed = sequenceSchema.safeParse(body);
            if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Invalid sequence');
            save.mutate(parsed.data);
          }}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Name" htmlFor="seq-name" className="sm:col-span-2">
              <Input id="seq-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <Field label="Channel" htmlFor="seq-channel">
              <NativeSelect id="seq-channel" value={channel} onChange={(e) => setChannel(e.target.value as Channel)}>
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {CHANNEL_LABEL[c]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <fieldset className="flex items-center gap-3 text-sm">
            <legend className="sr-only">Tiers</legend>
            <span className="text-muted-foreground">Leads scored</span>
            {TIERS.map((t) => (
              <label key={t} className="flex items-center gap-1.5">
                <input type="checkbox" checked={tiers.includes(t)} onChange={(e) => setTiers(e.target.checked ? [...tiers, t] : tiers.filter((x) => x !== t))} />
                {t}
              </label>
            ))}
          </fieldset>
          <ol className="space-y-3">
            {steps.map((s, i) => (
              <li key={i} className="space-y-2 rounded-lg border p-3" data-testid="step-editor">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">Step {i + 1}</span>
                  <NativeSelect aria-label={`Step ${i + 1} delay`} className="h-8 w-40 text-xs" value={s.delayMinutes} onChange={(e) => setStep(i, { delayMinutes: Number(e.target.value) })}>
                    {[...new Set([...DELAYS, s.delayMinutes])].sort((a, b) => a - b).map((d) => (
                      <option key={d} value={d}>
                        {i === 0 ? formatDelay(d).replace(' later', ' after routing') : formatDelay(d)}
                      </option>
                    ))}
                  </NativeSelect>
                  <NativeSelect aria-label={`Step ${i + 1} mode`} className="h-8 w-44 text-xs" value={s.mode} onChange={(e) => setStep(i, { mode: e.target.value as SequenceStep['mode'] })}>
                    <option value="ai">AI-personalised</option>
                    <option value="template">Fixed template</option>
                  </NativeSelect>
                  {steps.length > 1 && (
                    <Button type="button" variant="ghost" size="sm" className="ml-auto" aria-label={`Remove step ${i + 1}`} onClick={() => setSteps(steps.filter((_, j) => j !== i))}>
                      <Trash2 />
                    </Button>
                  )}
                </div>
                <Textarea aria-label={`Step ${i + 1} text`} rows={2} value={s.text} onChange={(e) => setStep(i, { text: e.target.value })} />
                <p className="text-xs text-muted-foreground">{s.mode === 'ai' ? 'The AI rewrites this for the lead (checked for length, link and prices); this text is the fallback.' : 'Sent as written, with placeholders filled in.'}</p>
                {channel === 'WHATSAPP' && (
                  <Input aria-label={`Step ${i + 1} WhatsApp template`} placeholder="WhatsApp template ContentSid (HX…), needed outside the 24-hour window" value={s.whatsappContentSid ?? ''} onChange={(e) => setStep(i, { whatsappContentSid: e.target.value || undefined })} />
                )}
              </li>
            ))}
          </ol>
          {steps.length < 8 && (
            <Button type="button" variant="outline" size="sm" onClick={() => setSteps([...steps, { delayMinutes: 1440, mode: 'template', text: 'Hi {firstName}, just checking in. Pick a time here: {bookingLink}' }])}>
              <Plus /> Add step
            </Button>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              Save sequence
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SequenceRow({ s, admin }: { s: Sequence; admin: boolean }) {
  const qc = useQueryClient();
  const toggle = useMutation({
    mutationFn: (enabled: boolean) => api(`/sequences/${s.id}`, { method: 'PATCH', body: { enabled } }),
    onSuccess: (_d, enabled) => toast.success(enabled ? `${s.name} turned on` : `${s.name} turned off`),
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => qc.invalidateQueries({ queryKey: ['sequences'] }),
  });
  const pct = (n: number) => (s.stats.enrolled ? `${Math.round((n / s.stats.enrolled) * 100)}%` : '—');
  return (
    <li className="space-y-3 rounded-lg border p-4" data-testid="sequence-row">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{s.name}</span>
        <Badge variant="secondary">{CHANNEL_LABEL[s.channel]}</Badge>
        {s.tiers.map((t) => (
          <Badge key={t} variant="outline">
            {t}
          </Badge>
        ))}
        {!s.enabled && <Badge variant="warning">Off</Badge>}
        {admin && (
          <div className="ml-auto flex gap-2">
            <Button variant="outline" size="sm" loading={toggle.isPending} onClick={() => toggle.mutate(!s.enabled)}>
              {s.enabled ? 'Turn off' : 'Turn on'}
            </Button>
            <SequenceDialog sequence={s} trigger={<Button variant="outline" size="sm" aria-label={`Edit ${s.name}`}>Edit</Button>} />
            {s.stats.enrolled === 0 && (
              <ConfirmDialog
                trigger={
                  <Button variant="ghost" size="sm" aria-label={`Delete ${s.name}`}>
                    <Trash2 />
                  </Button>
                }
                title={`Delete ${s.name}?`}
                description="This sequence has never been used, so nothing else changes."
                confirmLabel="Delete"
                onConfirm={async () => {
                  await api(`/sequences/${s.id}`, { method: 'DELETE' }).catch((e: unknown) => toast.error(errorMessage(e)));
                  await qc.invalidateQueries({ queryKey: ['sequences'] });
                }}
              />
            )}
          </div>
        )}
      </div>
      <ol className="flex flex-wrap gap-2 text-xs">
        {s.steps.map((st, i) => (
          <li key={i} className={cn('max-w-xs rounded-md bg-muted/50 px-2.5 py-1.5', st.mode === 'ai' && 'ring-1 ring-primary/30')}>
            <span className="font-medium">
              {i + 1}. {formatDelay(st.delayMinutes)} · {st.mode === 'ai' ? 'AI' : 'template'}
            </span>
            <span className="mt-0.5 line-clamp-2 block text-muted-foreground">{st.text}</span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">
        {s.stats.enrolled} enrolled · {s.stats.active} active · replied {pct(s.stats.replied)} · booked {pct(s.stats.booked)}
      </p>
    </li>
  );
}

function FollowupSettingsPage() {
  const { atLeast } = useAuth();
  const sequences = useSequences();
  const admin = atLeast('ADMIN');
  return (
    <>
      <PageHeader
        title="Follow-up"
        description="Text new leads within seconds, keep following up until they reply, and let them book a call."
        actions={
          admin && (
            <SequenceDialog
              trigger={
                <Button>
                  <Plus /> New sequence
                </Button>
              }
            />
          )
        }
      />
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Sequences</CardTitle>
            <CardDescription>A newly assigned lead with a phone number and consent joins the first sequence that is on and matches its tier. Any reply stops it.</CardDescription>
          </CardHeader>
          <CardContent>
            {sequences.isPending ? (
              <Skeleton className="h-40" />
            ) : sequences.data?.length ? (
              <ul className="space-y-3">
                {sequences.data.map((s) => (
                  <SequenceRow key={s.id} s={s} admin={admin} />
                ))}
              </ul>
            ) : (
              <EmptyState icon={MessageSquareText} title="No sequences yet" description="Create one to start following up automatically." />
            )}
          </CardContent>
        </Card>
        <div className="lg:col-span-2">
          <SettingsCard />
        </div>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <RoleGate role="MANAGER">
      <FollowupSettingsPage />
    </RoleGate>
  );
}
