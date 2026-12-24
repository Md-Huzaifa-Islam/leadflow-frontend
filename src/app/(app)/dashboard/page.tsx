'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RoleGate } from '@/components/auth/require-auth';
import { PageHeader } from '@/components/shell/app-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatMinutes, formatMs } from '@/lib/display';
import { formatSeconds, useFollowupStats } from '@/lib/followup';
import type { Analytics } from '@/lib/types';
import { cn, formatDay } from '@/lib/utils';

const RANGES = [
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
];
const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'];
const axis = { stroke: 'var(--muted-foreground)', fontSize: 11, tickLine: false, axisLine: false } as const;

function ChartTooltip({ active, payload, label, format = (v: number) => v.toLocaleString(), labelFormat = (l: string) => l }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string; format?: (v: number) => string; labelFormat?: (l: string) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
      <p className="mb-1 font-medium">{labelFormat(String(label))}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2">
          <span className="size-2 rounded-sm" style={{ background: p.color }} aria-hidden />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-medium tabular-nums">{format(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function FollowupRow({ days }: { days: number }) {
  const f = useFollowupStats(days).data;
  if (!f) return <Skeleton className="h-28" />;
  const pct = (r: number) => `${(r * 100).toFixed(1)}%`;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" data-testid="followup-stats">
      <Stat label="First text sent" value={formatSeconds(f.speedToLeadSeconds.p50)} hint={`median after routing · p90 ${formatSeconds(f.speedToLeadSeconds.p90)}`} />
      <Stat label="Leads texted" value={f.enrolled.toLocaleString()} hint={`${f.active} still in a sequence`} />
      <Stat label="Reply rate" value={pct(f.replyRate)} hint={`${f.replied} replied · ${f.optedOut} opted out`} />
      <Stat label="Calls booked" value={f.booked.toLocaleString()} hint={`${pct(f.bookingRate)} of leads texted`} />
    </div>
  );
}

function Dashboard() {
  const [days, setDays] = useState(30);
  const data = useQuery({
    queryKey: ['analytics', days],
    queryFn: () => api<Analytics>('/analytics/overview', { query: { from: new Date(Date.now() - days * 86_400_000).toISOString() } }),
    refetchInterval: 30_000,
  });
  const a = data.data;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Pipeline health and how fast leads reach a rep."
        actions={
          <div role="radiogroup" aria-label="Date range" className="inline-flex rounded-md border bg-card p-0.5 text-xs">
            {RANGES.map((r) => (
              <button key={r.days} type="button" role="radio" aria-checked={days === r.days} onClick={() => setDays(r.days)} className={cn('rounded px-2.5 py-1 text-muted-foreground', days === r.days && 'bg-accent font-medium text-accent-foreground')}>
                {r.label}
              </button>
            ))}
          </div>
        }
      />
      {!a ? (
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
            <Stat label="Leads" value={a.totals.leads.toLocaleString()} hint={`${a.totals.hot.toLocaleString()} HOT`} />
            <Stat label="Won" value={a.totals.won.toLocaleString()} hint={a.totals.leads ? `${((a.totals.won / a.totals.leads) * 100).toFixed(1)}% of leads` : undefined} />
            <Stat label="Open now" value={a.totals.openNow.toLocaleString()} />
            <Stat label="Unassigned now" value={a.totals.unassignedNow.toLocaleString()} hint="Retried every minute" />
            <Stat label="Speed to lead" value={formatMinutes(a.speedToLead.medianMinutes)} hint={`median · p90 ${formatMinutes(a.speedToLead.p90Minutes)}`} />
            <Stat label="Intake → rep" value={formatMs(a.assignmentLatency.p50Ms)} hint={`p50 · p95 ${formatMs(a.assignmentLatency.p95Ms)}`} />
          </div>

          <FollowupRow days={days} />

          <Card>
            <CardHeader>
              <CardTitle>Leads per day by source</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={a.leadsPerDay.days} margin={{ left: -16, right: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="day" {...axis} tickFormatter={(d: string) => formatDay(d).replace(/, \d{4}$/, '')} minTickGap={24} />
                  <YAxis {...axis} allowDecimals={false} />
                  <Tooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={<ChartTooltip labelFormat={formatDay} />} />
                  <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(value: string) => <span style={{ color: 'var(--muted-foreground)' }}>{value}</span>} />
                  {a.leadsPerDay.sources.slice(0, 4).map((s, i, arr) => (
                    <Bar key={s} dataKey={s} name={s} stackId="day" fill={SERIES[i]} stroke="var(--card)" strokeWidth={1} radius={i === arr.length - 1 ? [4, 4, 0, 0] : 0} maxBarSize={28} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Tier distribution</CardTitle>
                <CardDescription>AI score tiers of leads in the window</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={a.tierDistribution.filter((t) => t.tier !== 'UNSCORED' || t.count)} layout="vertical" margin={{ left: 8, right: 36 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="tier" {...axis} width={70} />
                    <Tooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={<ChartTooltip />} />
                    <Bar dataKey="count" name="Leads" fill="var(--series-1)" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      <LabelList dataKey="count" position="right" fill="var(--foreground)" fontSize={12} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Conversion by source</CardTitle>
                <CardDescription>Won ÷ leads from that source</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={a.conversionBySource.map((c) => ({ ...c, pct: Math.round(c.rate * 1000) / 10 }))} layout="vertical" margin={{ left: 8, right: 44 }}>
                    <XAxis type="number" hide domain={[0, 'dataMax']} />
                    <YAxis type="category" dataKey="source" {...axis} width={100} />
                    <Tooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={<ChartTooltip format={(v) => `${v}%`} />} />
                    <Bar dataKey="pct" name="Conversion" fill="var(--series-1)" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      <LabelList dataKey="pct" position="right" fill="var(--foreground)" fontSize={12} formatter={(v: number) => `${v}%`} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Rep workload</CardTitle>
                <CardDescription>Open leads vs capacity</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2.5">
                  {a.repWorkload.map((r) => {
                    const pct = r.capacity ? Math.min(100, (r.open / r.capacity) * 100) : 0;
                    return (
                      <li key={r.id} className={cn(!r.active && 'opacity-50')}>
                        <div className="flex justify-between text-sm">
                          <span>
                            {r.name} <span className="text-xs text-muted-foreground">{r.teams.join(', ')}</span>
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            {r.open}/{r.capacity}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" role="meter" aria-label={`${r.name} workload`} aria-valuemin={0} aria-valuemax={r.capacity} aria-valuenow={r.open}>
                          <div className={cn('h-full rounded-full', pct >= 100 ? 'bg-destructive' : pct >= 85 ? 'bg-warning' : 'bg-primary')} style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

export default function Page() {
  return (
    <RoleGate role="MANAGER">
      <Dashboard />
    </RoleGate>
  );
}
