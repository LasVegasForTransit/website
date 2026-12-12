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
    use: 'Bright orange for buttons and highlights. Use Ink text on it.',
  },
  { name: 'Ink', hex: '#0F1115', use: 'Near-black for text and dark backgrounds.' },
  { name: 'Paper', hex: '#F7F4EC', use: 'Off-white for most backgrounds.' },
  {
    name: 'Ember dark',
    hex: '#BF3A10',
    use: 'Deeper orange for text and links on Paper or white.',
  },
];

/** Words LVBT uses, the words it avoids, and why. */
export const messageTerms = [
  {
    use: 'riders',
    avoid: 'users, transit-dependent',
    why: 'They are people getting somewhere, not a problem to manage.',
  },
  {
    use: 'car-optional',
    avoid: 'car-free, anti-car',
    why: 'LVBT wants people to have a choice, not to take cars away.',
  },
  {
    use: 'crash',
    avoid: 'accident',
    why: '“Accident” suggests no one could have prevented it.',
  },
  {
    use: 'transit, public transportation',
    avoid: 'mass transit',
    why: '“Mass transit” sounds dated and impersonal.',
  },
  {
    use: 'the Las Vegas Valley',
    avoid: 'Las Vegas, for the whole region',
    why: 'Most transit decisions also cover Henderson, North Las Vegas, and unincorporated Clark County.',
  },
  {
    use: 'Regional Transportation Commission of Southern Nevada (RTC), then RTC',
    avoid: 'RTC on first mention',
    why: 'Many readers do not know the acronym.',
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

/** Why LVBT exists and where it is headed. The brand serves both. */
export const brandFoundation = {
  mission:
    'Las Vegans for Better Transit advocates for world-class public transportation and supportive land use policies in the Las Vegas metropolitan area through public education, community outreach, and coalition building.',
  vision:
    'A Las Vegas Valley where owning a car is optional: where families can walk to the grocery store and kids can get home without waiting for a ride.',
};

/** The two groups every LVBT piece has to reach, and what each needs from it. */
export const brandAudiences = [
  {
    name: 'Decision-makers',
    who: 'Legislators, county and city officials, RTC staff, and coalition partners.',
    need: 'A credible organization with accurate facts and a clear ask.',
  },
  {
    name: 'The public',
    who: 'Riders, neighbors, students, workers, and new volunteers.',
    need: 'Material that is easy to read, feels like it is for them, and makes the next step obvious.',
  },
];

export const principles = [
  {
    title: 'Bold',
    body: 'LVBT states its position and its ask clearly. In design, that means one large headline or area of orange instead of many small ones.',
  },
  {
    title: 'Trustworthy',
    body: 'LVBT cites sources and keeps its materials consistent, so decision-makers can rely on them. In design, that means a steady structure, plain labels, and no decoration that competes with the facts.',
  },
  {
    title: 'Approachable',
    body: 'LVBT writes for people who do not follow transit policy. In design, that means readable type, strong contrast, and plenty of space.',
  },
  {
    title: 'Fun',
    body: 'Humor, color, and energy are welcome when they help people pay attention. The facts and the ask stay accurate.',
  },
];

/** The rules every brand decision follows, and the topics where each one applies. */
export const designPrinciples = [
  {
    title: 'Recognizable everywhere',
    body: 'Many different people make LVBT material. Using the same logo, colors, type, and voice makes every piece add up to one organization that people know.',
    topics: ['/brand/logos/', '/brand/color/', '/brand/typography/'],
  },
  {
    title: 'Clear before clever',
    body: 'Public education fails if people cannot follow it. Plain words, readable type, and strong contrast come before decoration.',
    topics: ['/brand/voice/', '/brand/typography/', '/brand/color/'],
  },
  {
    title: 'Built for action',
    body: 'Every piece exists to get someone to do something: show up, testify, sign up, or share. Lead with the point and make the next step obvious.',
    topics: ['/brand/layout/', '/brand/voice/'],
  },
  {
    title: 'Easy for anyone to use',
    body: 'A volunteer-run movement needs many hands. The typeface is free, the files are ready to download, and no one needs permission to use them.',
    topics: ['/brand/logos/', '/brand/typography/'],
  },
];

export const inspirations = [
  {
    handle: '@so.informed',
    role: 'Clean and structured',
    body: 'A national news account that explains issues with well-organized text and little decoration.',
  },
  {
    handle: '@moreperfectunion',
    role: 'Bold and vibrant',
    body: 'A labor news outlet that uses large type and strong color on serious topics.',
  },
];

export const colors = [
  {
    id: 'primary',
    name: 'Ember with Ink text',
    hex: '#E5471A',
    text: '#0F1115',
    role: 'The bright orange.',
    use: 'Use it for buttons, highlights, and key numbers. Put Ink text and icons on it, not white.',
  },
  {
    id: 'primary-container',
    name: 'Light orange with Ink text',
    hex: '#FFE9D6',
    text: '#0F1115',
    role: 'A pale orange background.',
    use: 'Use it for notes, tags, and callout boxes that need some color without the weight of Ember.',
  },
  {
    id: 'primary-ink',
    name: 'Ember dark text on Paper',
    hex: '#BF3A10',
    text: '#F7F4EC',
    sampleBackground: '#F7F4EC',
    sampleText: '#BF3A10',
    role: 'A deeper orange that is dark enough to read as text.',
    use: 'Use it for orange words and links on Paper or white. Ember is too light for text.',
  },
  {
    id: 'surface',
    name: 'Paper with Ink text',
    hex: '#F7F4EC',
    text: '#0F1115',
    role: 'The off-white background and near-black text.',
    use: 'Use it for most pages, documents, and flyers.',
  },
  {
    id: 'slab',
    name: 'Ink with Paper text',
    hex: '#0F1115',
    text: '#F7F4EC',
    role: 'The near-black background and off-white text.',
    use: 'Use it for a section that should stand apart, such as a key statement or a page footer.',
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
    label: 'Brand foundation',
    children: [
      { id: 'foundations-mission', label: 'Mission and vision' },
      { id: 'foundations-audiences', label: 'Audiences' },
      { id: 'principles', label: 'Personality' },
      { id: 'foundations-design', label: 'Design principles' },
    ],
  },
  name: [
    { id: 'name-usage', label: 'Writing the name' },
    { id: 'name-mission', label: 'Mission' },
    { id: 'name-boilerplate', label: 'Descriptions' },
    { id: 'name-facts', label: 'Key facts' },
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
    { id: 'layout-communications', label: 'Order of information' },
    { id: 'layout-spacing', label: 'Spacing' },
    { id: 'layout-actions', label: 'Actions' },
  ],
  visualStyle: [{ id: 'visual-style-inspiration', label: 'Inspiration' }],
};
