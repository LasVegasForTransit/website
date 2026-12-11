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
      'LVBT’s brand is its name, two logos, three colors (orange, off-white, and near-black), the Public Sans typeface, and a plain, direct writing style.',
      'Volunteers, partner organizations, designers, and reporters can use the files and rules here without asking first.',
    ],
  },
  {
    href: '/brand/logos/',
    label: 'Logos',
    title: 'Logos',
    summary: 'The LVBT wordmark and mark, and how to use them.',
    intro: [
      'LVBT has two logos. The wordmark spells out Las Vegans for Better Transit on two lines. The mark sets the letters L, V, B, and T in a two-by-two grid of circles, for small spaces and for places where the full name already appears.',
      'Both come in a light version for Paper or white backgrounds and a dark version for Ink or dark photos, as SVG and PNG files.',
    ],
    keyRules: [
      'Use the wordmark by default. Use the mark when space is tight or the full name appears nearby.',
      'Leave empty space of at least a quarter of the logo’s width on every side.',
      'Do not recolor, outline, rotate, crop, or stretch the logo.',
      'Send co-branded drafts to the partners inbox before you publish. Never put the LVBT logo on candidate or party material.',
    ],
  },
  {
    href: '/brand/messaging/',
    label: 'Messaging',
    title: 'Messaging',
    summary: 'What LVBT says, and the words it uses to say it.',
    intro: [
      'LVBT’s message is that Las Vegas can be a place where owning a car is optional, and that frequent transit and smart land use will get us there.',
      'Every post, flyer, and piece of testimony should connect to that message, make one of the key points below, and use the same words for the same things.',
    ],
    keyRules: [
      'Connect every piece to the core message: getting around the Las Vegas Valley without needing a car.',
      'Say riders, car-optional, and crash.',
      'Write Las Vegans for Better Transit the first time, then LVBT.',
      'Quote the mission statement word for word.',
    ],
  },
  {
    href: '/brand/voice/',
    label: 'Voice',
    title: 'Voice',
    summary: 'How LVBT sounds in writing.',
    intro: [
      'LVBT writes like a neighbor who knows the issues: plain, specific, and clear about what we want.',
      'Most readers are riders, residents, and volunteers who do not follow transit policy. The officials we write to have little time. Both need the point, the facts, and the ask up front.',
    ],
    keyRules: [
      'Write for the reader in front of you, whether that is a rider, an official, or a partner.',
      'Say what is happening and what the reader can do next.',
      'Use plain words, specific facts, and active verbs.',
      'State LVBT’s positions clearly. Do not hedge on positions LVBT has already taken.',
    ],
  },
  {
    href: '/brand/color/',
    label: 'Color',
    title: 'Color',
    summary: 'LVBT’s colors and where each one goes.',
    intro: [
      'LVBT’s colors are a bright orange called Ember, an off-white called Paper, and a near-black called Ink. A fourth color, Ember dark, is a deeper orange for text, because Ember is too light to read as small text on a light background.',
      'Most of an LVBT design is Paper and Ink. Ember marks buttons, deadlines, and key numbers.',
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
      'LVBT uses one typeface, Public Sans, for everything. It is a clear, open typeface made for the U.S. government’s web design system, and it is free from Google Fonts.',
      'Text comes in four groups of sizes: display for page titles and campaign headlines, headline for section headings, title for the names of cards and buttons, and body for everything people read in full. Using the same sizes everywhere makes LVBT materials easy to scan.',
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
      'LVBT materials are left-aligned and read top to bottom in four parts: the message, the context, the evidence, and the action.',
      'They look like a news explainer with a labor campaign’s color: mostly plain text on Paper or Ink, with one large headline, area of orange, or photo to catch the eye.',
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
