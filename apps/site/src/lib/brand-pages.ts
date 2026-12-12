import { getCollection, type CollectionEntry } from 'astro:content';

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
  keyRules?: string[] | undefined;
  /** The MDX entry with the rest of the page, if the page has one. */
  entry?: CollectionEntry<'brand'>;
}

/** The URL of a brand guide entry. The `index` entry is the overview at /brand/. */
export const brandHref = (id: string) => (id === 'index' ? '/brand/' : `/brand/${id}/`);

/** The guide's pages, in reading order, from src/content/brand/. The overview comes first. */
export async function getBrandPages(): Promise<BrandPage[]> {
  const entries = await getCollection('brand');
  return entries
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => ({
      href: brandHref(entry.id),
      label: entry.data.label,
      title: entry.data.title,
      summary: entry.data.summary,
      intro: entry.data.intro,
      keyRules: entry.data.keyRules,
      entry,
    }));
}

/** The combined guide: every page on one page, for printing. */
export const brandPrintPage: BrandPage = {
  href: '/brand/print/',
  label: 'Full guide for printing',
  title: 'Brand Guidelines',
  summary: 'The full brand guidelines on one page.',
  intro: [
    'Every page of the brand guidelines in one document, in the same order as the topic pages.',
    'Printed copies hide tabs and buttons and list each logo file with its web address.',
  ],
};
