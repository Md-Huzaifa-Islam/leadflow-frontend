'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Code2, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { RoleGate } from '@/components/auth/require-auth';
import { useAuth } from '@/components/auth/auth-provider';
import { CopyButton } from '@/components/copy-button';
import { CsvImport } from '@/components/csv-import';
import { PageHeader } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { IntakeSource } from '@/lib/types';

const MAPPABLE = ['email', 'firstName', 'lastName', 'phone', 'title', 'companyName', 'message', 'country'] as const;

function SourceForm({ source, onDone }: { source?: IntakeSource; onDone: () => void }) {
  const qc = useQueryClient();
  const [key, setKey] = useState(source?.key ?? '');
  const [name, setName] = useState(source?.name ?? '');
  const [type, setType] = useState<IntakeSource['type']>(source?.type ?? 'FORM');
  const [fieldMap, setFieldMap] = useState<Record<string, string>>(source?.fieldMap ?? {});
  const [active, setActive] = useState(source?.active ?? true);
  const save = useMutation({
    mutationFn: () => {
      const map = Object.fromEntries(Object.entries(fieldMap).filter(([, v]) => v.trim()));
      return source ? api(`/intake-sources/${source.id}`, { method: 'PATCH', body: { name, fieldMap: map, active } }) : api('/intake-sources', { body: { key, name, type, fieldMap: map, active } });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['intake-sources'] });
      toast.success('Source saved');
      onDone();
    },
  });
  const fe = save.error instanceof ApiError ? save.error.fieldErrors : {};
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" htmlFor="s-name" error={fe.name}>
          <Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Key (in the URL)" htmlFor="s-key" error={fe.key}>
          <Input id="s-key" value={key} disabled={!!source} onChange={(e) => setKey(e.target.value.toLowerCase())} placeholder="landing-page" required />
        </Field>
        <Field label="Type" htmlFor="s-type">
          <NativeSelect id="s-type" value={type} disabled={!!source} onChange={(e) => setType(e.target.value as IntakeSource['type'])}>
            <option value="FORM">Form</option>
            <option value="WEBHOOK">Webhook</option>
            <option value="CSV">CSV</option>
          </NativeSelect>
        </Field>
      </div>
      {type === 'WEBHOOK' && (
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">Field map (JSON path in the payload)</legend>
          {MAPPABLE.map((f) => (
            <label key={f} className="flex items-center gap-2 text-sm">
              <span className="w-28 shrink-0 text-muted-foreground">{f}</span>
              <Input className="h-8 font-mono text-xs" placeholder={f === 'email' ? 'contact.email' : ''} value={fieldMap[f] ?? ''} onChange={(e) => setFieldMap({ ...fieldMap, [f]: e.target.value })} />
            </label>
          ))}
          <p className="text-xs text-muted-foreground">Leave empty to use common aliases (email, first_name, company…).</p>
        </fieldset>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Accepting leads
      </label>
      {save.error && !Object.keys(fe).length && <p className="text-sm text-destructive">{errorMessage(save.error)}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          Save
        </Button>
      </div>
    </form>
  );
}

function EmbedDialog({ source, onClose }: { source: IntakeSource; onClose: () => void }) {
  const embed = useQuery({ queryKey: ['embed', source.id], queryFn: () => api<{ endpoint: string; html: string }>(`/intake-sources/${source.id}/embed`) });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Embed “${source.name}”`} description="Paste this into any page. It posts straight to LeadFlow (CORS-enabled, idempotent)." className="max-w-2xl">
        {embed.data ? (
          <div className="space-y-3">
            <pre className="max-h-80 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px]">{embed.data.html}</pre>
            <div className="flex justify-end">
              <CopyButton value={embed.data.html} label="Copy snippet" />
            </div>
          </div>
        ) : (
          <Skeleton className="h-64" />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Sources() {
  const { atLeast } = useAuth();
  const canEdit = atLeast('ADMIN');
  const sources = useQuery({ queryKey: ['intake-sources'], queryFn: () => api<IntakeSource[]>('/intake-sources') });
  const [editing, setEditing] = useState<IntakeSource | 'new' | null>(null);
  const [embed, setEmbed] = useState<IntakeSource | null>(null);

  return (
    <>
      <PageHeader
        title="Lead sources"
        description="Every intake answers 202 in milliseconds and is stored raw for replay."
        actions={
          canEdit && (
            <Button onClick={() => setEditing('new')}>
              <Plus /> Source
            </Button>
          )
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-2">
          {!sources.data ? (
            <Skeleton className="h-64" />
          ) : (
            sources.data.map((s) => (
              <Card key={s.id} className={s.active ? '' : 'opacity-60'}>
                <CardContent className="flex flex-col gap-2 pt-5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{s.name}</span>
                      <Badge variant="secondary">{s.type.toLowerCase()}</Badge>
                      {!s.active && <Badge variant="outline">paused</Badge>}
                      <span className="text-xs text-muted-foreground">{s._count?.leads ?? 0} leads · {s._count?.events ?? 0} events</span>
                    </div>
                    {s.endpoint && <p className="mt-1 truncate font-mono text-xs text-muted-foreground">POST {s.endpoint}</p>}
                    {s.type === 'WEBHOOK' && Object.keys(s.fieldMap).length > 0 && (
                      <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">{Object.entries(s.fieldMap).map(([k, v]) => `${k}←${v}`).join('  ')}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {s.endpoint && <CopyButton value={s.endpoint} label="URL" />}
                    {s.type === 'FORM' && (
                      <Button variant="outline" size="sm" onClick={() => setEmbed(s)}>
                        <Code2 /> Embed
                      </Button>
                    )}
                    {canEdit && (
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}>
                        <Pencil />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
        <Card className="xl:self-start">
          <CardHeader>
            <CardTitle>Import CSV</CardTitle>
            <CardDescription>Map columns, preview, then import in the background.</CardDescription>
          </CardHeader>
          <CardContent>
            <CsvImport />
          </CardContent>
        </Card>
      </div>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title={editing === 'new' ? 'New source' : 'Edit source'} className="max-h-[90dvh] max-w-xl overflow-y-auto">
          {editing !== null && <SourceForm key={editing === 'new' ? 'new' : editing.id} source={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
      {embed && <EmbedDialog source={embed} onClose={() => setEmbed(null)} />}
    </>
  );
}

export default function Page() {
  return (
    <RoleGate role="MANAGER">
      <Sources />
    </RoleGate>
  );
}
