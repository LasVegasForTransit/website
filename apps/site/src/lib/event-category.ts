// Broad kinds of event for the filters on the full event lists. The calendar
// has no category field, so the kind comes from words in the title. A title
// that matches no rule counts as a community event.

export interface EventCategory {
  key: string;
  label: string;
  // SVG body (24x24) from Material Design Icons, inlined because the live
  // events renderer builds HTML strings without astro-icon.
  icon: string;
}

// mdi:calendar-month-outline, for the "All events" button.
export const ALL_EVENTS_ICON =
  '<path fill="currentColor" d="M7 11h2v2H7zm14-6v14c0 1.11-.89 2-2 2H5a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h1V1h2v2h8V1h2v2h1a2 2 0 0 1 2 2M5 7h14V5H5zm14 12V9H5v10zm-4-6v-2h2v2zm-4 0v-2h2v2zm-4 2h2v2H7zm8 2v-2h2v2zm-4 0v-2h2v2z"/>';

const RULES: readonly (EventCategory & { pattern: RegExp })[] = [
  {
    key: 'lvbt-meetings',
    label: 'LVBT meetings',
    // mdi:account-group-outline
    icon: '<path fill="currentColor" d="M12 5a3.5 3.5 0 0 0-3.5 3.5A3.5 3.5 0 0 0 12 12a3.5 3.5 0 0 0 3.5-3.5A3.5 3.5 0 0 0 12 5m0 2a1.5 1.5 0 0 1 1.5 1.5A1.5 1.5 0 0 1 12 10a1.5 1.5 0 0 1-1.5-1.5A1.5 1.5 0 0 1 12 7M5.5 8A2.5 2.5 0 0 0 3 10.5c0 .94.53 1.75 1.29 2.18c.36.2.77.32 1.21.32s.85-.12 1.21-.32c.37-.21.68-.51.91-.87A5.42 5.42 0 0 1 6.5 8.5v-.28c-.3-.14-.64-.22-1-.22m13 0c-.36 0-.7.08-1 .22v.28c0 1.2-.39 2.36-1.12 3.31c.12.19.25.34.4.49a2.48 2.48 0 0 0 1.72.7c.44 0 .85-.12 1.21-.32c.76-.43 1.29-1.24 1.29-2.18A2.5 2.5 0 0 0 18.5 8M12 14c-2.34 0-7 1.17-7 3.5V19h14v-1.5c0-2.33-4.66-3.5-7-3.5m-7.29.55C2.78 14.78 0 15.76 0 17.5V19h3v-1.93c0-1.01.69-1.85 1.71-2.52m14.58 0c1.02.67 1.71 1.51 1.71 2.52V19h3v-1.5c0-1.74-2.78-2.72-4.71-2.95M12 16c1.53 0 3.24.5 4.23 1H7.77c.99-.5 2.7-1 4.23-1"/>',
    pattern: /\blvbt\b.*\b(meeting|board)\b/i,
  },
  {
    key: 'public-meetings',
    label: 'Public meetings',
    // mdi:bank-outline
    icon: '<path fill="currentColor" d="M6.5 10h-2v7h2zm6 0h-2v7h2zm8.5 9H2v2h19zm-2.5-9h-2v7h2zm-7-6.74L16.71 6H6.29zm0-2.26L2 6v2h19V6z"/>',
    pattern:
      /\b(rtc|commission(ers)?|council|regents|legislat\w*|hearing|board of|public meeting)\b/i,
  },
  {
    key: 'socials',
    label: 'Socials',
    // mdi:coffee-outline
    icon: '<path fill="currentColor" d="M2 21v-2h18v2zM20 8V5h-2v3zm0-5a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V3zm-4 2H6v8a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2z"/>',
    pattern: /\b(social|happy hour|book club|mixer)\b/i,
  },
];

const COMMUNITY: EventCategory = {
  key: 'community',
  label: 'Community events',
  // mdi:map-marker-outline
  icon: '<path fill="currentColor" d="M12 6.5A2.5 2.5 0 0 1 14.5 9a2.5 2.5 0 0 1-2.5 2.5A2.5 2.5 0 0 1 9.5 9A2.5 2.5 0 0 1 12 6.5M12 2a7 7 0 0 1 7 7c0 5.25-7 13-7 13S5 14.25 5 9a7 7 0 0 1 7-7m0 2a5 5 0 0 0-5 5c0 1 0 3 5 9.71C17 12 17 10 17 9a5 5 0 0 0-5-5"/>',
};

// The filter order, which stays the same on every list.
export const EVENT_CATEGORIES: readonly EventCategory[] = [
  ...RULES.map(({ key, label, icon }) => ({ key, label, icon })),
  COMMUNITY,
];

export function eventCategory(title: string): EventCategory {
  const rule = RULES.find(({ pattern }) => pattern.test(title));
  return rule ? { key: rule.key, label: rule.label, icon: rule.icon } : COMMUNITY;
}
