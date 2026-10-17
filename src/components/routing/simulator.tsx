'use client';

import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, CircleSlash, FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { STRATEGY_LABEL } from '@/lib/display';
import { TIERS } from '@/lib/shared';
import type { SimulationResult } from '@/lib/types';
import { cn } from '@/lib/utils';

const SIZES = ['1-10', '11-50', '51-200', '201-1000', '1000+'];
const PRESETS: Array<{ label: string; lead: Record<string, string> }> = [
  { label: 'German enterprise', lead: { country: 'DE', sizeBand: '1000+', industry: 'Healthcare', tier: 'HOT', score: '86' } },
  { label: 'US hot SaaS', lead: { country: 'US', sizeBand: '201-1000', industry: 'SaaS', tier: 'HOT', score: '82' } },
  { label: 'Brazil startup', lead: { country: 'BR', sizeBand: '11-50', industry: 'E-commerce', tier: 'COLD', score: '24' } },
];

/** Dry-runs a sample lead through the live rules: which rule matches, who would get it, and why. */
export function Simulator() {
  const [lead, setLead] = useState<Record<string, string>>(PRESETS[0]!.lead);
  const sim = useMutation({
    mutationFn: (l: Record<string, string>) =>
      api<SimulationResult>('/routing-rules/simulate', { body: Object.fromEntries(Object.entries(l).filter(([, v]) => v !== '').map(([k, v]) => [k, k === 'score' ? Number(v) : v])) }),
  });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setLead({ ...lead, [k]: e.target.value });
  const r = sim.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FlaskConical className="size-4" /> Simulator
        </CardTitle>
        <CardDescription>Test a sample lead against the current rules. Nothing is assigned.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-accent" onClick={() => setLead(p.lead)}>
              {p.label}
            </button>
          ))}
        </div>
        <form
          className="grid grid-cols-2 gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            sim.mutate(lead);
          }}
        >
          <div className="grid gap-1">
            <Label htmlFor="sim-country">Country</Label>
            <Input id="sim-country" className="h-8 uppercase" maxLength={2} value={lead.country ?? ''} onChange={set('country')} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="sim-size">Company size</Label>
            <NativeSelect id="sim-size" className="h-8 text-xs" value={lead.sizeBand ?? ''} onChange={set('sizeBand')}>
              <option value="">—</option>
              {SIZES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="sim-industry">Industry</Label>
            <Input id="sim-industry" className="h-8" value={lead.industry ?? ''} onChange={set('industry')} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="sim-tier">Tier</Label>
            <NativeSelect id="sim-tier" className="h-8 text-xs" value={lead.tier ?? ''} onChange={set('tier')}>
              <option value="">—</option>
              {TIERS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="sim-score">Score</Label>
            <Input id="sim-score" type="number" min={0} max={100} className="h-8" value={lead.score ?? ''} onChange={set('score')} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="sim-source">Source</Label>
            <Input id="sim-source" className="h-8" placeholder="website" value={lead.source ?? ''} onChange={set('source')} />
          </div>
          <Button type="submit" className="col-span-2" loading={sim.isPending}>
            Simulate
          </Button>
        </form>

        {sim.error && <p className="text-sm text-destructive">{sim.error.message}</p>}
        {r && (
          <div className="space-y-3" data-testid="simulation-result" aria-live="polite">
            <div className={cn('rounded-lg border p-3', r.rep ? 'border-primary/30 bg-primary/5' : 'border-warning/40 bg-warning/10')}>
              <p className="text-sm font-semibold">
                {r.rule ? (
                  <>
                    {r.rule.name} → {r.rep ? r.rep.name : 'unassigned queue'}
                  </>
                ) : (
                  'No rule matched → unassigned queue'
                )}
              </p>
              {r.rule && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {STRATEGY_LABEL[r.rule.strategy]}
                  {r.rep ? ` · ${r.rep.name} has ${r.rep.openLeadCount}/${r.rep.maxOpenLeads} open` : ''}
                  {r.offHours?.length ? ` · off shift: ${r.offHours.join(', ')}` : ''}
                </p>
              )}
              <p className="mt-2 text-sm">{r.explanation}</p>
            </div>
            <ol className="space-y-1 text-xs">
              {r.evaluated.map((e) => {
                const winner = r.rule?.id === e.id;
                return (
                  <li key={e.id} className={cn('flex items-center gap-2 rounded-md px-2 py-1', winner && 'bg-accent font-medium')}>
                    {e.matched ? <CheckCircle2 className="size-3.5 text-success" aria-label="matches" /> : <CircleSlash className="size-3.5 text-muted-foreground" aria-label="no match" />}
                    <span className="tabular-nums text-muted-foreground">#{e.priority}</span>
                    {e.name}
                    {winner && <span className="ml-auto text-primary">first match</span>}
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
