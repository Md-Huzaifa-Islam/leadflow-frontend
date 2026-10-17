import type { LeadStatus, Stage, Strategy, Tier } from './shared';

export const STAGE_LABEL: Record<Stage, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  QUALIFIED: 'Qualified',
  PROPOSAL: 'Proposal',
  WON: 'Won',
  LOST: 'Lost',
};

export const STATUS_LABEL: Record<LeadStatus, string> = {
  NEW: 'Processing',
  UNASSIGNED: 'Unassigned',
  ASSIGNED: 'Open',
  CLOSED: 'Closed',
};

export const STRATEGY_LABEL: Record<Strategy, string> = {
  ROUND_ROBIN: 'Round robin',
  WEIGHTED: 'Weighted',
  LEAST_LOADED: 'Least loaded',
  TERRITORY: 'Territory',
};

export const STRATEGY_HELP: Record<Strategy, string> = {
  ROUND_ROBIN: 'Next rep in rotation (alphabetical), skipping anyone off shift or at capacity.',
  WEIGHTED: 'Smooth weighted rotation: a rep with weight 3 gets three leads for every one at weight 1.',
  LEAST_LOADED: 'The rep with the fewest open leads.',
  TERRITORY: 'Country → rep map; falls back to round robin when the territory owner is unavailable.',
};

export const TIER_CLASS: Record<Tier, string> = {
  HOT: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-rose-500/30',
  WARM: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 ring-amber-500/30',
  COLD: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 ring-sky-500/30',
};

export const STAGE_CLASS: Record<Stage, string> = {
  NEW: 'bg-secondary text-secondary-foreground',
  CONTACTED: 'bg-sky-500/12 text-sky-800 dark:text-sky-300',
  QUALIFIED: 'bg-violet-500/12 text-violet-800 dark:text-violet-300',
  PROPOSAL: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  WON: 'bg-success/15 text-success',
  LOST: 'bg-destructive/12 text-destructive',
};

export const leadName = (l: { firstName: string | null; lastName: string | null; email: string }) =>
  [l.firstName, l.lastName].filter(Boolean).join(' ') || l.email.split('@')[0]!;

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'short' });
/** "3 min ago", "yesterday"… */
export function timeAgo(date: string | Date, now = Date.now()) {
  const s = Math.round((new Date(date).getTime() - now) / 1000);
  const abs = Math.abs(s);
  if (abs < 45) return 'just now';
  if (abs < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.round(s / 3600), 'hour');
  if (abs < 30 * 86_400) return rtf.format(Math.round(s / 86_400), 'day');
  return new Date(date).toLocaleDateString('en', { day: 'numeric', month: 'short' });
}

export function formatMinutes(m: number | null) {
  if (m === null) return '—';
  if (m < 1) return `${Math.round(m * 60)} s`;
  if (m < 90) return `${m < 10 ? m.toFixed(1) : Math.round(m)} min`;
  return `${(m / 60).toFixed(1)} h`;
}

export function formatMs(ms: number | null) {
  if (ms === null) return '—';
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}
