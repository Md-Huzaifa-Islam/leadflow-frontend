import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { Channel, EnrollmentStatus, Intent, SequenceStep, Tier } from './shared';

export interface ConversationMessage {
  id: string;
  direction: 'OUTBOUND' | 'INBOUND';
  channel: Channel;
  body: string;
  status: 'QUEUED' | 'SENT' | 'DELIVERED' | 'FAILED' | 'RECEIVED';
  author: 'ai' | 'template' | 'system' | 'rep' | 'lead';
  intent: Intent | null;
  error: string | null;
  stepIndex: number | null;
  aiFallback: boolean;
  createdAt: string;
  sentAt: string | null;
  deliveredAt: string | null;
}

export interface Conversation {
  lead: {
    id: string;
    phone: string | null;
    phoneE164: string | null;
    messagingConsent: boolean;
    optedOutAt: string | null;
    lastInboundAt: string | null;
    whatsappWindowOpen: boolean;
    canMessage: boolean;
    blocker: string | null;
  };
  channel: Channel;
  provider: 'mock' | 'twilio';
  enrollment: {
    id: string;
    status: EnrollmentStatus;
    currentStep: number;
    totalSteps: number;
    nextRunAt: string | null;
    stopReason: string | null;
    createdAt: string;
    endedAt: string | null;
    sequence: { id: string; name: string; channel: Channel };
    bookingLink: string;
  } | null;
  messages: ConversationMessage[];
  meetings: Array<{ id: string; startsAt: string; endsAt: string; status: 'BOOKED' | 'CANCELLED'; provider: string; rep: { id: string; name: string } }>;
}

export interface Sequence {
  id: string;
  name: string;
  channel: Channel;
  tiers: Tier[];
  steps: SequenceStep[];
  enabled: boolean;
  stats: { enrolled: number; active: number; replied: number; booked: number };
}

export interface FollowupStats {
  days: number;
  enrolled: number;
  active: number;
  replied: number;
  booked: number;
  optedOut: number;
  failed: number;
  meetings: number;
  replyRate: number;
  bookingRate: number;
  speedToLeadSeconds: { p50: number | null; p90: number | null };
}

export interface BookingPage {
  firstName: string | null;
  repName: string | null;
  provider: 'native' | 'calcom';
  slotMinutes: number;
  booked: { startsAt: string; endsAt: string } | null;
  slots: string[];
  timezone: string | null;
  redirectUrl: string | null;
  unavailable?: string;
}

/** Nested under ['lead', id] so every lead refresh (live events, mutations) refreshes it too. */
export const useConversation = (leadId: string) =>
  useQuery({
    queryKey: ['lead', leadId, 'conversation'],
    queryFn: () => api<Conversation>(`/leads/${leadId}/conversation`),
    refetchInterval: (q) => (q.state.data?.enrollment?.status === 'ACTIVE' ? 10_000 : false),
  });

export const useSequences = () => useQuery({ queryKey: ['sequences'], queryFn: () => api<Sequence[]>('/sequences') });

export const useFollowupStats = (days: number) =>
  useQuery({ queryKey: ['followup-stats', days], queryFn: () => api<FollowupStats>('/followup/stats', { query: { days } }), refetchInterval: 30_000 });

export const ENROLLMENT_LABEL: Record<EnrollmentStatus, string> = {
  ACTIVE: 'Following up',
  REPLIED: 'Replied',
  BOOKED: 'Call booked',
  COMPLETED: 'All steps sent',
  STOPPED: 'Stopped',
  OPTED_OUT: 'Opted out',
  FAILED: 'Failed',
};

export const ENROLLMENT_VARIANT: Record<EnrollmentStatus, 'default' | 'secondary' | 'success' | 'warning' | 'destructive'> = {
  ACTIVE: 'default',
  REPLIED: 'success',
  BOOKED: 'success',
  COMPLETED: 'secondary',
  STOPPED: 'secondary',
  OPTED_OUT: 'destructive',
  FAILED: 'destructive',
};

export const INTENT_LABEL: Record<Intent, string> = {
  meeting: 'Wants a call',
  question: 'Question',
  not_interested: 'Not interested',
  opt_out: 'Opt-out',
  other: 'Other',
};

export const CHANNEL_LABEL: Record<Channel, string> = { SMS: 'SMS', WHATSAPP: 'WhatsApp' };

/** "2 h" / "1 day" / "3 days" for a step delay. */
export function formatDelay(minutes: number) {
  if (minutes === 0) return 'Right away';
  if (minutes % 1440 === 0) return `${minutes / 1440} day${minutes === 1440 ? '' : 's'} later`;
  if (minutes % 60 === 0) return `${minutes / 60} h later`;
  return `${minutes} min later`;
}

/** Seconds → "8 s", "2 min", "1.5 h". */
export function formatSeconds(s: number | null) {
  if (s === null) return '—';
  if (s < 90) return `${Math.round(s)} s`;
  if (s < 5400) return `${Math.round(s / 60)} min`;
  return `${(s / 3600).toFixed(1)} h`;
}

/** Group booking slots by local day for the picker. */
export function groupSlotsByDay(slots: string[], timeZone?: string) {
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone });
  const groups = new Map<string, string[]>();
  for (const s of slots) {
    const key = day.format(new Date(s));
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.entries()].map(([label, items]) => ({ label, slots: items }));
}
