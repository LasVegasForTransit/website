/**
 * Color data for the brand guidelines under /brand/. The pages themselves are
 * MDX in src/content/brand/; the swatches and color cards they place read
 * their hex values from here.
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
