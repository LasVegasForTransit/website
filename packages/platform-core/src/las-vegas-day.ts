// Calendar days in Las Vegas, as `YYYY-MM-DD`. Due dates and closing dates are days, not times,
// so they mean the same thing to everyone who reads them.
import { formatDate, formatFullDate, TIME_ZONE } from './messages/index';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The day it is in Las Vegas at `now`. */
export function lasVegasDay(now: Date): string {
  return parts.format(now);
}

/** True for a real calendar day, so not `2026-02-30`. */
export function isDay(value: string): boolean {
  if (!DAY.test(value)) return false;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T12:00:00.000Z`) - Date.parse(`${from}T12:00:00.000Z`)) / 86_400_000,
  );
}

/** "Fri, Jan 8" */
export function formatDay(day: string): string {
  return formatDate(new Date(`${day}T20:00:00.000Z`));
}

/** "Jan 8, 2027" */
export function formatDayWithYear(day: string): string {
  return formatFullDate(new Date(`${day}T20:00:00.000Z`));
}
