/**
 * Content for the brand guidelines pages under /brand/. Each page renders one
 * or more section components from src/components/brand/sections/, and those
 * read their copy and specimens from here and from
 * brand-logos.ts, brand-type.ts and brand-voice.ts, so the topic pages and the
 * combined print guide stay in step.
 *
 * scripts/audit/brand-tokens.ts checks every hex in this file against the
 * palette in global.css.
 */
export const quickColors = [
  {
    name: 'Ember',
    hex: '#E5471A',
    use: 'Brand orange for buttons and highlights. Put Ink text on it.',
  },
  { name: 'Ink', hex: '#0F1115', use: 'Text, and backgrounds for dark sections.' },
  { name: 'Paper', hex: '#F7F4EC', use: 'Default background.' },
  {
    name: 'Ember text',
    hex: '#BF3A10',
    use: 'Orange text and links on Paper or white (the Primary ink token).',
  },
];

export const boilerplate = [
  {
    label: 'Short',
    text: 'Las Vegans for Better Transit (LVBT) is a Las Vegas nonprofit that advocates for world-class public transportation and the land use that makes it work.',
  },
  {
    label: 'Standard',
    text: 'Las Vegans for Better Transit (LVBT) is a 501(c)(3) nonprofit that advocates for world-class public transportation and supportive land use policies in the Las Vegas metropolitan area through public education, community outreach, and coalition building. Learn more at lasvegasfortransit.org.',
  },
];

export const principles = [
  {
    title: 'Bold',
    body: 'State the position and the ask clearly. Do not hedge on positions LVBT has already taken.',
  },
  {
    title: 'Trustworthy',
    body: 'Cite sources, use plain labels, and keep the structure consistent so readers know where each claim comes from and what to do next.',
  },
  {
    title: 'Approachable',
    body: 'Write for riders, neighbors, students, workers, and first-time volunteers. Do not assume the reader already follows transit policy.',
  },
  {
    title: 'Fun',
    body: 'Humor, color, and energy are welcome when they help people pay attention. Keep the facts and the ask accurate.',
  },
];

export const inspirations = [
  {
    handle: '@so.informed',
    role: 'Clean and structured',
    body: 'A national news account built mostly from well-organized text. A good reference for restraint and clear hierarchy.',
  },
  {
    handle: '@moreperfectunion',
    role: 'Bold and vibrant',
    body: 'A labor-focused publication with loud, graphic-driven design. A good reference for using color and scale on serious topics.',
  },
];

export const colors = [
  {
    id: 'primary',
    name: 'Primary / On primary',
    token: '--color-primary',
    hex: '#E5471A',
    pairedToken: '--color-on-primary',
    pairedName: 'On primary',
    text: '#0F1115',
    role: 'Primary action color paired with the required text and icon color.',
    use: 'Use this pair for selected states, live badges, orange buttons, and any primary surface with words or icons on it.',
  },
  {
    id: 'primary-container',
    name: 'Primary container / On primary container',
    token: '--color-primary-container',
    hex: '#FFE9D6',
    pairedToken: '--color-on-primary-container',
    pairedName: 'On primary container',
    text: '#0F1115',
    role: 'Warm supporting surface paired with its readable foreground.',
    use: 'Use this pair for notes, chips, specimens, and quiet support areas that still need to feel tied to Ember.',
  },
  {
    id: 'primary-ink',
    name: 'Primary ink on Surface',
    token: '--color-primary-ink',
    hex: '#BF3A10',
    pairedToken: '--color-surface',
    pairedName: 'On surface',
    text: '#F7F4EC',
    sampleBackground: '#F7F4EC',
    sampleText: '#BF3A10',
    role: 'Accessible orange for links, inline emphasis, and small text on the base surface.',
    use: 'Use it when orange itself is the text color. Do not use it as the foreground on Primary.',
  },
  {
    id: 'surface',
    name: 'Surface / On surface',
    token: '--color-surface',
    hex: '#F7F4EC',
    pairedToken: '--color-on-surface',
    pairedName: 'On surface',
    text: '#0F1115',
    role: 'The default reading surface and text color for the site.',
    use: 'Use it for long-form pages, guidance, documents, and most UI.',
  },
  {
    id: 'slab',
    name: 'Slab / On slab',
    token: '--color-slab',
    hex: '#0F1115',
    pairedToken: '--color-on-slab',
    pairedName: 'On slab',
    text: '#F7F4EC',
    role: 'The dark surface pair for major statements and immersive sections.',
    use: 'Use it when the information needs weight or permanence. Full dark bands should mark real transitions.',
  },
];

