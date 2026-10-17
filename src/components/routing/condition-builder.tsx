'use client';

import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { OPERATORS, RULE_FIELDS, type Condition, type ConditionGroup, type Operator, type RuleField } from '@/lib/shared';
import { cn } from '@/lib/utils';

const isGroup = (r: Condition | ConditionGroup): r is ConditionGroup => 'combinator' in r;
const LIST_OPS: Operator[] = ['in', 'not_in'];
const NO_VALUE: Operator[] = ['exists', 'not_exists'];
const NUMBER_OPS: Operator[] = ['gt', 'gte', 'lt', 'lte'];

function valueToText(c: Condition) {
  return Array.isArray(c.value) ? c.value.join(', ') : c.value === undefined ? '' : String(c.value);
}

function textToValue(op: Operator, field: RuleField, text: string): Condition['value'] {
  if (NO_VALUE.includes(op)) return undefined;
  if (LIST_OPS.includes(op)) return text.split(',').map((s) => s.trim()).filter(Boolean);
  if (RULE_FIELDS[field].type === 'number' || NUMBER_OPS.includes(op)) {
    const n = Number(text);
    return text.trim() !== '' && Number.isFinite(n) ? n : text;
  }
  return text;
}

function ConditionRow({ c, onChange, onRemove, idPrefix }: { c: Condition; onChange: (c: Condition) => void; onRemove: () => void; idPrefix: string }) {
  const text = valueToText(c);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <NativeSelect aria-label="Field" className="h-8 w-36 text-xs" value={c.field} onChange={(e) => onChange({ ...c, field: e.target.value as RuleField })}>
        {(Object.keys(RULE_FIELDS) as RuleField[]).map((f) => (
          <option key={f} value={f}>
            {RULE_FIELDS[f].label}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label="Operator"
        className="h-8 w-36 text-xs"
        value={c.op}
        onChange={(e) => {
          const op = e.target.value as Operator;
          onChange({ ...c, op, value: textToValue(op, c.field, text) });
        }}
      >
        {(Object.keys(OPERATORS) as Operator[]).map((o) => (
          <option key={o} value={o}>
            {OPERATORS[o]}
          </option>
        ))}
      </NativeSelect>
      {!NO_VALUE.includes(c.op) && (
        <Input
          id={`${idPrefix}-value`}
          aria-label="Value"
          className="h-8 min-w-40 flex-1 text-xs"
          placeholder={LIST_OPS.includes(c.op) ? 'DE, FR, NL' : 'value'}
          value={text}
          onChange={(e) => onChange({ ...c, value: textToValue(c.op, c.field, e.target.value) })}
        />
      )}
      <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onRemove} aria-label="Remove condition">
        <Trash2 />
      </Button>
    </div>
  );
}

/** Recursive AND/OR editor for a rule's condition tree. An empty group matches every lead. */
export function GroupEditor({ group, onChange, onRemove, depth = 0, path = 'g' }: { group: ConditionGroup; onChange: (g: ConditionGroup) => void; onRemove?: () => void; depth?: number; path?: string }) {
  const set = (i: number, r: Condition | ConditionGroup) => onChange({ ...group, rules: group.rules.map((x, j) => (j === i ? r : x)) });
  const remove = (i: number) => onChange({ ...group, rules: group.rules.filter((_, j) => j !== i) });
  return (
    <div className={cn('space-y-2 rounded-lg border p-2.5', depth > 0 ? 'bg-muted/40' : 'bg-card')}>
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground">Match</span>
        <div role="radiogroup" aria-label="Combinator" className="inline-flex rounded-md border bg-card p-0.5">
          {(['AND', 'OR'] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={group.combinator === c}
              onClick={() => onChange({ ...group, combinator: c })}
              className={cn('rounded px-2 py-0.5 font-medium text-muted-foreground', group.combinator === c && 'bg-primary text-primary-foreground')}
            >
              {c === 'AND' ? 'all' : 'any'}
            </button>
          ))}
        </div>
        <span className="text-muted-foreground">of these</span>
        {onRemove && (
          <Button type="button" variant="ghost" size="sm" className="ml-auto h-7" onClick={onRemove}>
            <Trash2 /> Group
          </Button>
        )}
      </div>
      {group.rules.length === 0 && <p className="text-xs text-muted-foreground">No conditions: this rule matches every lead (catch-all).</p>}
      {group.rules.map((r, i) =>
        isGroup(r) ? (
          <GroupEditor key={i} group={r} depth={depth + 1} path={`${path}-${i}`} onChange={(g) => set(i, g)} onRemove={() => remove(i)} />
        ) : (
          <ConditionRow key={i} c={r} idPrefix={`${path}-${i}`} onChange={(c) => set(i, c)} onRemove={() => remove(i)} />
        ),
      )}
      <div className="flex gap-1.5">
        <Button type="button" variant="outline" size="sm" className="h-7" onClick={() => onChange({ ...group, rules: [...group.rules, { field: 'country', op: 'in', value: [] }] })}>
          <Plus /> Condition
        </Button>
        {depth < 2 && (
          <Button type="button" variant="ghost" size="sm" className="h-7" onClick={() => onChange({ ...group, rules: [...group.rules, { combinator: group.combinator === 'AND' ? 'OR' : 'AND', rules: [{ field: 'tier', op: 'eq', value: 'HOT' }] }] })}>
            <Plus /> Group
          </Button>
        )}
      </div>
    </div>
  );
}
