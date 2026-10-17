'use client';

import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ScoreBadge } from '@/components/leads/badges';
import { Avatar } from '@/components/ui/avatar';
import { leadName, STAGE_LABEL, timeAgo } from '@/lib/display';
import { STAGES, type Stage } from '@/lib/shared';
import type { LeadRow } from '@/lib/types';
import { cn } from '@/lib/utils';

export type BoardColumn = { stage: Stage; count: number; leads: LeadRow[] };

const DOT: Record<Stage, string> = {
  NEW: 'bg-muted-foreground',
  CONTACTED: 'bg-sky-500',
  QUALIFIED: 'bg-violet-500',
  PROPOSAL: 'bg-amber-500',
  WON: 'bg-success',
  LOST: 'bg-destructive',
};

function LeadCard({ lead, dragging }: { lead: LeadRow; dragging?: boolean }) {
  return (
    <div className={cn('rounded-lg border bg-card p-2.5 text-left shadow-xs', dragging && 'rotate-1 shadow-lg ring-2 ring-primary/40')}>
      <div className="flex items-start justify-between gap-2">
        <Link href={`/leads/${lead.id}`} className="min-w-0 text-sm font-medium leading-snug hover:text-primary hover:underline" onPointerDown={(e) => e.stopPropagation()}>
          <span className="block truncate">{leadName(lead)}</span>
        </Link>
        <ScoreBadge score={lead.score} tier={lead.tier} reasons={lead.scoreReasons} />
      </div>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">{lead.companyName ?? lead.domain ?? lead.email}</p>
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span>{timeAgo(lead.updatedAt)}</span>
        {lead.owner && (
          <span title={lead.owner.name}>
            <Avatar name={lead.owner.name} className="size-5 text-[9px]" />
            <span className="sr-only">Owner {lead.owner.name}</span>
          </span>
        )}
      </div>
    </div>
  );
}

function DraggableLead({ lead }: { lead: LeadRow }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id, data: { stage: lead.stage } });
  return (
    <li ref={setNodeRef} data-testid="pipeline-card" data-lead-id={lead.id} className={cn('touch-none', isDragging && 'opacity-40')} {...attributes} {...listeners} aria-roledescription="Draggable lead">
      <LeadCard lead={lead} />
    </li>
  );
}

function Column({ col }: { col: BoardColumn }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.stage });
  const hidden = col.count - col.leads.length;
  return (
    <section ref={setNodeRef} aria-label={STAGE_LABEL[col.stage]} data-testid={`column-${col.stage}`} className={cn('flex w-64 shrink-0 flex-col rounded-xl bg-muted/60 p-2', isOver && 'ring-2 ring-primary/40')}>
      <header className="mb-2 flex items-center justify-between px-1">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span className={cn('size-2 rounded-full', DOT[col.stage])} aria-hidden />
          {STAGE_LABEL[col.stage]}
        </h2>
        <span className="rounded-full bg-background px-1.5 text-xs font-medium tabular-nums text-muted-foreground">{col.count}</span>
      </header>
      <ul className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto">
        {col.leads.map((l) => (
          <DraggableLead key={l.id} lead={l} />
        ))}
        {col.leads.length === 0 && <li className="flex flex-1 items-center justify-center rounded-lg border border-dashed px-3 py-6 text-xs text-muted-foreground">Drop leads here</li>}
        {hidden > 0 && <li className="px-1 text-center text-xs text-muted-foreground">+{hidden} older (see the leads table)</li>}
      </ul>
    </section>
  );
}

/** Drag a card to another stage: the move shows immediately and snaps back if the API refuses it. */
export function PipelineBoard({ columns, onMove }: { columns: BoardColumn[]; onMove: (leadId: string, from: Stage, to: Stage) => Promise<void> }) {
  const [local, setLocal] = useState(columns);
  const [activeId, setActiveId] = useState<string | null>(null);
  useEffect(() => setLocal(columns), [columns]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));
  const active = useMemo(() => local.flatMap((c) => c.leads).find((l) => l.id === activeId), [local, activeId]);

  async function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const from = e.active.data.current?.stage as Stage | undefined;
    const to = e.over?.id as Stage | undefined;
    if (!from || !to || from === to || !STAGES.includes(to)) return;
    const id = String(e.active.id);
    setLocal((prev) => {
      const lead = prev.find((c) => c.stage === from)!.leads.find((l) => l.id === id)!;
      return prev.map((c) =>
        c.stage === from
          ? { ...c, count: c.count - 1, leads: c.leads.filter((l) => l.id !== id) }
          : c.stage === to
            ? { ...c, count: c.count + 1, leads: [{ ...lead, stage: to }, ...c.leads] }
            : c,
      );
    });
    try {
      await onMove(id, from, to);
    } catch {
      setLocal(columns);
    }
  }

  return (
    <DndContext sensors={sensors} onDragStart={(e) => setActiveId(String(e.active.id))} onDragCancel={() => setActiveId(null)} onDragEnd={onDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {local.map((c) => (
          <Column key={c.stage} col={c} />
        ))}
      </div>
      <DragOverlay>{active ? <LeadCard lead={active} dragging /> : null}</DragOverlay>
    </DndContext>
  );
}
