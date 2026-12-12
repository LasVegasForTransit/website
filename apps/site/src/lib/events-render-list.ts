import { ALL_EVENTS_ICON, EVENT_CATEGORIES, eventCategory } from './event-category';
import { pastWhereLabel, whereLabel, type EventLocation } from './event-format';
import { formatEventTimeLabel, TIMEZONE } from './event-time';
import { splitEvents } from './event-window';
import { escapeHtml } from './html';
import { paths } from './paths';

// Row lists for the events page's past section and for the full lists at
// /events/upcoming/ and /events/past/.

const pastDateFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: TIMEZONE,
});

const monthFmt = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: TIMEZONE,
});

export interface EventRowEntry {
  slug: string;
  data: {
    title: string;
    date: Date;
    allDay?: boolean | undefined;
    location?: EventLocation | undefined;
  };
}

const rowDateFmt = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: TIMEZONE,
});

// Past rows show the full date. Upcoming rows sit under a month heading, so
// they show the weekday and time instead.
function rowDateLabel(entry: EventRowEntry, past: boolean): string {
  if (past) return pastDateFmt.format(entry.data.date);
  return `${rowDateFmt.format(entry.data.date)} · ${formatEventTimeLabel(entry.data)}`;
}

export function seeAllHtml(lead: string, href: string, label: string): string {
  const leadHtml = lead ? `${escapeHtml(lead)} ` : '';
  return `<p class="text-body-md text-on-surface-variant" data-events-more>${leadHtml}<a href="${escapeHtml(href)}" class="body-link font-bold">${escapeHtml(label)}</a></p>`;
}

// Filters by broad kind of event. Only kinds with events on this list get a
// button, and the buttons only show when there are at least two kinds.
function filterButtonsHtml(list: readonly EventRowEntry[]): string {
  const counts = new Map<string, number>();
  for (const entry of list) {
    const { key } = eventCategory(entry.data.title);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (counts.size < 2) return '';
  const chip =
    'press inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-2 border-outline px-3 py-1.5 text-sm font-semibold hover:bg-on-surface hover:text-surface focus-visible:bg-on-surface focus-visible:text-surface aria-pressed:bg-on-surface aria-pressed:text-surface';
  const icon = (body: string) =>
    `<svg viewBox="0 0 24 24" class="size-4 shrink-0" aria-hidden="true" focusable="false">${body}</svg>`;
  const buttons = EVENT_CATEGORIES.filter(({ key }) => counts.has(key))
    .map(
      ({ key, label, icon: body }) =>
        `<button type="button" class="${chip}" data-event-filter="${key}" aria-pressed="false">${icon(body)}${escapeHtml(label)} <span class="font-normal opacity-75">${String(counts.get(key))}</span></button>`,
    )
    .join('');
  return `<div role="group" aria-label="Show only" class="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:mb-10 md:flex-wrap md:overflow-visible md:px-0 md:pb-0" data-event-filters><button type="button" class="${chip}" data-event-filter="" aria-pressed="true">${icon(ALL_EVENTS_ICON)}All events <span class="font-normal opacity-75">${String(list.length)}</span></button>${buttons}</div>`;
}

export function eventRowsHtml(entries: readonly EventRowEntry[], past: boolean): string {
  return `<ul class="mt-8 border-y border-outline-variant/20">${entries
    .map((entry) => {
      const where = past ? pastWhereLabel(entry.data.location) : whereLabel(entry.data.location);
      const columns = past
        ? 'md:grid-cols-[9rem_minmax(0,1fr)_minmax(10rem,auto)]'
        : 'md:grid-cols-[13rem_minmax(0,1fr)_minmax(10rem,auto)]';
      return `<li data-event-category="${eventCategory(entry.data.title).key}"><a href="${escapeHtml(paths.event(entry.slug))}" class="press group -mx-4 grid gap-2 border-b border-outline-variant/20 px-4 py-5 no-underline transition-colors last:border-b-0 hover:bg-on-surface hover:text-surface focus-visible:bg-on-surface focus-visible:text-surface ${columns} md:items-baseline md:gap-6"><span class="text-body-sm text-on-surface-variant">${escapeHtml(rowDateLabel(entry, past))}</span><span class="text-title-md">${escapeHtml(entry.data.title)}</span><span class="text-body-sm text-on-surface-variant md:text-right">${escapeHtml(where)}</span></a></li>`;
    })
    .join('')}</ul>`;
}

/**
 * The full list behind /events/upcoming/ and /events/past/, grouped by
 * month so a year of recurring meetings stays scannable.
 */
export function renderEventsListBody(
  entries: readonly EventRowEntry[],
  kind: 'upcoming' | 'past',
  now: Date = new Date(),
): string {
  const list = splitEvents(entries, now)[kind];
  if (list.length === 0) {
    const empty = kind === 'upcoming' ? 'Nothing is scheduled right now.' : 'No past events yet.';
    return `<section class="max-w-2xl"><p class="text-body-lg leading-relaxed">${empty}</p>${seeAllHtml('', paths.events, 'Back to events')}</section>`;
  }
  const months = new Map<string, EventRowEntry[]>();
  for (const entry of list) {
    const month = monthFmt.format(entry.data.date);
    months.set(month, [...(months.get(month) ?? []), entry]);
  }
  return `${filterButtonsHtml(list)}${[...months]
    .map(
      ([month, rows]) =>
        `<section class="pb-10 md:pb-12" data-event-month><h2 class="text-headline-md">${escapeHtml(month)}</h2>${eventRowsHtml(rows, kind === 'past')}</section>`,
    )
    .join('')}`;
}
