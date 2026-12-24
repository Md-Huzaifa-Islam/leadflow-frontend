'use client';

import { Activity, BarChart3, Building2, Columns3, Gauge, Inbox, MessageSquareText, Plug, Route, Sparkles, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth/auth-provider';
import { Logo } from '@/components/brand';
import type { Role } from '@/lib/shared';
import { cn } from '@/lib/utils';
import { UserMenu } from './user-menu';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  role?: Role;
}

const MAIN: NavItem[] = [
  { href: '/leads', label: 'Leads', icon: Inbox },
  { href: '/pipeline', label: 'Pipeline', icon: Columns3 },
  { href: '/dashboard', label: 'Dashboard', icon: BarChart3, role: 'MANAGER' },
];
const SETTINGS: NavItem[] = [
  { href: '/settings/routing', label: 'Routing', icon: Route, role: 'MANAGER' },
  { href: '/settings/scoring', label: 'Scoring', icon: Sparkles },
  { href: '/settings/followup', label: 'Follow-up', icon: MessageSquareText, role: 'MANAGER' },
  { href: '/settings/team', label: 'Team', icon: Users },
  { href: '/settings/sources', label: 'Sources', icon: Gauge, role: 'MANAGER' },
  { href: '/settings/integrations', label: 'Integrations', icon: Plug, role: 'MANAGER' },
];
const TOOLS: NavItem[] = [
  { href: '/ops', label: 'Ops', icon: Activity, role: 'MANAGER' },
  { href: '/mock-hubspot', label: 'Mock HubSpot', icon: Building2, role: 'MANAGER' },
];

export function SidebarContent({ live, onNavigate }: { live: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { atLeast } = useAuth();

  const renderItem = (item: NavItem) => {
    if (item.role && !atLeast(item.role)) return null;
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onNavigate}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
            active && 'bg-accent font-medium text-accent-foreground',
          )}
        >
          <item.icon className="size-4" aria-hidden />
          {item.label}
        </Link>
      </li>
    );
  };
  const section = (title: string, items: NavItem[]) => {
    const visible = items.filter((i) => !i.role || atLeast(i.role));
    if (!visible.length) return null;
    return (
      <div>
        <p className="mb-1 px-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground/80">{title}</p>
        <ul className="space-y-0.5">{visible.map(renderItem)}</ul>
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <div className="flex items-center justify-between px-1.5 pt-1">
        <Logo />
        <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground" title={live ? 'Live updates connected' : 'Reconnecting…'}>
          <span className={cn('size-2 rounded-full', live ? 'bg-success animate-pulse' : 'bg-muted-foreground/40')} aria-hidden />
          {live ? 'Live' : 'Offline'}
        </span>
      </div>
      <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto">
        <ul className="space-y-0.5">{MAIN.map(renderItem)}</ul>
        {section('Settings', SETTINGS)}
        {section('Tools', TOOLS)}
      </nav>
      <div className="border-t pt-3">
        <UserMenu />
      </div>
    </div>
  );
}
