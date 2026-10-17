'use client';

import { Badge } from '@/components/ui/badge';
import { Tooltip } from '@/components/ui/tooltip';
import { STAGE_CLASS, STAGE_LABEL, STATUS_LABEL, TIER_CLASS } from '@/lib/display';
import type { LeadStatus, Stage, Tier } from '@/lib/shared';
import { cn } from '@/lib/utils';

/** Colored score + tier; hovering (or focusing) shows the three AI reasons. */
export function ScoreBadge({ score, tier, reasons, nextAction }: { score: number | null; tier: Tier | null; reasons?: string[] | null; nextAction?: string | null }) {
  if (score === null || !tier) return <span className="text-xs text-muted-foreground">Scoring…</span>;
  const badge = (
    <button type="button" className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset tabular-nums', TIER_CLASS[tier])} aria-label={`Score ${score}, ${tier}`}>
      {score}
      <span className="font-medium opacity-80">{tier}</span>
    </button>
  );
  if (!reasons?.length) return badge;
  return (
    <Tooltip
      content={
        <div className="space-y-1.5">
          <ul className="list-disc space-y-0.5 pl-4">
            {reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {nextAction && <p className="border-t pt-1.5 text-muted-foreground">Next: {nextAction}</p>}
        </div>
      }
    >
      {badge}
    </Tooltip>
  );
}

export function StageBadge({ stage }: { stage: Stage }) {
  return <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', STAGE_CLASS[stage])}>{STAGE_LABEL[stage]}</span>;
}

export function StatusBadge({ status }: { status: LeadStatus }) {
  const variant = status === 'UNASSIGNED' ? 'warning' : status === 'ASSIGNED' ? 'success' : 'secondary';
  return <Badge variant={variant}>{STATUS_LABEL[status]}</Badge>;
}
