import assert from 'node:assert/strict';
import { test } from 'node:test';

import { eventCategory } from '../src/lib/event-category';

void test('event titles sort into broad categories', () => {
  const cases: [string, string][] = [
    ['LVBT General Member Meeting', 'lvbt-meetings'],
    ['LVBT General Meeting', 'lvbt-meetings'],
    ['LVBT Board of Directors Meeting', 'lvbt-meetings'],
    ['RTC Board of Commissioners Meeting', 'public-meetings'],
    ['Meetup @ RTC Board of Commissioners Meeting', 'public-meetings'],
    ['Vegas Urbanist Social Club', 'socials'],
    ['Clean Air Day', 'community'],
    ['LVBT @ Huntridge Park', 'community'],
    ["LVBT's First Walk Audit", 'community'],
    ['Race the RED LINE?', 'community'],
  ];
  for (const [title, key] of cases) assert.equal(eventCategory(title).key, key, title);
});
