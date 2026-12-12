/** One page of the brand guidelines. */
export interface BrandPage {
  href: string;
  /** Short name for the guide navigation. */
  label: string;
  /** The page's h1. */
  title: string;
  /**
   * The page tagline: one line under the h1 that says what the page helps you do. Also used for
   * the overview's topic cards and the meta description.
   */
  summary: string;
  /** Paragraphs of the page's Introduction section: what the topic is and why it matters. */
  intro: string[];
  /** The rules to follow if you read nothing else on the page. */
  keyRules?: string[];
}

/** The guide's pages, in reading order. The overview comes first. */
export const brandPages: BrandPage[] = [
  {
    href: '/brand/',
    label: 'Overview',
    title: 'Brand Guidelines',
    summary: 'The rules for using the LVBT name, logo, colors, type, and voice.',
    intro: [
      'LVBT advocates for world-class public transportation in the Las Vegas Valley through public education, community outreach, and coalition building. All three depend on people recognizing LVBT and trusting what it says.',
      'A consistent brand builds that recognition and trust. Officials and agency staff see one credible organization across testimony, reports, and slides. Riders and neighbors learn to recognize LVBT flyers and posts and know they can act on them. Partners can put their name next to LVBT’s with confidence.',
      'These guidelines let any volunteer, partner, or designer make material that does this work, without asking first.',
    ],
  },
  {
    href: '/brand/logos/',
    label: 'Logos',
    title: 'Logos',
    summary: 'The LVBT wordmark and mark, and how to use them.',
    intro: [
      'The logo tells people that a flyer, slide, or post came from LVBT, so every piece adds to one recognizable organization instead of scattered efforts. It only works if it looks the same everywhere and stays readable.',
      'LVBT has two logos: the wordmark, which spells out the full name, and the square LVBT mark for small spaces.',
    ],
    keyRules: [
      'Use the wordmark by default. Use the mark when space is tight or the full name appears nearby.',
      'Leave empty space of at least a quarter of the logo’s width on every side.',
      'Do not recolor, outline, rotate, crop, or stretch the logo.',
      'Send co-branded drafts to the partners inbox before you publish. Never put the LVBT logo on candidate or party material.',
    ],
  },
  {
    href: '/brand/voice/',
    label: 'Voice',
    title: 'Voice',
    summary: 'How LVBT sounds in writing.',
    intro: [
      'Public education and outreach only work if people understand what LVBT is saying. LVBT writes plainly and specifically, and says what it wants, so riders know what to do and officials know the ask.',
      'Most readers are riders, residents, and volunteers who do not follow transit policy, and the officials LVBT writes to have little time. Both need the point, the facts, and the ask up front.',
    ],
    keyRules: [
      'Write for the reader in front of you, whether that is a rider, an official, or a partner.',
      'Say what is happening and what the reader can do next.',
      'Use plain words, specific facts, and active verbs.',
      'Say riders, car-optional, and crash.',
      'State LVBT’s positions clearly. Do not hedge on positions LVBT has already taken.',
    ],
  },
  {
    href: '/brand/color/',
    label: 'Color',
    title: 'Color',
    summary: 'LVBT’s colors and where each one goes.',
    intro: [
      'Color is often the first thing people recognize in LVBT material, and it points readers to the action LVBT wants them to take.',
      'LVBT uses an off-white called Paper and a near-black called Ink for most of a design, and a bright orange called Ember for the few things that need attention.',
    ],
    keyRules: [
      'Use Paper and Ink for most of a design. Use Ember only for buttons and key points.',
      'Put Ink text on Ember, not white.',
      'For orange text, use Ember dark.',
    ],
  },
  {
    href: '/brand/typography/',
    label: 'Typography',
    title: 'Typography',
    summary: 'One typeface, Public Sans, at a fixed set of sizes.',
    intro: [
      'Using one typeface at the same sizes everywhere makes LVBT materials look like they come from one organization, and makes them easy to scan.',
      'That typeface is Public Sans, a clear, open typeface that is free from Google Fonts.',
    ],
    keyRules: [
      'Use Public Sans for everything.',
      'Use the smallest size that still shows how important the text is.',
      'Save display sizes for the one line that needs the most attention.',
      'Use sentence case. Do not set text in all caps for style.',
    ],
  },
  {
    href: '/brand/layout/',
    label: 'Layout',
    title: 'Layout and visual style',
    summary: 'How to arrange LVBT materials so the main point comes first.',
    intro: [
      'Advocacy material has to get someone to act. Layout decides whether they see the point first and find the next step.',
      'LVBT materials put the message first and the action last, and keep most of the piece plain so one large element stands out.',
    ],
    keyRules: [
      'Put the main point first, then the details, then the action.',
      'Left-align by default. Center only a short line, like a single stat.',
      'Keep related items close together, and separate groups with more space.',
      'Use one strong element per piece: a large headline, a large area of orange, or one photo.',
    ],
  },
];

/** The combined guide: every section on one page, for printing. */
export const brandPrintPage: BrandPage = {
  href: '/brand/print/',
  label: 'Full guide for printing',
  title: 'Brand Guidelines',
  summary: 'The full brand guidelines on one page.',
  intro: [
    'Every section of the brand guidelines in one document, in the same order as the topic pages.',
    'Printed copies hide tabs and buttons and list each logo file with its web address.',
  ],
};
