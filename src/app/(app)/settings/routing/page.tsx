'use client';

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GripVertical, Pencil, Plus, Route, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { RoleGate } from '@/components/auth/require-auth';
import { useAuth } from '@/components/auth/auth-provider';
import { draftFrom, RuleEditor, type RuleDraft } from '@/components/routing/rule-editor';
import { Simulator } from '@/components/routing/simulator';
import { PageHeader } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { STRATEGY_LABEL } from '@/lib/display';
import { useTeams } from '@/lib/queries';
import type { RoutingRule } from '@/lib/types';
import { cn } from '@/lib/utils';

function RuleRow({ rule, index, canEdit, onEdit, onToggle, onDelete }: { rule: RoutingRule; index: number; canEdit: boolean; onEdit: () => void; onToggle: () => void; onDelete: () => Promise<unknown> }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: rule.id, disabled: !canEdit });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} data-testid="rule-row" className={cn('flex items-start gap-2 rounded-lg border bg-card p-3', isDragging && 'z-10 shadow-lg', !rule.enabled && 'opacity-60')}>
      {canEdit && (
        <button type="button" className="mt-0.5 cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:bg-accent" aria-label={`Reorder ${rule.name}`} {...attributes} {...listeners}>
          <GripVertical className="size-4" />
        </button>
      )}
      <span className="mt-0.5 w-5 shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">{index + 1}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{rule.name}</span>
          <Badge variant="secondary">{STRATEGY_LABEL[rule.strategy]}</Badge>
          <span className="text-xs text-muted-foreground">→ {rule.team.name}</span>
          {!rule.enabled && <Badge variant="outline">Disabled</Badge>}
        </div>
        <p className="mt-0.5 text-sm text-muted-foreground">If {rule.summary}</p>
        {rule._count && <p className="mt-0.5 text-xs text-muted-foreground">{rule._count.assignments.toLocaleString()} assignments</p>}
      </div>
      {canEdit && (
        <div className="flex shrink-0 items-center gap-1">
          <label className="mr-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <input type="checkbox" checked={rule.enabled} onChange={onToggle} className="size-3.5 accent-[var(--primary)]" aria-label={`Enable ${rule.name}`} />
            On
          </label>
          <Button variant="ghost" size="icon" className="size-8" onClick={onEdit} aria-label={`Edit ${rule.name}`}>
            <Pencil />
          </Button>
          <ConfirmDialog
            trigger={
              <Button variant="ghost" size="icon" className="size-8" aria-label={`Delete ${rule.name}`}>
                <Trash2 />
              </Button>
            }
            title={`Delete “${rule.name}”?`}
            description="Leads that would have matched fall through to the next rule. Past assignments keep their explanation."
            confirmLabel="Delete rule"
            onConfirm={onDelete}
          />
        </div>
      )}
    </li>
  );
}

function RoutingSettings() {
  const { atLeast } = useAuth();
  const canEdit = atLeast('ADMIN');
  const qc = useQueryClient();
  const rules = useQuery({ queryKey: ['routing-rules'], queryFn: () => api<RoutingRule[]>('/routing-rules') });
  const teams = useTeams();
  const [order, setOrder] = useState<RoutingRule[]>([]);
  const [editing, setEditing] = useState<RoutingRule | 'new' | null>(null);
  useEffect(() => setOrder(rules.data ?? []), [rules.data]);
  const refresh = () => void qc.invalidateQueries({ queryKey: ['routing-rules'] });

  const save = useMutation({
    mutationFn: (d: RuleDraft) => (editing && editing !== 'new' ? api(`/routing-rules/${editing.id}`, { method: 'PATCH', body: d }) : api('/routing-rules', { body: d })),
    onSuccess: () => {
      toast.success('Rule saved');
      setEditing(null);
      refresh();
    },
  });
  const reorder = useMutation({
    mutationFn: (ids: string[]) => api<RoutingRule[]>('/routing-rules/reorder', { body: { ids } }),
    onSuccess: (data) => qc.setQueryData(['routing-rules'], data),
    onError: (e) => {
      toast.error(errorMessage(e));
      refresh();
    },
  });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = order.findIndex((r) => r.id === e.active.id);
    const to = order.findIndex((r) => r.id === e.over!.id);
    const next = arrayMove(order, from, to);
    setOrder(next);
    reorder.mutate(next.map((r) => r.id));
  }

  return (
    <>
      <PageHeader
        title="Routing rules"
        description="Evaluated top to bottom; the first matching rule picks the team and strategy. Drag to change priority."
        actions={
          canEdit && (
            <Button onClick={() => setEditing('new')} disabled={!teams.data}>
              <Plus /> New rule
            </Button>
          )
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          {rules.isPending ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : order.length === 0 ? (
            <EmptyState icon={Route} title="No routing rules" description="Without rules every lead goes to the unassigned queue." />
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={order.map((r) => r.id)} strategy={verticalListSortingStrategy}>
                <ol className="space-y-2">
                  {order.map((r, i) => (
                    <RuleRow
                      key={r.id}
                      rule={r}
                      index={i}
                      canEdit={canEdit}
                      onEdit={() => setEditing(r)}
                      onToggle={() =>
                        api(`/routing-rules/${r.id}`, { method: 'PATCH', body: { enabled: !r.enabled } })
                          .then(refresh)
                          .catch((e) => toast.error(errorMessage(e)))
                      }
                      onDelete={() => api(`/routing-rules/${r.id}`, { method: 'DELETE' }).then(refresh)}
                    />
                  ))}
                </ol>
              </SortableContext>
            </DndContext>
          )}
          {!canEdit && <p className="mt-3 text-xs text-muted-foreground">Only admins can change rules. Managers can use the simulator.</p>}
        </div>
        <div className="xl:sticky xl:top-20 xl:self-start">
          <Simulator />
        </div>
      </div>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && (setEditing(null), save.reset())}>
        <DialogContent title={editing === 'new' ? 'New routing rule' : 'Edit routing rule'} className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          {editing !== null && teams.data && (
            <RuleEditor
              key={editing === 'new' ? 'new' : editing.id}
              initial={draftFrom(editing === 'new' ? undefined : editing, teams.data[0]?.id)}
              teams={teams.data}
              saving={save.isPending}
              error={save.error}
              onCancel={() => setEditing(null)}
              onSave={(d) => save.mutate(d)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function Page() {
  return (
    <RoleGate role="MANAGER">
      <RoutingSettings />
    </RoleGate>
  );
}
