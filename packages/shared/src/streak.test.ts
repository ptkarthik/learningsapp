import { describe, expect, it } from 'vitest';
import { addDays, computeStreak, dayInTimezone, isValidTimezone, startOfWeek } from './streak.js';

describe('computeStreak', () => {
  it('returns zero for no activity', () => {
    expect(computeStreak([], '2026-12-05')).toEqual({ current: 0, longest: 0, activeToday: false });
  });
  it('counts consecutive days ending today', () => {
    expect(computeStreak(['2026-12-03', '2026-12-04', '2026-12-05'], '2026-12-05')).toEqual({
      current: 3,
      longest: 3,
      activeToday: true,
    });
  });
  it('keeps the streak alive when today is not active yet but yesterday was', () => {
    expect(computeStreak(['2026-12-03', '2026-12-04'], '2026-12-05').current).toBe(2);
  });
  it('breaks the streak after a missed day', () => {
    expect(computeStreak(['2026-12-01', '2026-12-02', '2026-12-04'], '2026-12-06').current).toBe(0);
  });
  it('finds the longest historical run', () => {
    const r = computeStreak(
      ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-12-05'],
      '2026-12-05',
    );
    expect(r).toEqual({ current: 1, longest: 4, activeToday: true });
  });
  it('handles month and year boundaries', () => {
    expect(computeStreak(['2026-12-31', '2027-01-01'], '2027-01-01').current).toBe(2);
  });
});

describe('date helpers', () => {
  it('adds days across months', () => expect(addDays('2026-02-28', 1)).toBe('2026-03-01'));
  it('computes Monday start of week', () => {
    expect(startOfWeek('2026-12-05')).toBe('2026-11-30'); // Saturday -> Monday
    expect(startOfWeek('2026-11-30')).toBe('2026-11-30');
    expect(startOfWeek('2026-12-06')).toBe('2026-11-30'); // Sunday belongs to previous Monday
  });
  it('formats days in the learner timezone', () => {
    const instant = new Date('2026-12-05T20:00:00Z');
    expect(dayInTimezone(instant, 'UTC')).toBe('2026-12-05');
    expect(dayInTimezone(instant, 'Asia/Kolkata')).toBe('2026-12-06');
  });
  it('validates timezones', () => {
    expect(isValidTimezone('Asia/Kolkata')).toBe(true);
    expect(isValidTimezone('Mars/Olympus')).toBe(false);
  });
});
