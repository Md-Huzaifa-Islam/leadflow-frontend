import { ArrowRightLeft, BellOff, CalendarCheck, CircleAlert, CircleDot, CircleStop, Cloud, GitMerge, Mail, MessageSquare, MessageSquareReply, Phone, Route, Send, Sparkles, UserCheck, Wand2, type LucideIcon } from 'lucide-react';
import { STAGE_LABEL, timeAgo } from '@/lib/display';
import type { Stage } from '@/lib/shared';
import type { Activity, ActivityType } from '@/lib/types';
import { cn } from '@/lib/utils';

const ICON: Record<ActivityType, { icon: LucideIcon; className: string }> = {
  CREATED: { icon: CircleDot, className: 'bg-secondary text-secondary-foreground' },
  DUPLICATE_MERGED: { icon: GitMerge, className: 'bg-violet-500/15 text-violet-700 dark:text-violet-300' },
  ENRICHED: { icon: Wand2, className: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  SCORED: { icon: Sparkles, className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  ASSIGNED: { icon: UserCheck, className: 'bg-success/15 text-success' },
  UNASSIGNED: { icon: CircleAlert, className: 'bg-warning/20 text-foreground' },
  REASSIGNED: { icon: ArrowRightLeft, className: 'bg-primary/15 text-primary' },
  SLA_BREACHED: { icon: CircleAlert, className: 'bg-destructive/15 text-destructive' },
  STAGE_CHANGED: { icon: Route, className: 'bg-primary/15 text-primary' },
  NOTE: { icon: MessageSquare, className: 'bg-secondary text-secondary-foreground' },
  CALL: { icon: Phone, className: 'bg-success/15 text-success' },
  EMAIL: { icon: Mail, className: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  CRM_SYNCED: { icon: Cloud, className: 'bg-secondary text-secondary-foreground' },
  MESSAGE_SENT: { icon: Send, className: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  MESSAGE_RECEIVED: { icon: MessageSquareReply, className: 'bg-success/15 text-success' },
  OPTED_OUT: { icon: BellOff, className: 'bg-destructive/15 text-destructive' },
  MEETING_BOOKED: { icon: CalendarCheck, className: 'bg-success/15 text-success' },
  FOLLOWUP_STOPPED: { icon: CircleStop, className: 'bg-secondary text-secondary-foreground' },
};

const CHANNEL_LABEL: Record<string, string> = { SMS: 'SMS', WHATSAPP: 'WhatsApp' };
const AUTHOR_LABEL: Record<string, string> = { ai: 'AI follow-up', template: 'Follow-up', system: 'Automatic reply', rep: 'Message' };

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v));

function describe(a: Activity): { title: string; body?: string } {
  const p = a.payload;
  switch (a.type) {
    case 'CREATED':
      return { title: `Lead received from ${str(p.source)}` };
    case 'DUPLICATE_MERGED':
      return { title: `Duplicate merged (matched on ${str(p.matchedOn)})`, body: Array.isArray(p.filled) && p.filled.length ? `Filled: ${p.filled.join(', ')}` : 'No new fields' };
    case 'ENRICHED':
      return { title: `Enriched via ${str(p.provider)}`, body: [p.companyName, p.industry, p.sizeBand, p.country].filter(Boolean).join(' · ') };
    case 'SCORED':
      return { title: `Scored ${str(p.score)} (${str(p.tier)})${p.fallback ? ' with the rule-based fallback' : ''}${p.rescore ? ' · rescore' : ''}`, body: p.attempts && Number(p.attempts) > 1 ? `${str(p.attempts)} attempts` : undefined };
    case 'ASSIGNED':
      return { title: `Assigned to ${str(p.repName)}`, body: str(p.explanation) };
    case 'REASSIGNED':
      return { title: `Reassigned to ${str(p.repName)}`, body: str(p.explanation) };
    case 'UNASSIGNED':
      return { title: 'Sent to the unassigned queue', body: str(p.reason) };
    case 'SLA_BREACHED':
      return { title: `SLA breached: ${str(p.ownerName)} didn't contact within ${str(p.minutes)} min` };
    case 'STAGE_CHANGED':
      return { title: `Stage ${STAGE_LABEL[p.from as Stage] ?? str(p.from)} → ${STAGE_LABEL[p.to as Stage] ?? str(p.to)}${p.via === 'crm' ? ' (from HubSpot)' : ''}` };
    case 'NOTE':
      return { title: 'Note', body: str(p.body) };
    case 'CALL':
      return { title: 'Call logged', body: str(p.body ?? p.note) };
    case 'EMAIL':
      return { title: 'Email logged', body: str(p.body) };
    case 'CRM_SYNCED':
      return { title: `Synced to ${p.provider === 'mock' ? 'mock HubSpot' : 'HubSpot'}`, body: `Contact ${str(p.externalId)}` };
    case 'MESSAGE_SENT':
      return { title: `${AUTHOR_LABEL[str(p.author)] ?? 'Message'} sent by ${CHANNEL_LABEL[str(p.channel)] ?? str(p.channel)}`, body: str(p.body) };
    case 'MESSAGE_RECEIVED':
      return { title: `Replied by ${CHANNEL_LABEL[str(p.channel)] ?? str(p.channel)}`, body: str(p.body) };
    case 'OPTED_OUT':
      return { title: 'Opted out of messages', body: str(p.body) };
    case 'MEETING_BOOKED':
      return { title: `Call booked${p.provider === 'calcom' ? ' on Cal.com' : ''}`, body: p.startsAt ? new Date(str(p.startsAt)).toLocaleString() : undefined };
    case 'FOLLOWUP_STOPPED':
      return { title: 'Follow-up stopped', body: str(p.reason) };
  }
}

export function Timeline({ activities }: { activities: Activity[] }) {
  return (
    <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-border">
      {activities.map((a) => {
        const { icon: Icon, className } = ICON[a.type];
        const { title, body } = describe(a);
        return (
          <li key={a.id} className="relative flex gap-3">
            <span className={cn('relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full ring-4 ring-card', className)}>
              <Icon className="size-3.5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm">
                <span className="font-medium">{title}</span>
                <span className="ml-2 text-xs text-muted-foreground" title={new Date(a.createdAt).toLocaleString()}>
                  {a.actor ? `${a.actor.name} · ` : ''}
                  {timeAgo(a.createdAt)}
                </span>
              </p>
              {body && <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-muted-foreground">{body}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