/** One entry in the brand guide navigation rail. */
export interface BrandContentsItem {
  id: string;
  label: string;
  /** Another guide page. Items without an href are sections on this page. */
  href?: string | undefined;
  /** The page being viewed; its in-page sections show as children. */
  current?: boolean | undefined;
  children?: BrandContentsItem[] | undefined;
}

export interface BrandPage {
  href: string;
  /** Short name for the guide navigation. */
  label: string;
  /** The page's h1. */
  title: string;
  /** One line for the overview's page directory and the meta description. */
  summary: string;
}

/** The guide's pages, in reading order. The overview comes first. */
export const brandPages: BrandPage[] = [
  {
    href: '/brand/',
    label: 'Overview',
    title: 'Brand Guidelines',
    summary:
      'How to use the Las Vegans for Better Transit name, logo, colors, type, and voice. Written for volunteers, partners, and press.',
  },
  {
    href: '/brand/logos/',
    label: 'Logos',
    title: 'Logos',
    summary: 'Logo versions, clear space, minimum sizes, co-branding, and downloads.',
  },
  {
    href: '/brand/name/',
    label: 'Name and boilerplate',
    title: 'Name and boilerplate',
    summary: 'How to write the name, and descriptions to paste into press releases and bios.',
  },
  {
    href: '/brand/voice/',
    label: 'Voice',
    title: 'Voice',
    summary: 'How LVBT sounds in writing, with examples for each audience.',
  },
  {
    href: '/brand/color/',
    label: 'Color',
    title: 'Color',
    summary: 'The palette, what each color is for, and its hex value.',
  },
  {
    href: '/brand/typography/',
    label: 'Typography',
    title: 'Typography',
    summary: 'Public Sans and the type sizes for headings and body text.',
  },
  {
    href: '/brand/layout/',
    label: 'Layout',
    title: 'Layout and visual style',
    summary: 'Alignment, spacing, buttons, and the overall look of LVBT materials.',
  },
];

/** The combined guide: every section on one page, for printing. */
export const brandPrintPage: BrandPage = {
  href: '/brand/print/',
  label: 'Full guide for printing',
  title: 'Brand Guidelines',
  summary:
    'Every section of the LVBT brand guidelines on one page, for printing or saving as a PDF.',
};

/** In-page sections of each guide page, for the navigation rail. */
export const brandSections = {
  quickStart: {
    id: 'quick-start',
    label: 'Quick start',
    children: [
      { id: 'quick-start-logo', label: 'Logo' },
      { id: 'quick-start-color', label: 'Colors' },
      { id: 'quick-start-font', label: 'Font' },
    ],
  },
  about: {
    id: 'foundations',
    label: 'About this guide',
    children: [{ id: 'principles', label: 'Personality' }],
  },
  name: [
    { id: 'name-usage', label: 'Writing the name' },
    { id: 'name-boilerplate', label: 'Boilerplate' },
  ],
  logos: [
    { id: 'logos-versions', label: 'Logo versions' },
    { id: 'logos-space', label: 'Space around logos' },
    { id: 'logos-size', label: 'Minimum sizes' },
    { id: 'logos-backgrounds', label: 'Backgrounds' },
    { id: 'logos-placement', label: 'Logo placement' },
    { id: 'logos-artwork', label: 'Logo artwork' },
    { id: 'logos-partners', label: 'Partner materials' },
    { id: 'logos-assets', label: 'Logo assets' },
  ],
  color: [{ id: 'color-in-practice', label: 'Color in practice' }],
  layout: [
    { id: 'layout-alignment', label: 'Alignment' },
    { id: 'layout-communications', label: 'Communication layouts' },
    { id: 'layout-spacing', label: 'Spacing and rhythm' },
    { id: 'layout-actions', label: 'Actions' },
  ],
  visualStyle: [{ id: 'visual-style-inspiration', label: 'Inspiration' }],
};
