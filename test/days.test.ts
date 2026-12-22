import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayLabel, isDay, todayIn } from '../src/days.ts';

test('a day is a real calendar day in YYYY-MM-DD', () => {
  assert.equal(isDay('2026-12-24'), true);
  assert.equal(isDay('2026-02-29'), false);
  assert.equal(isDay('2026-13-01'), false);
  assert.equal(isDay('24/12/2026'), false);
  assert.equal(isDay(null), false);
});

test('today is taken in the time zone given', () => {
  const justAfterMidnightInSeoul = new Date('2026-12-21T16:30:00Z'); // 2026-12-22 01:30 in Seoul
  assert.equal(todayIn('Asia/Seoul', justAfterMidnightInSeoul), '2026-12-22');
  assert.equal(todayIn('UTC', justAfterMidnightInSeoul), '2026-12-21');
});

test('a day is labelled without a time zone moving it', () => {
  assert.equal(dayLabel('2026-12-24'), 'Thursday, 24 December 2026');
});
