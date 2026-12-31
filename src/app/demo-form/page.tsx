'use client';

import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { Logo } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';

/** A public "request a demo" page that posts to the intake API like any embedded form would. */
export default function DemoFormPage() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const key = useRef<string>(typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now()));

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState('sending');
    setError(null);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch('/api/v1/intake/form/demo-request', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key.current }, body: JSON.stringify(body) });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: { message?: string; details?: { issues?: Array<{ message: string }> } } } | null;
        throw new Error(data?.error?.details?.issues?.[0]?.message ?? data?.error?.message ?? 'Please check your details');
      }
      setState('sent');
    } catch (err) {
      setError((err as Error).message);
      setState('idle');
    }
  }

  return (
    <main className="min-h-dvh bg-gradient-to-b from-accent/60 to-background px-4 py-12">
      <div className="mx-auto max-w-lg space-y-6">
        <div className="text-center">
          <Logo href="/demo-form" />
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">See LeadFlow in action</h1>
          <p className="mt-2 text-muted-foreground">Tell us about your team. A rep will reach out, usually within minutes.</p>
        </div>
        <Card>
          <CardContent className="pt-6">
            {state === 'sent' ? (
              <div className="py-6 text-center" role="status">
                <CheckCircle2 className="mx-auto size-10 text-success" />
                <p className="mt-3 font-medium">Thanks! We got your request.</p>
                <p className="mt-1 text-sm text-muted-foreground">It is already being scored and routed to the right rep.</p>
                <Button
                  variant="outline"
                  className="mt-5"
                  onClick={() => {
                    key.current = crypto.randomUUID();
                    setState('idle');
                  }}
                >
                  Send another
                </Button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <Field label="Work email" htmlFor="email">
                  <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@company.com" />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="First name" htmlFor="first_name">
                    <Input id="first_name" name="first_name" autoComplete="given-name" />
                  </Field>
                  <Field label="Last name" htmlFor="last_name">
                    <Input id="last_name" name="last_name" autoComplete="family-name" />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Company" htmlFor="company">
                    <Input id="company" name="company" autoComplete="organization" />
                  </Field>
                  <Field label="Job title" htmlFor="title">
                    <Input id="title" name="title" autoComplete="organization-title" />
                  </Field>
                </div>
                <Field label="Mobile (optional)" htmlFor="phone" hint="Include the country code, e.g. +1 415 555 0142">
                  <Input id="phone" name="phone" type="tel" autoComplete="tel" />
                </Field>
                <label className="flex items-start gap-2 text-sm text-muted-foreground">
                  <input type="checkbox" name="messaging_consent" className="mt-1" />
                  Text me about my request by SMS or WhatsApp. Reply STOP any time to opt out.
                </label>
                <Field label="What are you looking for?" htmlFor="message">
                  <Textarea id="message" name="message" rows={3} placeholder="We'd like a demo and pricing for a 40-person sales team…" />
                </Field>
                {error && (
                  <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button type="submit" className="w-full" loading={state === 'sending'}>
                  Request a demo
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
        <p className="text-center text-xs text-muted-foreground">
          Demo page for the LeadFlow portfolio project · <Link href="/login" className="underline">Sign in to the CRM</Link>
        </p>
      </div>
    </main>
  );
}
