'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { PageHeader } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { TagInput } from '@/components/ui/tag-input';
import { api, errorMessage } from '@/lib/api';
import { SIZE_BANDS } from '@/lib/shared';
import type { ScoringProfile } from '@/lib/types';

export default function ScoringPage() {
  const { atLeast } = useAuth();
  const canEdit = atLeast('ADMIN');
  const qc = useQueryClient();
  const profile = useQuery({ queryKey: ['scoring-profile'], queryFn: () => api<ScoringProfile>('/scoring-profile') });
  const [d, setD] = useState<ScoringProfile | null>(null);
  useEffect(() => setD(profile.data ?? null), [profile.data]);
  const save = useMutation({
    mutationFn: (p: ScoringProfile) => api<ScoringProfile>('/scoring-profile', { method: 'PUT', body: { industries: p.industries, sizes: p.sizes, countries: p.countries, keywords: p.keywords, slaHotMinutes: p.slaHotMinutes } }),
    onSuccess: (data) => {
      qc.setQueryData(['scoring-profile'], data);
      toast.success('Scoring profile saved. New leads use it right away; rescore older ones from their page.');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader title="Scoring" description="The Ideal Customer Profile is injected into the LLM prompt and used by the rule-based fallback." />
      {!d ? (
        <Skeleton className="h-96 max-w-3xl" />
      ) : (
        <form
          className="max-w-3xl space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(d);
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Ideal customer profile</CardTitle>
              <CardDescription>Prompt version {d.promptVersion}. Leads matching more of this profile score higher.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Target industries" htmlFor="icp-industries" hint="Press Enter or comma to add">
                <TagInput id="icp-industries" value={d.industries} onChange={(industries) => setD({ ...d, industries })} placeholder="SaaS, Fintech…" disabled={!canEdit} />
              </Field>
              <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium">Company sizes</legend>
                <div className="flex flex-wrap gap-3">
                  {SIZE_BANDS.map((s) => (
                    <label key={s} className="inline-flex items-center gap-1.5 text-sm">
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={d.sizes.includes(s)}
                        onChange={(e) => setD({ ...d, sizes: e.target.checked ? [...d.sizes, s] : d.sizes.filter((x) => x !== s) })}
                        className="size-4 accent-[var(--primary)]"
                      />
                      {s}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field label="Target countries" htmlFor="icp-countries" hint="2-letter codes">
                <TagInput id="icp-countries" value={d.countries} transform={(s) => s.toUpperCase().slice(0, 2)} onChange={(countries) => setD({ ...d, countries: countries.filter((c) => /^[A-Z]{2}$/.test(c)) })} placeholder="US, DE…" disabled={!canEdit} />
              </Field>
              <Field label="Buying-intent keywords" htmlFor="icp-keywords" hint="Looked for in the lead's message and title">
                <TagInput id="icp-keywords" value={d.keywords} onChange={(keywords) => setD({ ...d, keywords })} placeholder="demo, pricing…" disabled={!canEdit} />
              </Field>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>HOT lead SLA</CardTitle>
              <CardDescription>A HOT lead not contacted (call, email or stage change) within this time is reassigned and managers are alerted.</CardDescription>
            </CardHeader>
            <CardContent>
              <Field label="Minutes" htmlFor="sla" className="max-w-40">
                <Input id="sla" type="number" min={1} max={1440} disabled={!canEdit} value={d.slaHotMinutes} onChange={(e) => setD({ ...d, slaHotMinutes: Number(e.target.value) })} />
              </Field>
            </CardContent>
            {canEdit && (
              <CardFooter className="justify-end">
                <Button type="submit" loading={save.isPending}>
                  Save changes
                </Button>
              </CardFooter>
            )}
          </Card>
        </form>
      )}
    </>
  );
}
