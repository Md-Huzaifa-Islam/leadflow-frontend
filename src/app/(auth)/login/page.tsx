'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { Logo } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { errorMessage } from '@/lib/api';

const DEMO = [
  { label: 'Admin', email: 'admin@leadflow.dev' },
  { label: 'Manager', email: 'manager@leadflow.dev' },
  { label: 'Rep', email: 'rep1@leadflow.dev' },
];

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      const next = params.get('next');
      router.replace(next?.startsWith('/') && !next.startsWith('//') ? next : '/leads');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-sidebar px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <Logo />
          <p className="text-sm text-muted-foreground">AI-scored leads, routed to the right rep in seconds.</p>
        </div>
        <Card>
          <CardContent className="pt-5">
            <form onSubmit={submit} className="space-y-4" noValidate>
              <Field label="Email" htmlFor="email">
                <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </Field>
              <Field label="Password" htmlFor="password">
                <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </Field>
              {error && (
                <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" loading={busy}>
                Sign in
              </Button>
            </form>
          </CardContent>
        </Card>
        <div className="rounded-lg border border-dashed bg-card/60 p-3 text-xs text-muted-foreground">
          <p className="mb-2 font-medium text-foreground">Demo accounts · password Demo1234!</p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO.map((d) => (
              <button
                key={d.email}
                type="button"
                className="rounded-md border bg-card px-2 py-1 hover:bg-accent"
                onClick={() => {
                  setEmail(d.email);
                  setPassword('Demo1234!');
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
