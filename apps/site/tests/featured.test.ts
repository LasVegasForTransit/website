import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FEATURE_LIMIT, isFeatureLive, selectFeatures } from '../src/lib/featured';

const now = new Date('2026-12-11T20:00:00Z');

void test('a feature shows only inside its window', () => {
  assert.equal(isFeatureLive({ order: 0 }, now), true);
  assert.equal(isFeatureLive({ order: 0, showFrom: new Date('2026-12-12T00:00:00Z') }, now), false);
  assert.equal(
    isFeatureLive({ order: 0, showUntil: new Date('2026-12-11T19:59:59Z') }, now),
    false,
  );
  assert.equal(
    isFeatureLive(
      {
        order: 0,
        showFrom: new Date('2026-10-01T00:00:00Z'),
        showUntil: new Date('2027-01-01T00:00:00Z'),
      },
      now,
    ),
    true,
  );
});

void test('live features are sorted by order and capped', () => {
  const entry = (id: string, order: number, showUntil?: string) => ({
    id,
    data: { order, showUntil: showUntil ? new Date(showUntil) : undefined },
  });
  const picked = selectFeatures(
    [
      entry('late', 3),
      entry('expired', 0, '2026-10-09T07:00:00Z'),
      entry('first', 1),
      entry('second', 2),
    ],
    now,
  );
  assert.deepEqual(
    picked.map((p) => p.id),
    ['first', 'second'],
  );
  assert.equal(picked.length <= FEATURE_LIMIT, true);
});
