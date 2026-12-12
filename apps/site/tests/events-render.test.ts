import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LiveEventEntry } from '../src/lib/events-live';
import {
  renderEventDetail,
  renderEventsIndexBody,
  renderEventsListBody,
} from '../src/lib/events-render';

void test('a past event page drops its actions and points to what is coming up', () => {
  const now = new Date('2026-12-11T20:00:00Z');
  const entry = (slug: string, iso: string) => ({
    slug,
    stableId: slug,
    data: { title: slug, summary: '', date: new Date(iso) },
  });
  const past = entry('clean-air-day', '2026-10-07T07:00:00Z') as unknown as LiveEventEntry;
  const next = entry('member-meeting', '2026-12-14T02:00:00Z') as unknown as LiveEventEntry;

  const detail = renderEventDetail(past, null, 'https://lasvegasfortransit.org/events/x/', {
    now,
    comingUp: [next],
  });
  assert.match(detail, /This event has passed\.<\/p>/);
  assert.match(detail, /Coming up/);
  assert.match(detail, /\/events\/member-meeting\//);
  assert.doesNotMatch(detail, /Add to calendar/);
  assert.doesNotMatch(detail, /Location to be announced/);

  const alone = renderEventDetail(past, null, 'https://lasvegasfortransit.org/events/x/', { now });
  assert.match(alone, /See upcoming events/);

  const upcoming = renderEventsListBody([past, next], 'upcoming', now);
  assert.match(upcoming, /December 2026/);
  assert.match(upcoming, /member-meeting/);
  assert.doesNotMatch(upcoming, /clean-air-day/);
  assert.match(renderEventsListBody([past, next], 'past', now), /clean-air-day/);
});

void test('all-day events show the day with no time', () => {
  // Midnight is only how the date is stored. Visitors see the day with no time.
  const now = new Date('2026-10-01T00:00:00Z');
  const allDay = {
    slug: '2026-10-07-clean-air-day',
    stableId: 'clean-air-day',
    data: {
      title: 'Clean Air Day',
      summary: '',
      date: new Date('2026-10-07T07:00:00Z'),
      allDay: true,
    },
  } as unknown as LiveEventEntry;
  const detailHtml = renderEventDetail(allDay, null, 'https://lasvegasfortransit.org/events/x/', {
    now,
  });
  assert.match(detailHtml, /All day/);
  assert.doesNotMatch(detailHtml, /12:00/);
  const indexHtml = renderEventsIndexBody([allDay], now);
  assert.match(indexHtml, /All day/);
  assert.doesNotMatch(indexHtml, /12:00/);
});

void test('the full event lists offer one filter per kind of event', () => {
  const now = new Date('2026-12-11T20:00:00Z');
  const entry = (slug: string, title: string, iso: string) =>
    ({
      slug,
      stableId: slug,
      data: { title, summary: '', date: new Date(iso) },
    }) as unknown as LiveEventEntry;
  const html = renderEventsListBody(
    [
      entry('a', 'LVBT General Member Meeting', '2026-12-14T02:00:00Z'),
      entry('b', 'LVBT General Member Meeting', '2027-01-11T02:00:00Z'),
      entry('c', 'Vegas Urbanist Social Club', '2026-12-18T02:30:00Z'),
    ],
    'upcoming',
    now,
  );
  assert.match(html, /data-event-filter="" aria-pressed="true"><svg[^]*?<\/svg>All events/);
  assert.match(
    html,
    /data-event-filter="lvbt-meetings" aria-pressed="false"><svg[^]*?<\/svg>LVBT meetings/,
  );
  assert.match(html, /data-event-filter="socials" aria-pressed="false"><svg[^]*?<\/svg>Socials/);
  assert.match(html, /data-event-category="lvbt-meetings"/);
  const single = renderEventsListBody(
    [entry('a', 'LVBT General Member Meeting', '2026-12-14T02:00:00Z')],
    'upcoming',
    now,
  );
  assert.doesNotMatch(single, /data-event-filters/);
});
