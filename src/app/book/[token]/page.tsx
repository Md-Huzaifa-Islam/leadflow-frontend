'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { CalendarCheck, CalendarX2, Clock, ExternalLink } from 'lucide-react';
import { use, useState } from 'react';
import { Logo } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { groupSlotsByDay, type BookingPage } from '@/lib/followup';
import { cn } from '@/lib/utils';

/** Public, token-scoped JSON calls (no session, so not through the app's `api` client). */
async function call<T>(token: string, init?: { startsAt: string }): Promise<T> {
  const res = await fetch(`/api/v1/public/book/${encodeURIComponent(token)}`, init ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(init) } : undefined);
  const data = (await res.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!res.ok) throw Object.assign(new Error(data?.error?.message ?? 'Something went wrong'), { status: res.status });
  return data as T;
}

const time = (iso: string, timeZone?: string) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(iso));
const full = (iso: string) => new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(iso));

export default function BookPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const page = useQuery({ queryKey: ['book', token], queryFn: () => call<BookingPage>(token), retry: false });
  const [picked, setPicked] = useState<string | null>(null);
  const book = useMutation({
    mutationFn: (startsAt: string) => call<unknown>(token, { startsAt }),
    onSuccess: () => void page.refetch(),
    onError: () => {
      setPicked(null);
      void page.refetch();
    },
  });
  const p = page.data;
  // Slots are shown in the visitor's own time zone.
  const days = p ? groupSlotsByDay(p.slots) : [];

  return (
    <main className="min-h-dvh bg-gradient-to-b from-accent/60 to-background px-4 py-12">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="text-center">
          <Logo href={`/book/${token}`} />
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">{p?.firstName ? `Hi ${p.firstName}, pick a time` : 'Book a call'}</h1>
          <p className="mt-2 text-muted-foreground">
            {p?.repName ? `A ${p?.slotMinutes ?? 30}-minute call with ${p.repName}.` : `A ${p?.slotMinutes ?? 30}-minute call with our team.`}
          </p>
        </div>
        <Card>
          <CardContent className="pt-6">
            {page.isPending ? (
              <Skeleton className="h-56" />
            ) : page.error ? (
              <div className="py-6 text-center" role="alert">
                <CalendarX2 className="mx-auto size-10 text-muted-foreground" />
                <p className="mt-3 font-medium">This booking link is not valid.</p>
                <p className="mt-1 text-sm text-muted-foreground">Reply to the message you got and we will send a new one.</p>
              </div>
            ) : p!.booked ? (
              <div className="py-6 text-center" role="status" data-testid="booked">
                <CalendarCheck className="mx-auto size-10 text-success" />
                <p className="mt-3 font-medium">You're booked!</p>
                <p className="mt-1 text-sm">{full(p!.booked.startsAt)}</p>
                <p className="mt-1 text-sm text-muted-foreground">{p!.repName ?? 'We'} will call you then. See you soon.</p>
              </div>
            ) : p!.redirectUrl ? (
              <div className="py-6 text-center">
                <p className="text-sm text-muted-foreground">Times are shown on our scheduling page.</p>
                <Button asChild className="mt-4">
                  <a href={p!.redirectUrl}>
                    Choose a time <ExternalLink />
                  </a>
                </Button>
              </div>
            ) : p!.unavailable || !days.length ? (
              <p className="py-6 text-center text-sm text-muted-foreground">{p!.unavailable ?? 'No free times this week. Reply to our message and we will find one.'}</p>
            ) : (
              <div className="space-y-5">
                {book.error && (
                  <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {book.error.message}
                  </p>
                )}
                {days.map((d) => (
                  <section key={d.label}>
                    <h2 className="mb-2 text-sm font-medium">{d.label}</h2>
                    <div className="flex flex-wrap gap-2">
                      {d.slots.map((s) => (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={picked === s}
                          onClick={() => setPicked(s)}
                          className={cn('rounded-md border px-3 py-1.5 text-sm tabular-nums transition-colors hover:border-primary', picked === s && 'border-primary bg-primary text-primary-foreground')}
                        >
                          {time(s)}
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
                <div className="flex items-center justify-between gap-3 border-t pt-4">
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Clock className="size-4" aria-hidden /> {picked ? full(picked) : 'Times in your time zone'}
                  </p>
                  <Button disabled={!picked} loading={book.isPending} onClick={() => picked && book.mutate(picked)}>
                    Book call
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
