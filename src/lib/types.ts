import type { LeadStatus, Role, Stage, Strategy, Tier } from './shared';
import type { ConditionGroup } from './shared';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  timezone: string;
  maxOpenLeads: number;
  openLeadCount: number;
}

export interface UserRef {
  id: string;
  name: string;
}

export interface LeadRow {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  title: string | null;
  companyName: string | null;
  domain: string | null;
  industry: string | null;
  sizeBand: string | null;
  country: string | null;
  source: string;
  status: LeadStatus;
  stage: Stage;
  score: number | null;
  tier: Tier | null;
  scoreReasons: string[] | null;
  nextAction: string | null;
  unassignedReason: string | null;
  firstContactedAt: string | null;
  assignedAt: string | null;
  createdAt: string;
  updatedAt: string;
  owner: UserRef | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type ActivityType =
  | 'CREATED' | 'DUPLICATE_MERGED' | 'ENRICHED' | 'SCORED' | 'ASSIGNED' | 'UNASSIGNED' | 'REASSIGNED'
  | 'SLA_BREACHED' | 'STAGE_CHANGED' | 'NOTE' | 'CALL' | 'EMAIL' | 'CRM_SYNCED'
  | 'MESSAGE_SENT' | 'MESSAGE_RECEIVED' | 'OPTED_OUT' | 'MEETING_BOOKED' | 'FOLLOWUP_STOPPED';

export interface Activity {
  id: string;
  type: ActivityType;
  payload: Record<string, unknown>;
  createdAt: string;
  actor: UserRef | null;
}

export interface Assignment {
  id: string;
  explanation: string;
  active: boolean;
  strategy: Strategy | null;
  latencyMs: number | null;
  createdAt: string;
  endedAt: string | null;
  user: UserRef;
  rule: UserRef | null;
}

export interface ScoreAttempt {
  id: string;
  provider: string;
  model: string;
  promptVersion: string;
  attempt: number;
  rawOutput: string;
  valid: boolean;
  error: string | null;
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  createdAt: string;
}

export interface LeadDetail extends Omit<LeadRow, 'owner'> {
  phone: string | null;
  message: string | null;
  websiteTitle: string | null;
  correlationId: string | null;
  crmExternalId: string | null;
  closedAt: string | null;
  owner: (UserRef & { email: string }) | null;
  activities: Activity[];
  assignments: Assignment[];
  scoreAttempts: ScoreAttempt[];
  intakeEvents: Array<{ id: string; status: string; createdAt: string; error: string | null; source: { key: string; name: string } }>;
  crmSyncLogs: CrmSyncLog[];
}

export interface CrmSyncLog {
  id: string;
  leadId: string | null;
  direction: 'PUSH' | 'PULL';
  provider: string;
  status: 'SUCCESS' | 'FAILED';
  externalId: string | null;
  detail: Record<string, unknown>;
  error: string | null;
  createdAt: string;
  lead?: { id: string; email: string } | null;
}

export interface User extends SessionUser {
  workStart: string;
  workEnd: string;
  workDays: number[];
  weight: number;
  createdAt: string;
  teams: UserRef[];
}

export interface Team {
  id: string;
  name: string;
  members: Array<Pick<User, 'id' | 'name' | 'email' | 'role' | 'active' | 'openLeadCount' | 'maxOpenLeads' | 'weight' | 'timezone'>>;
  _count: { rules: number };
}

export interface RoutingRule {
  id: string;
  name: string;
  priority: number;
  conditions: ConditionGroup;
  strategy: Strategy;
  teamId: string;
  territories: Record<string, string> | null;
  enabled: boolean;
  summary: string;
  team: UserRef;
  _count?: { assignments: number };
}

export interface SimulationResult {
  evaluated: Array<{ id: string; name: string; priority: number; matched: boolean }>;
  rule: { id: string; name: string; strategy: Strategy; teamId: string; conditions: string } | null;
  rep: { id: string; name: string; openLeadCount: number; maxOpenLeads: number } | null;
  offHours?: string[];
  explanation: string;
}

export interface ScoringProfile {
  industries: string[];
  sizes: string[];
  countries: string[];
  keywords: string[];
  promptVersion: string;
  slaHotMinutes: number;
}

export interface IntakeSource {
  id: string;
  key: string;
  type: 'FORM' | 'WEBHOOK' | 'CSV';
  name: string;
  fieldMap: Record<string, string>;
  active: boolean;
  endpoint: string | null;
  createdAt: string;
  _count?: { leads: number; events: number };
}

export interface WebhookEndpoint {
  id: string;
  url: string;
  events: string[];
  active: boolean;
  secretHint?: string;
  secret?: string;
  createdAt: string;
  _count?: { deliveries: number };
}

export interface WebhookDelivery {
  id: string;
  event: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  attempts: number;
  responseStatus: number | null;
  lastError: string | null;
  createdAt: string;
  deliveredAt: string | null;
}

export interface Analytics {
  from: string;
  to: string;
  totals: { leads: number; hot: number; won: number; unassignedNow: number; openNow: number };
  leadsPerDay: { sources: string[]; days: Array<Record<string, number | string>> };
  tierDistribution: Array<{ tier: string; count: number }>;
  speedToLead: { medianMinutes: number | null; p90Minutes: number | null; contacted: number };
  repWorkload: Array<{ id: string; name: string; active: boolean; teams: string[]; open: number; capacity: number }>;
  conversionBySource: Array<{ source: string; total: number; won: number; lost: number; rate: number }>;
  assignmentLatency: { p50Ms: number | null; p95Ms: number | null; count: number };
}

export interface QueueStats {
  queues: Array<{ name: string; counts: Record<'waiting' | 'active' | 'delayed' | 'failed' | 'completed' | 'paused', number> }>;
  workers: string[];
}

export interface FailedJob {
  id: string;
  queue: string;
  name: string;
  data: Record<string, unknown>;
  failedReason: string;
  stack: string | null;
  attemptsMade: number;
  createdAt: string;
  failedAt: string | null;
}

export interface IntakeEvent {
  id: string;
  status: 'RECEIVED' | 'PROCESSED' | 'DUPLICATE' | 'FAILED';
  error: string | null;
  rawPayload: Record<string, unknown>;
  correlationId: string;
  createdAt: string;
  source: { key: string; name: string; type: string };
  lead: { id: string; email: string } | null;
}

export interface MockContact {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  company: string | null;
  lifecycleStage: string;
  leadStatus: string | null;
  ownerEmail: string | null;
  leadScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavedView {
  id: string;
  name: string;
  filters: Record<string, unknown>;
}

export interface LiveEvent {
  type: 'lead.created' | 'lead.updated' | 'lead.assigned' | 'lead.unassigned' | 'lead.status_changed' | 'lead.sla_breached' | 'lead.replied' | 'lead.meeting_booked' | 'lead.opted_out';
  leadId: string;
  at: string;
  data?: Record<string, unknown>;
}
