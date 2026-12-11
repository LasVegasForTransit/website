// Which events the events pages list. The calendar holds a full year of
// recurring meetings, so listing every one buried the next few under months
// of repeats. The events page shows the featured event plus the next few
// within a short window, and the most recent past events. /events/upcoming/
// and /events/past/ list everything.

export const UPCOMING_WINDOW_DAYS = 60;
export const UPCOMING_MORE_LIMIT = 6;
export const PAST_LIMIT = 10;
export const COMING_UP_LIMIT = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

interface Listable {
  data: { date: Date; featured?: boolean | undefined };
}

export interface EventSelection<T> {
  featured: T | null;
  moreUpcoming: T[];
  /** Upcoming events left off the page. */
  hiddenUpcoming: number;
  past: T[];
  /** Past events left off the page. */
  hiddenPast: number;
}

/** Every upcoming event, soonest first, and every past event, newest first. */
export function splitEvents<T extends Listable>(
  entries: readonly T[],
  now: Date = new Date(),
): { upcoming: T[]; past: T[] } {
  const nowMs = now.getTime();
  return {
    upcoming: entries
      .filter((entry) => entry.data.date.getTime() >= nowMs)
      .sort((a, b) => a.data.date.getTime() - b.data.date.getTime()),
    past: entries
      .filter((entry) => entry.data.date.getTime() < nowMs)
      .sort((a, b) => b.data.date.getTime() - a.data.date.getTime()),
  };
}

export function selectListedEvents<T extends Listable>(
  entries: readonly T[],
  now: Date = new Date(),
): EventSelection<T> {
  const { upcoming, past } = splitEvents(entries, now);

  // The featured event always shows, even when it is outside the window, so
  // the page is never empty while something is scheduled.
  const featured = upcoming.find((entry) => entry.data.featured) ?? upcoming[0] ?? null;
  const windowEnd = now.getTime() + UPCOMING_WINDOW_DAYS * DAY_MS;
  const moreUpcoming = upcoming
    .filter((entry) => entry !== featured && entry.data.date.getTime() <= windowEnd)
    .slice(0, UPCOMING_MORE_LIMIT);

  return {
    featured,
    moreUpcoming,
    hiddenUpcoming: upcoming.length - moreUpcoming.length - (featured ? 1 : 0),
    past: past.slice(0, PAST_LIMIT),
    hiddenPast: Math.max(0, past.length - PAST_LIMIT),
  };
}

/** The next few events after the one a visitor is looking at. */
export function selectComingUp<T extends Listable>(
  entries: readonly T[],
  isCurrent: (entry: T) => boolean,
  now: Date = new Date(),
): T[] {
  return splitEvents(entries, now)
    .upcoming.filter((entry) => !isCurrent(entry))
    .slice(0, COMING_UP_LIMIT);
}
