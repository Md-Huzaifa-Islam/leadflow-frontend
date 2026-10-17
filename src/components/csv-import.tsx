'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { FileUp } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/input';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';

const FIELDS = [
  ['email', 'Email *'],
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
  ['companyName', 'Company'],
  ['title', 'Job title'],
  ['phone', 'Phone'],
  ['country', 'Country'],
  ['message', 'Message'],
] as const;

interface Preview {
  headers: string[];
  sample: Array<Record<string, string>>;
  totalRows: number;
}
interface ImportJob {
  id: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  total: number;
  succeeded: number;
  failed: number;
  errors: Array<{ row: number; error: string }>;
}

const guess = (headers: string[], field: string) =>
  headers.find((h) => h.toLowerCase().replace(/[^a-z]/g, '') === field.toLowerCase()) ??
  headers.find((h) => h.toLowerCase().includes(field === 'companyName' ? 'company' : field === 'firstName' ? 'first' : field === 'lastName' ? 'last' : field.toLowerCase())) ??
  '';

/** Upload → map columns → preview → background import with a per-row error report. */
export function CsvImport() {
  const [file, setFile] = useState<File | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [importId, setImportId] = useState<string | null>(null);

  const preview = useMutation({
    mutationFn: (f: File) => {
      const form = new FormData();
      form.set('file', f);
      return api<Preview>('/imports/csv/preview', { form });
    },
    onSuccess: (p) => setMapping(Object.fromEntries(FIELDS.map(([f]) => [f, guess(p.headers, f)]).filter(([, h]) => h))),
  });
  const upload = useMutation({
    mutationFn: () => {
      const form = new FormData();
      form.set('file', file!);
      form.set('mapping', JSON.stringify(mapping));
      return api<ImportJob>('/imports/csv', { form });
    },
    onSuccess: (job) => setImportId(job.id),
  });
  const job = useQuery({
    queryKey: ['import', importId],
    queryFn: () => api<ImportJob>(`/imports/${importId}`),
    enabled: !!importId,
    refetchInterval: (q) => (q.state.data && ['COMPLETED', 'FAILED'].includes(q.state.data.status) ? false : 800),
  });

  const reset = () => {
    setFile(null);
    setImportId(null);
    preview.reset();
    upload.reset();
  };

  if (importId) {
    const j = job.data;
    return (
      <div className="space-y-3" aria-live="polite">
        <p className="text-sm">
          {!j || j.status === 'PENDING' || j.status === 'RUNNING' ? 'Importing…' : j.status === 'COMPLETED' ? 'Import finished.' : 'Import failed.'}
          {j && (
            <span className="ml-2 text-muted-foreground">
              {j.succeeded} queued · {j.failed} rejected of {j.total}
            </span>
          )}
        </p>
        {j && j.errors.length > 0 && (
          <div className="max-h-48 overflow-y-auto rounded-md border text-xs">
            <table className="w-full">
              <thead className="bg-muted/40 text-left">
                <tr>
                  <th className="px-2 py-1">Row</th>
                  <th className="px-2 py-1">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {j.errors.map((e) => (
                  <tr key={e.row}>
                    <td className="px-2 py-1 tabular-nums">{e.row}</td>
                    <td className="px-2 py-1 text-destructive">{e.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted-foreground">Valid rows go through dedup, enrichment, scoring and routing like any other lead.</p>
        <Button variant="outline" size="sm" onClick={reset}>
          Import another file
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <label className={cn('flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-6 text-center text-sm hover:bg-muted/40', preview.isPending && 'opacity-60')}>
        <FileUp className="size-5 text-muted-foreground" aria-hidden />
        <span className="font-medium">{file ? file.name : 'Choose a CSV file'}</span>
        <span className="text-xs text-muted-foreground">Up to 5 MB / 10,000 rows, with a header row</span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setFile(f);
              preview.mutate(f);
            }
          }}
        />
      </label>
      {preview.error && <p className="text-sm text-destructive">{errorMessage(preview.error)}</p>}
      {preview.data && (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            {FIELDS.map(([field, label]) => (
              <label key={field} className="flex items-center justify-between gap-2 text-sm">
                {label}
                <NativeSelect className="h-8 w-44 text-xs" value={mapping[field] ?? ''} onChange={(e) => setMapping({ ...mapping, [field]: e.target.value })}>
                  <option value="">— skip —</option>
                  {preview.data.headers.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </NativeSelect>
              </label>
            ))}
          </div>
          <div className="overflow-x-auto rounded-md border text-xs">
            <table className="w-full">
              <thead className="bg-muted/40 text-left">
                <tr>
                  {preview.data.headers.map((h) => (
                    <th key={h} className="whitespace-nowrap px-2 py-1">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {preview.data.sample.map((row, i) => (
                  <tr key={i}>
                    {preview.data.headers.map((h) => (
                      <td key={h} className="whitespace-nowrap px-2 py-1">
                        {row[h]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {upload.error && <p className="text-sm text-destructive">{errorMessage(upload.error)}</p>}
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{preview.data.totalRows.toLocaleString()} rows</span>
            <Button onClick={() => upload.mutate()} loading={upload.isPending} disabled={!mapping.email}>
              Import {preview.data.totalRows.toLocaleString()} rows
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
