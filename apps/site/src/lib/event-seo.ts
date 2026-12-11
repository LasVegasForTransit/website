import { TIMEZONE, formatEventTime } from './event-time';
import { site } from './site';
import { truncate } from './truncate';

export interface EventSeoInput {
  id: string;
  data: {
    title: string;
    summary: string;
    date: Date;
    allDay?: boolean | undefined;
  };
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: TIMEZONE,
});

const metaTitleDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: TIMEZONE,
});

function eventDateLabel(event: EventSeoInput): string {
  return dateFormatter.format(event.data.date);
}

function eventMetaDateLabel(event: EventSeoInput): string {
  return metaTitleDateFormatter.format(event.data.date);
}

// The event name leads so search results and link previews show the whole
// name; the date follows. 48 characters fits every recurring event name in
// full while keeping the full page title near 80 characters with the site name.
export function eventMetaTitle(event: EventSeoInput): string {
  const date = eventMetaDateLabel(event);
  const titleBudget = 48 - date.length - 3;
  const title = truncate(event.data.title, titleBudget, {
    ellipsis: '...',
    reserveEllipsisWidth: true,
    normalizeWhitespace: true,
  });
  return `${title} · ${date}`;
}

// Calendar summaries are written for the event page, not for search. Some are
// notes ("Note: ending time varies..."), lead-ins that end in a colon before a
// list, or just the title again. Those don't stand on their own, so the event
// page hides them and the description leaves them out.
export function usableEventSummary(event: {
  data: { title: string; summary: string };
}): string | null {
  const summary = event.data.summary.trim().replace(/\s+/g, ' ');
  const usable =
    summary &&
    !summary.endsWith(':') &&
    !/^note:/i.test(summary) &&
    summary.toLowerCase() !== event.data.title.trim().toLowerCase();
  return usable ? summary : null;
}

// The description always opens with what, when and who, then adds the summary
// when it says something on its own.
export function eventMetaDescription(event: EventSeoInput): string {
  const when = event.data.allDay
    ? eventDateLabel(event)
    : `${eventDateLabel(event)} at ${formatEventTime(event.data.date)}`;
  const context = `Join ${site.shortName} on ${when} for ${event.data.title}.`;
  const summary = usableEventSummary(event);
  if (!summary) return context;
  return truncate(`${context} ${summary}`, 160, { normalizeWhitespace: true });
}
