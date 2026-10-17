'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { api, ApiError, onUnauthenticated } from '@/lib/api';
import type { Role } from '@/lib/shared';
import type { SessionUser } from '@/lib/types';

interface AuthContextValue {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  user: SessionUser | null;
  login(email: string, password: string): Promise<SessionUser>;
  logout(): Promise<void>;
  /** ADMIN > MANAGER > REP. */
  atLeast(role: Role): boolean;
}

const RANK: Record<Role, number> = { REP: 1, MANAGER: 2, ADMIN: 3 };
const AuthContext = React.createContext<AuthContextValue | null>(null);

/** The session is an httpOnly cookie; `/me` tells us whether it is valid and who we are. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const me = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api<SessionUser>('/me');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
  });

  React.useEffect(
    () =>
      onUnauthenticated(() => {
        queryClient.setQueryData(['me'], null);
      }),
    [queryClient],
  );

  const login = React.useCallback(
    async (email: string, password: string) => {
      await api('/auth/login', { body: { email, password } });
      // Drop the previous user's data, but keep the `me` entry its observer is subscribed to.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
      const user = await api<SessionUser>('/me');
      queryClient.setQueryData(['me'], user);
      return user;
    },
    [queryClient],
  );

  const logout = React.useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    queryClient.setQueryData(['me'], null);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    router.push('/login');
  }, [queryClient, router]);

  const user = me.data ?? null;
  const value: AuthContextValue = {
    status: me.isPending ? 'loading' : user ? 'authenticated' : 'unauthenticated',
    user,
    login,
    logout,
    atLeast: (role) => !!user && RANK[user.role] >= RANK[role],
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
