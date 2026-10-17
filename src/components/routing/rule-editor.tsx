'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { ApiError } from '@/lib/api';
import { STRATEGY_HELP, STRATEGY_LABEL } from '@/lib/display';
import { describeGroup, STRATEGIES, type ConditionGroup, type Strategy } from '@/lib/shared';
import type { RoutingRule, Team } from '@/lib/types';
import { GroupEditor } from './condition-builder';

export interface RuleDraft {
  name: string;
  conditions: ConditionGroup;
  strategy: Strategy;
  teamId: string;
  territories: Record<string, string> | null;
  enabled: boolean;
}

export const draftFrom = (r?: RoutingRule, teamId = ''): RuleDraft =>
  r
    ? { name: r.name, conditions: r.conditions, strategy: r.strategy, teamId: r.teamId, territories: r.territories, enabled: r.enabled }
    : { name: '', conditions: { combinator: 'AND', rules: [] }, strategy: 'ROUND_ROBIN', teamId, territories: null, enabled: true };

export function RuleEditor({ initial, teams, onSave, onCancel, saving, error }: { initial: RuleDraft; teams: Team[]; onSave: (d: RuleDraft) => void; onCancel: () => void; saving: boolean; error: unknown }) {
  const [d, setD] = useState(initial);
  // Rows, not an object: keys would collide while a country code is being typed.
  const [rows, setRows] = useState<Array<[string, string]>>(Object.entries(initial.territories ?? {}));
  const team = teams.find((t) => t.id === d.teamId);
  const reps = team?.members.filter((m) => m.role === 'REP') ?? [];
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...d, territories: d.strategy === 'TERRITORY' ? Object.fromEntries(rows.filter(([c, u]) => c.length === 2 && u)) : null });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" htmlFor="rule-name" error={fieldErrors.name}>
          <Input id="rule-name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} required maxLength={120} />
        </Field>
        <Field label="Team" htmlFor="rule-team">
          <NativeSelect id="rule-team" value={d.teamId} onChange={(e) => {
              setD({ ...d, teamId: e.target.value });
              setRows([]);
            }} required>
            <option value="" disabled>
              Choose a team
            </option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.members.length})
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Conditions</p>
        <GroupEditor group={d.conditions} onChange={(conditions) => setD({ ...d, conditions })} />
        <p className="text-xs text-muted-foreground">
          Reads as: <span className="font-medium text-foreground">{describeGroup(d.conditions)}</span>
        </p>
      </div>
      <Field label="Strategy" htmlFor="rule-strategy" hint={STRATEGY_HELP[d.strategy]}>
        <NativeSelect id="rule-strategy" value={d.strategy} onChange={(e) => setD({ ...d, strategy: e.target.value as Strategy })}>
          {STRATEGIES.map((s) => (
            <option key={s} value={s}>
              {STRATEGY_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {d.strategy === 'TERRITORY' && (
        <div className="space-y-2 rounded-lg border p-3">
          <p className="text-sm font-medium">Territories</p>
          {rows.map(([country, userId], i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                aria-label="Country code"
                className="h-8 w-20 uppercase"
                maxLength={2}
                placeholder="DE"
                value={country}
                onChange={(e) => setRows(rows.map((r, j) => (j === i ? [e.target.value.toUpperCase().replace(/[^A-Z]/g, ''), r[1]] : r)))}
              />
              <NativeSelect aria-label="Rep" className="h-8 flex-1 text-xs" value={userId} onChange={(e) => setRows(rows.map((r, j) => (j === i ? [r[0], e.target.value] : r)))}>
                {reps.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </NativeSelect>
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Remove ${country || 'row'}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" disabled={!reps.length} onClick={() => setRows([...rows, ['', reps[0]!.id]])}>
            <Plus /> Country
          </Button>
          <p className="text-xs text-muted-foreground">Countries without an owner (or whose owner is unavailable) fall back to round robin within the team.</p>
          {error instanceof ApiError && Array.isArray((error.details as { countries?: string[] })?.countries) && <p className="text-xs text-destructive">{error.message}</p>}
        </div>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={d.enabled} onChange={(e) => setD({ ...d, enabled: e.target.checked })} className="size-4 accent-[var(--primary)]" />
        Enabled
      </label>
      {error instanceof Error && !Object.keys(fieldErrors).length && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={saving} disabled={!d.name.trim() || !d.teamId}>
          Save rule
        </Button>
      </div>
    </form>
  );
}
