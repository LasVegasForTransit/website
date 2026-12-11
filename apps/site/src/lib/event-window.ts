// Which events the events page lists. The calendar holds a full year of
// recurring meetings, so listing every one buried the next few under months
// of repeats. The page shows the featured event plus the next few within a
// short window, and the most recent past events. The full schedule stays in
// Google Calendar, which the page links to.

export const UPCOMING_WINDOW_DAYS = 60;
export const UPCOMING_MORE_LIMIT = 6;
export const PAST_LIMIT = 10;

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
}

export function selectListedEvents<T extends Listable>(
  entries: readonly T[],
  now: Date = new Date(),
): EventSelection<T> {
  const nowMs = now.getTime();
  const upcoming = entries
    .filter((entry) => entry.data.date.getTime() >= nowMs)
    .sort((a, b) => a.data.date.getTime() - b.data.date.getTime());
  const past = entries
    .filter((entry) => entry.data.date.getTime() < nowMs)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

  // The featured event always shows, even when it is outside the window, so
  // the page is never empty while something is scheduled.
  const featured = upcoming.find((entry) => entry.data.featured) ?? upcoming[0] ?? null;
  const windowEnd = nowMs + UPCOMING_WINDOW_DAYS * DAY_MS;
  const moreUpcoming = upcoming
    .filter((entry) => entry !== featured && entry.data.date.getTime() <= windowEnd)
    .slice(0, UPCOMING_MORE_LIMIT);

  return {
    featured,
    moreUpcoming,
    hiddenUpcoming: upcoming.length - moreUpcoming.length - (featured ? 1 : 0),
    past: past.slice(0, PAST_LIMIT),
  };
}
