'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { PageHeader } from '@/components/shell/app-shell';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useTeams, useUsers } from '@/lib/queries';
import { ROLES, type Role } from '@/lib/shared';
import type { Team, User } from '@/lib/types';
import { cn } from '@/lib/utils';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function Capacity({ open, max }: { open: number; max: number }) {
  const pct = max ? Math.min(100, (open / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2" title={`${open} of ${max} open leads`}>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={open} aria-label="Open leads">
        <div className={cn('h-full rounded-full', pct >= 100 ? 'bg-destructive' : pct >= 80 ? 'bg-warning' : 'bg-primary')} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs tabular-nums text-muted-foreground">
        {open}/{max}
      </span>
    </div>
  );
}

interface UserDraft {
  email: string;
  name: string;
  role: Role;
  password: string;
  active: boolean;
  maxOpenLeads: number;
  timezone: string;
  workStart: string;
  workEnd: string;
  workDays: number[];
  weight: number;
  teamIds: string[];
}

function UserForm({ user, teams, onDone }: { user?: User; teams: Team[]; onDone: () => void }) {
  const qc = useQueryClient();
  const [d, setD] = useState<UserDraft>(
    user
      ? { ...user, password: '', teamIds: user.teams.map((t) => t.id) }
      : { email: '', name: '', role: 'REP', password: '', active: true, maxOpenLeads: 50, timezone: 'UTC', workStart: '09:00', workEnd: '17:00', workDays: [1, 2, 3, 4, 5], weight: 1, teamIds: [] },
  );
  const save = useMutation({
    mutationFn: () => {
      const { password, ...rest } = d;
      const body = { ...rest, ...(password ? { password } : {}) };
      return user ? api(`/users/${user.id}`, { method: 'PATCH', body }) : api('/users', { body: { ...body, password } });
    },
    onSuccess: () => {
      toast.success(user ? 'User updated' : 'User created');
      void qc.invalidateQueries({ queryKey: ['users'] });
      void qc.invalidateQueries({ queryKey: ['teams'] });
      onDone();
    },
  });
  const fe = save.error instanceof ApiError ? save.error.fieldErrors : {};
  const num = (k: 'maxOpenLeads' | 'weight') => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: Number(e.target.value) });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" htmlFor="u-name" error={fe.name}>
          <Input id="u-name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} required />
        </Field>
        <Field label="Email" htmlFor="u-email" error={fe.email}>
          <Input id="u-email" type="email" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} required />
        </Field>
        <Field label="Role" htmlFor="u-role">
          <NativeSelect id="u-role" value={d.role} onChange={(e) => setD({ ...d, role: e.target.value as Role })}>
            {ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={user ? 'New password (optional)' : 'Password'} htmlFor="u-password" error={fe.password}>
          <Input id="u-password" type="password" autoComplete="new-password" minLength={8} value={d.password} onChange={(e) => setD({ ...d, password: e.target.value })} required={!user} />
        </Field>
        <Field label="Max open leads" htmlFor="u-max" hint="Routing never exceeds this">
          <Input id="u-max" type="number" min={0} value={d.maxOpenLeads} onChange={num('maxOpenLeads')} />
        </Field>
        <Field label="Weight" htmlFor="u-weight" hint="For weighted rules">
          <Input id="u-weight" type="number" min={1} max={100} value={d.weight} onChange={num('weight')} />
        </Field>
        <Field label="Time zone" htmlFor="u-tz" error={fe.timezone}>
          <Input id="u-tz" value={d.timezone} onChange={(e) => setD({ ...d, timezone: e.target.value })} placeholder="Europe/Berlin" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Starts" htmlFor="u-start">
            <Input id="u-start" type="time" value={d.workStart} onChange={(e) => setD({ ...d, workStart: e.target.value })} />
          </Field>
          <Field label="Ends" htmlFor="u-end">
            <Input id="u-end" type="time" value={d.workEnd} onChange={(e) => setD({ ...d, workEnd: e.target.value })} />
          </Field>
        </div>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Working days</legend>
        <div className="flex flex-wrap gap-1">
          {DAYS.map((day, i) => {
            const n = i + 1;
            const on = d.workDays.includes(n);
            return (
              <button key={day} type="button" aria-pressed={on} onClick={() => setD({ ...d, workDays: on ? d.workDays.filter((x) => x !== n) : [...d.workDays, n].sort() })} className={cn('rounded-md border px-2 py-1 text-xs', on ? 'border-primary bg-primary/10 text-primary' : 'text-muted-foreground')}>
                {day}
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Teams</legend>
        <div className="flex flex-wrap gap-3">
          {teams.map((t) => (
            <label key={t.id} className="inline-flex items-center gap-1.5 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={d.teamIds.includes(t.id)} onChange={(e) => setD({ ...d, teamIds: e.target.checked ? [...d.teamIds, t.id] : d.teamIds.filter((x) => x !== t.id) })} />
              {t.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={d.active} onChange={(e) => setD({ ...d, active: e.target.checked })} />
        Active (inactive users get no new leads)
      </label>
      {save.error && !Object.keys(fe).length && <p role="alert" className="text-sm text-destructive">{errorMessage(save.error)}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {user ? 'Save' : 'Create user'}
        </Button>
      </div>
    </form>
  );
}

function TeamDialog({ team, users, onDone }: { team?: Team; users: User[]; onDone: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(team?.name ?? '');
  const [members, setMembers] = useState<string[]>(team?.members.map((m) => m.id) ?? []);
  const save = useMutation({
    mutationFn: () => (team ? api(`/teams/${team.id}`, { method: 'PATCH', body: { name, memberIds: members } }) : api('/teams', { body: { name, memberIds: members } })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['teams'] });
      void qc.invalidateQueries({ queryKey: ['users'] });
      toast.success('Team saved');
      onDone();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Field label="Name" htmlFor="t-name">
        <Input id="t-name" value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Members</legend>
        <div className="grid max-h-60 gap-1.5 overflow-y-auto sm:grid-cols-2">
          {users.filter((u) => u.role === 'REP').map((u) => (
            <label key={u.id} className="inline-flex items-center gap-1.5 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={members.includes(u.id)} onChange={(e) => setMembers(e.target.checked ? [...members, u.id] : members.filter((x) => x !== u.id))} />
              {u.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending} disabled={!name.trim()}>
          Save team
        </Button>
      </div>
    </form>
  );
}

export default function TeamPage() {
  const { atLeast } = useAuth();
  const canEdit = atLeast('ADMIN');
  const users = useUsers();
  const teams = useTeams();
  const [editUser, setEditUser] = useState<User | 'new' | null>(null);
  const [editTeam, setEditTeam] = useState<Team | 'new' | null>(null);

  return (
    <>
      <PageHeader
        title="Team"
        description="Capacity, working hours and weights are what the routing engine checks for every lead."
        actions={
          canEdit && (
            <>
              <Button variant="outline" onClick={() => setEditTeam('new')}>
                <Plus /> Team
              </Button>
              <Button onClick={() => setEditUser('new')}>
                <UserPlus /> User
              </Button>
            </>
          )
        }
      />
      <div className="space-y-5">
        <div className="overflow-x-auto rounded-xl border bg-card">
          {!users.data ? (
            <Skeleton className="m-3 h-64" />
          ) : (
            <table className="w-full min-w-[800px] text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">User</th>
                  <th className="px-3 py-2 font-medium">Role</th>
                  <th className="px-3 py-2 font-medium">Teams</th>
                  <th className="px-3 py-2 font-medium">Open leads</th>
                  <th className="px-3 py-2 font-medium">Weight</th>
                  <th className="px-3 py-2 font-medium">Hours</th>
                  <th className="w-10 px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {users.data.map((u) => (
                  <tr key={u.id} className={cn(!u.active && 'opacity-50')}>
                    <td className="px-3 py-2">
                      <span className="flex items-center gap-2">
                        <Avatar name={u.name} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{u.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant={u.role === 'ADMIN' ? 'default' : 'secondary'}>{u.role.toLowerCase()}</Badge>
                      {!u.active && <Badge variant="outline" className="ml-1">inactive</Badge>}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{u.teams.map((t) => t.name).join(', ') || '—'}</td>
                    <td className="px-3 py-2">{u.role === 'REP' ? <Capacity open={u.openLeadCount} max={u.maxOpenLeads} /> : <span className="text-xs text-muted-foreground">—</span>}</td>
                    <td className="px-3 py-2 tabular-nums">{u.role === 'REP' ? u.weight : '—'}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {u.workStart}–{u.workEnd} {u.timezone}
                      <span className="block">{u.workDays.length === 7 ? 'Every day' : u.workDays.map((n) => DAYS[n - 1]).join(' ')}</span>
                    </td>
                    <td className="px-3 py-2">
                      {canEdit && (
                        <Button variant="ghost" size="icon" className="size-8" onClick={() => setEditUser(u)} aria-label={`Edit ${u.name}`}>
                          <Pencil />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {(teams.data ?? []).map((t) => (
            <Card key={t.id}>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>
                  {t.name} <span className="text-sm font-normal text-muted-foreground">· {t._count.rules} rules</span>
                </CardTitle>
                {canEdit && (
                  <Button variant="ghost" size="sm" onClick={() => setEditTeam(t)}>
                    <Pencil /> Edit
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {t.members.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2">
                        <Avatar name={m.name} className="size-6 text-[10px]" />
                        {m.name}
                      </span>
                      <Capacity open={m.openLeadCount} max={m.maxOpenLeads} />
                    </li>
                  ))}
                  {!t.members.length && <li className="text-sm text-muted-foreground">No members</li>}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
      <Dialog open={editUser !== null} onOpenChange={(o) => !o && setEditUser(null)}>
        <DialogContent title={editUser === 'new' ? 'New user' : 'Edit user'} className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          {editUser !== null && <UserForm key={editUser === 'new' ? 'new' : editUser.id} user={editUser === 'new' ? undefined : editUser} teams={teams.data ?? []} onDone={() => setEditUser(null)} />}
        </DialogContent>
      </Dialog>
      <Dialog open={editTeam !== null} onOpenChange={(o) => !o && setEditTeam(null)}>
        <DialogContent title={editTeam === 'new' ? 'New team' : 'Edit team'}>
          {editTeam !== null && <TeamDialog key={editTeam === 'new' ? 'new' : editTeam.id} team={editTeam === 'new' ? undefined : editTeam} users={users.data ?? []} onDone={() => setEditTeam(null)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
