'use client';

import { X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

/** Free-text tags: Enter or comma adds, Backspace on an empty input removes the last one. */
export function TagInput({ id, value, onChange, placeholder, disabled, transform = (s) => s }: { id: string; value: string[]; onChange: (v: string[]) => void; placeholder?: string; disabled?: boolean; transform?: (s: string) => string }) {
  const [draft, setDraft] = useState('');
  const add = (raw: string) => {
    const tags = raw.split(',').map((s) => transform(s.trim())).filter(Boolean);
    const next = [...value];
    for (const t of tags) if (!next.includes(t)) next.push(t);
    onChange(next);
    setDraft('');
  };
  return (
    <div className={cn('flex min-h-9 flex-wrap items-center gap-1 rounded-md border border-input bg-card px-1.5 py-1 shadow-xs focus-within:outline-2 focus-within:outline-ring', disabled && 'opacity-60')}>
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-0.5 rounded bg-accent px-1.5 py-0.5 text-xs text-accent-foreground">
          {t}
          {!disabled && (
            <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="rounded hover:text-destructive">
              <X className="size-3" />
            </button>
          )}
        </span>
      ))}
      <input
        id={id}
        disabled={disabled}
        value={draft}
        placeholder={value.length ? '' : placeholder}
        onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (draft.trim()) add(draft);
          } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => draft.trim() && add(draft)}
        className="min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
}
