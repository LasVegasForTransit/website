/** Type specimens for /brand/typography/. */

export const typeSamples = [
  {
    name: 'Display large',
    className: 'text-display-lg',
    spec: 'text-display-lg · 40–88px · weight 900',
    sample: 'We need you in the room.',
    use: 'Use for the biggest campaign or home-page headline.',
  },
  {
    name: 'Display medium',
    className: 'text-display-md',
    spec: 'text-display-md · 36–72px · weight 800',
    sample: 'Brand',
    use: 'Use for page titles.',
  },
  {
    name: 'Display small',
    className: 'text-display-sm',
    spec: 'text-display-sm · 30–48px · weight 800',
    sample: 'About Las Vegans for Better Transit',
    use: 'Use for page titles too long to fit at display medium, such as a full organization name.',
  },
  {
    name: 'Headline large',
    className: 'text-headline-lg',
    spec: 'text-headline-lg · 28–44px · weight 800',
    sample: 'Show up with facts and neighbors.',
    use: 'Use for the main sections of a page or document.',
  },
  {
    name: 'Headline medium',
    className: 'text-headline-md',
    spec: 'text-headline-md · 28px · weight 800',
    sample: 'Logos',
    use: 'Use for headings in tight spaces, such as a sidebar or a slide.',
  },
  {
    name: 'Headline small',
    className: 'text-headline-sm',
    spec: 'text-headline-sm · 24px · weight 700',
    sample: 'Personality',
    use: 'Use for headings inside a section.',
  },
  {
    name: 'Title',
    className: 'text-title-lg',
    spec: 'text-title-lg · 20–24px · weight 700',
    sample: 'Next organizing meeting',
    use: 'Use for the names of cards, buttons, list items, and files.',
  },
  {
    name: 'Body large',
    className: 'text-body-lg',
    spec: 'text-body-lg · 18–20px · weight 400',
    sample: 'Transit advocacy works when the stakes are specific and the ask is easy to repeat.',
    use: 'Use for the first paragraph of a page or section.',
  },
  {
    name: 'Body medium',
    className: 'text-body-md',
    spec: 'text-body-md · 16px · weight 400',
    sample: 'Better transit is easier to support when people can connect it to daily life.',
    use: 'Use for most paragraphs.',
  },
  {
    name: 'Body small',
    className: 'text-body-sm',
    spec: 'text-body-sm · 14px · weight 400',
    sample: 'Updated July 2026 · Program notes',
    use: 'Use for captions, dates, and short notes.',
  },
];

// Type roles grouped into MD3 families. Each family opens its own subsection
// with a short guideline, then shows the sizes within it — so Typography reads
// as guidance, not a flat specimen list. `includes` pulls the matching entries
// out of `typeSamples` so specimen copy stays in one place.
export const typeFamilies = [
  {
    name: 'Display',
    includes: ['Display large', 'Display medium', 'Display small'],
    guidance:
      'The largest type. Use it for page titles and the biggest home-page or campaign headlines. Keep it to a few words. If the line needs punctuation to make sense, use a headline size instead.',
  },
  {
    name: 'Headline',
    includes: ['Headline large', 'Headline medium', 'Headline small'],
    guidance:
      'Use for section headings. A headline should tell the reader what the section is about, so prefer a specific statement over a generic label.',
  },
  {
    name: 'Title',
    includes: ['Title'],
    guidance:
      'Use for the names of cards, rows, buttons, and files. Follow a title with body text that explains it.',
  },
  {
    name: 'Body',
    includes: ['Body large', 'Body medium', 'Body small'],
    guidance:
      'Use for running text. Body large is for introductions, body medium for most paragraphs, and body small for captions and metadata.',
  },
];
