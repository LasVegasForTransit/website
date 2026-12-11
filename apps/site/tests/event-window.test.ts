import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PAST_LIMIT, UPCOMING_MORE_LIMIT, selectListedEvents } from '../src/lib/event-window';

const now = new Date('2026-12-11T20:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const event = (id: string, days: number, featured = false) => ({
  id,
  data: { date: new Date(now.getTime() + days * DAY), featured },
});

void test('lists the next event plus a few more within the window', () => {
  const weekly = Array.from({ length: 40 }, (_, i) => event(`w${i}`, i * 7 + 1));
  const result = selectListedEvents(weekly, now);
  assert.equal(result.featured?.id, 'w0');
  assert.equal(result.moreUpcoming.length, UPCOMING_MORE_LIMIT);
  assert.deepEqual(
    result.moreUpcoming.map((e) => e.id),
    ['w1', 'w2', 'w3', 'w4', 'w5', 'w6'],
  );
  assert.equal(result.hiddenUpcoming, 40 - 1 - UPCOMING_MORE_LIMIT);
});

void test('leaves out events past the window', () => {
  const result = selectListedEvents([event('soon', 3), event('later', 90)], now);
  assert.equal(result.featured?.id, 'soon');
  assert.deepEqual(result.moreUpcoming, []);
  assert.equal(result.hiddenUpcoming, 1);
});

void test('keeps a featured or only event even when it is far out', () => {
  assert.equal(selectListedEvents([event('far', 120)], now).featured?.id, 'far');
  const featuredFar = selectListedEvents([event('soon', 3), event('gala', 120, true)], now);
  assert.equal(featuredFar.featured?.id, 'gala');
  assert.deepEqual(
    featuredFar.moreUpcoming.map((e) => e.id),
    ['soon'],
  );
  assert.equal(featuredFar.hiddenUpcoming, 0);
});

void test('lists only the most recent past events', () => {
  const past = Array.from({ length: 25 }, (_, i) => event(`p${i}`, -(i + 1)));
  const result = selectListedEvents(past, now);
  assert.equal(result.featured, null);
  assert.equal(result.past.length, PAST_LIMIT);
  assert.equal(result.past[0]?.id, 'p0');
});
