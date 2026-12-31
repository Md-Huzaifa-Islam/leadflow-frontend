import { describe, expect, it } from 'vitest';
import { formatDelay, formatSeconds, groupSlotsByDay } from './followup';
import { renderTemplate, sequenceSchema, validateAiMessage } from './shared';

describe('follow-up helpers', () => {
  it('formats step delays', () => {
    expect(formatDelay(0)).toBe('Right away');
    expect(formatDelay(1440)).toBe('1 day later');
    expect(formatDelay(4320)).toBe('3 days later');
    expect(formatDelay(120)).toBe('2 h later');
    expect(formatDelay(45)).toBe('45 min later');
  });

  it('formats speed to lead', () => {
    expect(formatSeconds(null)).toBe('—');
    expect(formatSeconds(8.4)).toBe('8 s');
    expect(formatSeconds(600)).toBe('10 min');
    expect(formatSeconds(9000)).toBe('2.5 h');
  });

  it('groups slots by day in the given time zone', () => {
    const groups = groupSlotsByDay(['2027-03-02T15:00:00Z', '2027-03-02T15:30:00Z', '2027-03-03T16:00:00Z'], 'UTC');
    expect(groups.map((g) => g.slots.length)).toEqual([2, 1]);
    expect(groups[0]!.label).toContain('Mar 2');
  });
});

describe('shared follow-up contract (copied from the backend)', () => {
  it('requires the booking link in the first template step', () => {
    const r = sequenceSchema.safeParse({ name: 'x', channel: 'SMS', tiers: ['HOT'], steps: [{ delayMinutes: 0, mode: 'template', text: 'Hi {firstName}' }] });
    expect(r.success).toBe(false);
  });

  it('fills placeholders and validates AI text', () => {
    const text = renderTemplate('Hi {firstName}, book: {bookingLink}', { firstName: 'Ana', bookingLink: 'https://x.test/book/abc' } as never);
    expect(text).toBe('Hi Ana, book: https://x.test/book/abc');
    expect(validateAiMessage(text, 'https://x.test/book/abc')).toEqual([]);
    expect(validateAiMessage('Plans from $49. https://x.test/book/abc', 'https://x.test/book/abc')).not.toEqual([]);
  });
});
