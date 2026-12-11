// Broad kinds of event for the filters on the full event lists. The calendar
// has no category field, so the kind comes from words in the title. A title
// that matches no rule counts as a community event.

export interface EventCategory {
  key: string;
  label: string;
}

const RULES: readonly (EventCategory & { pattern: RegExp })[] = [
  {
    key: 'lvbt-meetings',
    label: 'LVBT meetings',
    pattern: /\blvbt\b.*\b(meeting|board)\b/i,
  },
  {
    key: 'public-meetings',
    label: 'Public meetings',
    pattern:
      /\b(rtc|commission(ers)?|council|regents|legislat\w*|hearing|board of|public meeting)\b/i,
  },
  {
    key: 'socials',
    label: 'Socials',
    pattern: /\b(social|happy hour|book club|mixer)\b/i,
  },
];

const COMMUNITY: EventCategory = { key: 'community', label: 'Community events' };

// The filter order, which stays the same on every list.
export const EVENT_CATEGORIES: readonly EventCategory[] = [
  ...RULES.map(({ key, label }) => ({ key, label })),
  COMMUNITY,
];

export function eventCategory(title: string): EventCategory {
  const rule = RULES.find(({ pattern }) => pattern.test(title));
  return rule ? { key: rule.key, label: rule.label } : COMMUNITY;
}
