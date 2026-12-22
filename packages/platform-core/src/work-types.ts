/** The kinds of work a project can be, in the order pages show them. */
export const WORK_TYPES = [
  'events',
  'research',
  'writing',
  'design',
  'technology',
  'fundraising',
] as const;
export type WorkType = (typeof WORK_TYPES)[number];
export const isWorkType = (value: string): value is WorkType =>
  (WORK_TYPES as readonly string[]).includes(value);
