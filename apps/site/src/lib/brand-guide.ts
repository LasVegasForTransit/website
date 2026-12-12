/**
 * Color data for the brand guidelines under /brand/. The pages themselves are
 * MDX in src/content/brand/; the swatches and color cards they place read
 * their hex values from here.
 *
 * scripts/audit/brand-tokens.ts checks every hex in this file against the
 * palette in global.css.
 */
/** The four colors in the overview's quick start, by role. */
export const quickColors = [
  { name: 'Primary', hex: '#E5471A', use: 'Bright orange for one highlight per piece.' },
  { name: 'On surface', hex: '#0F1115', use: 'Near-black for text and the main button.' },
  { name: 'Surface', hex: '#F7F4EC', use: 'Off-white for most backgrounds.' },
  {
    name: 'Primary text',
    hex: '#BF3A10',
    use: 'Deeper orange for words and links on light backgrounds.',
  },
];

/** A color role: what the color is for, with its token and light-theme hex. */
export interface ColorRole {
  name: string;
  token: string;
  hex: string;
  use: string;
}

/**
 * Every color role, grouped the way designers reach for them. The token is
 * the Tailwind name used on the website (bg-primary, text-on-surface).
 */
export const colorRoleGroups: { label: string; roles: ColorRole[] }[] = [
  {
    label: 'Orange',
    roles: [
      {
        name: 'Primary',
        token: 'primary',
        hex: '#E5471A',
        use: 'One highlight per piece: a key word or number, a stripe, a badge, the selected option.',
      },
      {
        name: 'On primary',
        token: 'on-primary',
        hex: '#0F1115',
        use: 'Text and icons on primary. Never white.',
      },
      {
        name: 'Primary container',
        token: 'primary-container',
        hex: '#FFE9D6',
        use: 'Callouts and tags that need some color.',
      },
      {
        name: 'Primary text',
        token: 'primary-ink',
        hex: '#BF3A10',
        use: 'Orange words and links on light backgrounds. Primary is too light for small text.',
      },
    ],
  },
  {
    label: 'Neutrals',
    roles: [
      {
        name: 'Surface',
        token: 'surface',
        hex: '#F7F4EC',
        use: 'The background of most pages, documents, and flyers.',
      },
      {
        name: 'Surface container',
        token: 'surface-container',
        hex: '#EFE9DB',
        use: 'Cards and panels that sit on the surface.',
      },
      {
        name: 'On surface',
        token: 'on-surface',
        hex: '#0F1115',
        use: 'Headlines, body text, and the main button.',
      },
      {
        name: 'On surface variant',
        token: 'on-surface-variant',
        hex: '#4A4E57',
        use: 'Captions, dates, and other secondary text.',
      },
    ],
  },
  {
    label: 'Dark band',
    roles: [
      {
        name: 'Slab',
        token: 'slab',
        hex: '#0F1115',
        use: 'A dark band that sets one key statement or the footer apart.',
      },
      {
        name: 'On slab',
        token: 'on-slab',
        hex: '#F7F4EC',
        use: 'Text on the slab.',
      },
    ],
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
