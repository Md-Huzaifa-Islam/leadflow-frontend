import { describe, expect, it } from 'vitest';
import { toSearch } from './api';
import { formatMinutes, formatMs, leadName, timeAgo } from './display';
import { describeGroup, evaluateGroup } from './shared';

describe('toSearch', () => {
  it('drops empty values and joins arrays', () => {
    expect(toSearch({ q: 'ada', tier: ['HOT', 'WARM'], owner: undefined, status: [], source: '', page: 2 })).toBe('?q=ada&tier=HOT%2CWARM&page=2');
    expect(toSearch({})).toBe('');
  });
});

describe('display helpers', () => {
  it('formats durations', () => {
    expect(formatMinutes(null)).toBe('—');
    expect(formatMinutes(0.5)).toBe('30 s');
    expect(formatMinutes(4.25)).toBe('4.3 min');
    expect(formatMinutes(18)).toBe('18 min');
    expect(formatMinutes(150)).toBe('2.5 h');
    expect(formatMs(850)).toBe('850 ms');
    expect(formatMs(1469)).toBe('1.5 s');
  });

  it('formats relative times', () => {
    const now = Date.parse('2026-10-17T12:00:00Z');
    expect(timeAgo('2026-10-17T11:59:50Z', now)).toBe('just now');
    expect(timeAgo('2026-10-17T11:50:00Z', now)).toBe('10 min. ago');
    expect(timeAgo('2026-10-17T09:00:00Z', now)).toBe('3 hr. ago');
  });

  it('names a lead from its name or email', () => {
    expect(leadName({ firstName: 'Ada', lastName: null, email: 'x@y.io' })).toBe('Ada');
    expect(leadName({ firstName: null, lastName: null, email: 'grace@navy.mil' })).toBe('grace');
  });
});

describe('rule evaluator (copied from the backend)', () => {
  const group = { combinator: 'AND' as const, rules: [{ field: 'country' as const, op: 'in' as const, value: ['DE', 'FR'] }, { combinator: 'OR' as const, rules: [{ field: 'tier' as const, op: 'eq' as const, value: 'HOT' }, { field: 'score' as const, op: 'gte' as const, value: 75 }] }] };
  it('evaluates nested AND/OR groups', () => {
    expect(evaluateGroup(group, { country: 'de', tier: 'WARM', score: 80 })).toBe(true);
    expect(evaluateGroup(group, { country: 'US', tier: 'HOT' })).toBe(false);
    expect(evaluateGroup({ combinator: 'AND', rules: [] }, {})).toBe(true);
  });
  it('describes rules in plain language', () => {
    expect(describeGroup(group)).toBe('country is one of DE, FR AND (tier equals HOT OR score ≥ 75)');
  });
});
