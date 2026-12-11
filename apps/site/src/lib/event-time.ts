// Temporal helpers for the event surfaces — relative-date labels, "live
// now" detection, and the "today" boundary check. Centralised here so
// EventCard, the detail page, and any future surface
// share the same definitions of "soon" and "in progress".
//
// All comparisons run in America/Los_Angeles. The Valley is in PT, the
// audience is local, and a visitor opening the page from another zone
// still expects "Today" to mean the event's local day — not theirs.
// Structural timing shape — only the fields the relative-label logic reads.
// Deliberately free of astro:content types so this module is safe to import
// from a browser <script>; the labels are recomputed client-side at view time
// (see src/scripts/event-relative.ts) so a card built days ago stays accurate.
interface EventTiming {
  date: Date;
  endDate?: Date | undefined;
}

// The Valley is in PT; "Today" / displayed times are always in this zone
// regardless of the visitor's locale. Shared by every event surface.
export const TIMEZONE = 'America/Los_Angeles';
const DAY_MS = 24 * 60 * 60 * 1000;
// Fallback duration when an event omits endDate. Matches the implicit
// "about an hour" of the general-meeting template; revisit if the
// content model grows multi-hour events without explicit endDates.
const ASSUMED_DURATION_MS = 60 * 60 * 1000;

const ymdFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// YYYY-MM-DD in PT for a given Date. Used to compare two moments as
// "same day" without DST off-by-one surprises — Intl.DateTimeFormat
// resolves the timezone for us.
function ymdInZone(d: Date): string {
  return ymdFmt.format(d);
}

// The event time-of-day label ("7:00 PM PDT"), identical across the card and
// the detail page. Formatter hoisted so it's built once, not per render.
const timeFmt = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: TIMEZONE,
  timeZoneName: 'short',
});
export function formatEventTime(date: Date): string {
  return timeFmt.format(date);
}

// The time label for an event, or "All day" for a whole-day calendar entry.
// All-day dates are stored as midnight Pacific, so formatting their time
// would show a misleading "12:00 AM".
export function formatEventTimeLabel(event: { date: Date; allDay?: boolean | undefined }): string {
  return event.allDay ? 'All day' : formatEventTime(event.date);
}

export function isToday(date: Date, now: Date = new Date()): boolean {
  return ymdInZone(date) === ymdInZone(now);
}

// True if the event has started and hasn't ended. Uses endDate when
// present; falls back to a one-hour window when absent so a meeting
// without an explicit endDate still surfaces "Live now" while in
// progress instead of jumping straight to "ended".
export function isHappeningNow(event: EventTiming, now: Date = new Date()): boolean {
  if (event.date > now) return false;
  const end = event.endDate ?? new Date(event.date.getTime() + ASSUMED_DURATION_MS);
  return end >= now;
}

// Discriminated union so consumers can branch on the kind for styling
// (badges for live/today, inline copy for the softer cases) without
// re-deriving from the text.
export type RelativeLabel =
  | { kind: 'live'; text: 'Live now' }
  | { kind: 'today'; text: 'Today' }
  | { kind: 'tomorrow'; text: 'Tomorrow' }
  | { kind: 'days'; text: string } // "In N days", 2 ≤ N ≤ 7
  | { kind: 'week'; text: 'Next week' } // 8–14 days out
  | null;

export function relativeLabel(event: EventTiming, now: Date = new Date()): RelativeLabel {
  if (isHappeningNow(event, now)) return { kind: 'live', text: 'Live now' };
  if (event.date < now) return null; // past events: absolute date suffices

  if (isToday(event.date, now)) return { kind: 'today', text: 'Today' };

  // Round to nearest day after normalising both moments to their PT
  // midnight — guards against the off-by-one when "tomorrow" in PT is
  // less than 24h away from "now" measured in wall clock.
  const eventDay = new Date(`${ymdInZone(event.date)}T00:00:00Z`);
  const todayDay = new Date(`${ymdInZone(now)}T00:00:00Z`);
  const diffDays = Math.round((eventDay.getTime() - todayDay.getTime()) / DAY_MS);

  if (diffDays === 1) return { kind: 'tomorrow', text: 'Tomorrow' };
  if (diffDays > 1 && diffDays <= 7) return { kind: 'days', text: `In ${diffDays} days` };
  if (diffDays > 7 && diffDays <= 14) return { kind: 'week', text: 'Next week' };
  return null;
}
