'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { LiveEvent } from '@/lib/types';

export const LIVE_EVENT_TYPES: LiveEvent['type'][] = ['lead.created', 'lead.updated', 'lead.assigned', 'lead.unassigned', 'lead.status_changed', 'lead.sla_breached', 'lead.replied', 'lead.meeting_booked', 'lead.opted_out'];
type Listener = (e: LiveEvent) => void;
const listeners = new Set<Listener>();

/** Subscribe a component to raw live events (e.g. to highlight a freshly arrived row). */
export function useLiveListener(fn: Listener) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const l: Listener = (e) => ref.current(e);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
}

/**
 * One EventSource per tab (mounted in the app shell). Events only carry ids, so the hook
 * invalidates the affected queries in a short batch and the normal, role-filtered
 * endpoints are refetched.
 */
export function useLiveEvents() {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const source = new EventSource('/api/v1/stream', { withCredentials: true });
    const pending = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      timer = undefined;
      const leadIds = [...pending];
      pending.clear();
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({ queryKey: ['pipeline'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      void queryClient.invalidateQueries({ queryKey: ['followup-stats'] });
      for (const id of leadIds) void queryClient.invalidateQueries({ queryKey: ['lead', id] });
    };
    const onEvent = (msg: MessageEvent<string>) => {
      const event = JSON.parse(msg.data) as LiveEvent;
      listeners.forEach((l) => l(event));
      if (event.type === 'lead.sla_breached') {
        toast.warning('HOT lead SLA breached', { description: `${String(event.data?.ownerName ?? 'The owner')} didn't contact it within ${String(event.data?.minutes ?? '')} min; reassigning.` });
      }
      if (event.type === 'lead.unassigned') {
        toast.message('Lead sent to the unassigned queue', { description: String(event.data?.reason ?? '') });
      }
      if (event.type === 'lead.meeting_booked') {
        toast.success('Call booked', { description: event.data?.startsAt ? new Date(String(event.data.startsAt)).toLocaleString() : undefined });
      }
      pending.add(event.leadId);
      timer ??= setTimeout(flush, 400);
    };
    for (const type of LIVE_EVENT_TYPES) source.addEventListener(type, onEvent as EventListener);
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    return () => {
      source.close();
      if (timer) clearTimeout(timer);
    };
  }, [queryClient]);

  return connected;
}
