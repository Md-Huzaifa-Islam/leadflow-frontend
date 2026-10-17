'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errorMessage, type Query } from './api';
import type { Stage } from './shared';
import type { LeadDetail, LeadRow, Page, SavedView, Team, User } from './types';

export interface LeadFilters {
  q?: string;
  status?: string[];
  stage?: string[];
  tier?: string[];
  owner?: string;
  source?: string;
  from?: string;
  to?: string;
}

export const useLeads = (filters: LeadFilters & { sort?: string; page?: number; pageSize?: number }) =>
  useQuery({
    queryKey: ['leads', filters],
    queryFn: ({ signal }) => api<Page<LeadRow>>('/leads', { query: filters as Query, signal }),
    placeholderData: keepPreviousData,
  });

export const useLead = (id: string) => useQuery({ queryKey: ['lead', id], queryFn: () => api<LeadDetail>(`/leads/${id}`) });

export const usePipeline = (filters: LeadFilters) =>
  useQuery({
    queryKey: ['pipeline', filters],
    queryFn: () => api<{ stages: Array<{ stage: Stage; count: number; leads: LeadRow[] }> }>('/leads/pipeline', { query: filters as Query }),
    placeholderData: keepPreviousData,
  });

export const useUsers = () => useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('/users'), staleTime: 60_000 });
export const useTeams = () => useQuery({ queryKey: ['teams'], queryFn: () => api<Team[]>('/teams'), staleTime: 60_000 });
export const useSavedViews = () => useQuery({ queryKey: ['saved-views'], queryFn: () => api<SavedView[]>('/saved-views') });

/** Invalidates everything that shows lead data after a change. */
export function useInvalidateLeads() {
  const qc = useQueryClient();
  return (id?: string) => {
    void qc.invalidateQueries({ queryKey: ['leads'] });
    void qc.invalidateQueries({ queryKey: ['pipeline'] });
    if (id) void qc.invalidateQueries({ queryKey: ['lead', id] });
  };
}

/** A mutation that toasts errors (and optionally success) and refreshes lead queries. */
export function useLeadMutation<V>(fn: (v: V) => Promise<unknown>, opts: { success?: string | ((v: V) => string); leadId?: (v: V) => string | undefined } = {}) {
  const invalidate = useInvalidateLeads();
  return useMutation({
    mutationFn: fn,
    onSuccess: (_d, v) => {
      if (opts.success) toast.success(typeof opts.success === 'function' ? opts.success(v) : opts.success);
    },
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: (_d, _e, v) => invalidate(opts.leadId?.(v)),
  });
}
