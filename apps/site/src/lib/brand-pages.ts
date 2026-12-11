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
  /** Paragraphs of the page's Introduction section: who the page is for and what it covers. */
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
    summary: 'How to use the Las Vegans for Better Transit name, logo, colors, type, and voice.',
    intro: [
      'Use these guidelines for anything that carries the LVBT name: flyers, slides, social posts, newsletters, testimony, event graphics, and materials made with partners.',
      'Volunteers, partner organizations, designers, and reporters can use the files and rules here without asking first. Start with the logo, colors, and font below. Each topic has its own page with the full rules.',
    ],
  },
  {
    href: '/brand/logos/',
    label: 'Logos',
    title: 'Logos',
    summary: 'Download logo files and check spacing, sizes, backgrounds, and co-branding rules.',
    intro: [
      'LVBT has two logos: the full wordmark and the square LVBT mark. This page covers which one to use, how much space and size each needs, which backgrounds work, and how to place LVBT next to a partner’s logo.',
      'Every logo file is at the bottom of the page, in SVG and PNG, for light and dark backgrounds.',
    ],
    keyRules: [
      'Use the wordmark by default. Use the mark when space is tight or the full name appears nearby.',
      'Leave empty space of at least a quarter of the logo’s width on every side.',
      'Do not recolor, outline, rotate, crop, or stretch the logo.',
      'Send co-branded drafts to the partners inbox before you publish. Never put the LVBT logo on candidate or party material.',
    ],
  },
  {
    href: '/brand/name/',
    label: 'Name and boilerplate',
    title: 'Name and boilerplate',
    summary: 'Write the name correctly and copy a ready-made description of LVBT.',
    intro: [
      'Use this page when you write about LVBT: press releases, event programs, grant applications, speaker bios, and partner websites.',
      'It has the rules for writing the name and two descriptions of LVBT, a short one and a standard one, that you can copy as written.',
    ],
    keyRules: [
      'Write Las Vegans for Better Transit the first time, then LVBT.',
      'It is “Las Vegans,” not “Las Vegas.”',
      'Use the short description where you have one sentence of space. Use the standard description everywhere else.',
    ],
  },
  {
    href: '/brand/voice/',
    label: 'Voice',
    title: 'Voice',
    summary: 'Write in LVBT’s voice, with examples for each audience.',
    intro: [
      'Use this page when you write for LVBT: social posts, newsletters, flyers, emails to officials, and testimony.',
      'Each guideline shows a strong example next to a weak one, so you can see the difference before you write.',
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
    summary: 'Get hex values and see which colors go where.',
    intro: [
      'Use this page when you choose colors for a flyer, slide, graphic, or web page.',
      'LVBT uses four core colors. Ember is the brand orange. Paper is the background. Ink is for text and dark sections. Ember text is a darker orange for text and links. Select any color card to copy its hex value.',
    ],
    keyRules: [
      'Use Paper and Ink for most of a design. Use Ember only for actions and key points.',
      'Put Ink text on Ember, not white.',
      'When orange text sits on a light background, use Ember text, not Ember.',
    ],
  },
  {
    href: '/brand/typography/',
    label: 'Typography',
    title: 'Typography',
    summary: 'Set type in Public Sans at the right sizes.',
    intro: [
      'Use this page when you set text for any LVBT material.',
      'LVBT uses one typeface, Public Sans, for everything. It is free from Google Fonts. This page shows each type size, from display headlines to small body text, and when to use it.',
    ],
    keyRules: [
      'Use Public Sans for everything.',
      'Use the smallest size that still gives the text its proper rank.',
      'Save display sizes for the one line that needs the most attention.',
      'Use sentence case. Do not set text in all caps for style.',
    ],
  },
  {
    href: '/brand/layout/',
    label: 'Layout',
    title: 'Layout and visual style',
    summary: 'Arrange flyers, slides, and graphics so the main point reads first.',
    intro: [
      'Use this page when you arrange a flyer, slide, social graphic, or web page.',
      'It covers alignment, the order of information, spacing, buttons and calls to action, and the overall look of LVBT materials.',
    ],
    keyRules: [
      'Put the main point first, then the details, then the action.',
      'Left-align by default. Center only a short line, like a single stat.',
      'Keep related items close together, and separate groups with more space.',
      'Use one strong element per piece: a large headline, a block of Ember, or one photo.',
    ],
  },
];

/** The combined guide: every section on one page, for printing. */
export const brandPrintPage: BrandPage = {
  href: '/brand/print/',
  label: 'Full guide for printing',
  title: 'Brand Guidelines',
  summary:
    'Every section of the LVBT brand guidelines on one page, for printing or saving as a PDF.',
  intro: [
    'Use this page when you need the whole guide as one document, such as a PDF for a designer or a printed copy for a volunteer training.',
    'The sections appear in the same order as the topic pages. When you print, tabs and buttons are hidden and every logo file is listed with its web address.',
  ],
};
