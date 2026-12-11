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

/** LVBT's core message, in one sentence. */
export const coreMessage =
  'Las Vegas can be a place where owning a car is optional, and frequent transit and smart land use will get us there.';

/** The points most LVBT material makes, each with the reason behind it. */
export const messagePoints = [
  {
    point: 'Transit should come often enough that you do not need a schedule.',
    detail:
      'A bus every 15 minutes or better lets people show up and go. Infrequent service is what makes transit hard to rely on.',
  },
  {
    point: 'Homes, jobs, and shops belong near transit.',
    detail:
      'Zoning and development decisions determine whether people can walk to a stop. Transit works best where people live and work close to it.',
  },
  {
    point: 'Transit needs stable funding.',
    detail:
      'Service depends on money to run buses, not only money to build projects. Cuts happen when operating funds run short.',
  },
  {
    point: 'Riders should help decide.',
    detail:
      'The people who ride and live along a route know what needs to change. LVBT brings them to the meetings where decisions are made.',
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
    label: 'Audiences and personality',
    children: [{ id: 'principles', label: 'Personality' }],
  },
  name: [
    { id: 'name-core', label: 'Core message' },
    { id: 'name-points', label: 'Key points' },
    { id: 'name-terms', label: 'Words to use' },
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
