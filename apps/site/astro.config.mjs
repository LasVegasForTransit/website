// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { EnumChangefreq } from 'sitemap';
import tailwindcss from '@tailwindcss/vite';
import icon from 'astro-icon';
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { analyticsIntegrations } from './src/lib/analytics';

// Sitemap signals are intentionally URL-pattern based, not frontmatter-driven.
// Reading collection frontmatter from astro.config.mjs is fragile (would need
// fs + gray-matter outside the Astro content layer) and the SEO gain over a
// build-timestamp lastmod is marginal. Crawlers re-fetch on each deploy anyway.
// Path normalisation here mirrors scripts/audit/_shared.ts::sitemapPaths() —
// keep both in sync if the sitemap URL shape changes.

/** @param {string} page */
const sitemapFilter = (page) => {
  const path = new URL(page).pathname.replace(/\/$/, '') || '/';
  // The join steps after the form, the email-removal page, sign-in, member
  // accounts and the preview-only pattern gallery have nothing to index.
  const privatePaths = [
    '/qr',
    '/join/member/region',
    '/join/member/welcome',
    '/join/remove',
    '/join/opening',
    '/events/shell',
  ];
  const privatePrefixes = [
    '/patterns',
    '/prototypes',
    '/sign-in',
    '/sign-out',
    '/account',
    '/events/bodies',
  ];
  return !privatePaths.includes(path) && !privatePrefixes.some((prefix) => path.startsWith(prefix));
};

/**
 * @param {import('@astrojs/sitemap').SitemapItem} item
 * @returns {import('@astrojs/sitemap').SitemapItem}
 */
const sitemapSerialize = (item) => {
  // Astro emits sitemap URLs with trailing slashes (/about/, /projects/) —
  // strip them before pattern matching, otherwise equality checks silently
  // miss every page and fall through to the integration defaults.
  const rawPath = new URL(item.url).pathname;
  const path = rawPath === '/' ? '/' : rawPath.replace(/\/$/, '');

  if (path === '/') {
    return { ...item, changefreq: EnumChangefreq.WEEKLY, priority: 1.0 };
  }
  // The two pages we expect search engines and AI overviews to feature.
  if (path === '/projects' || path === '/about') {
    return { ...item, changefreq: EnumChangefreq.MONTHLY, priority: 0.8 };
  }
  // Match before the broader /projects/ prefix rule below.
  if (path === '/about/strategy') {
    return { ...item, changefreq: EnumChangefreq.MONTHLY, priority: 0.7 };
  }
  if (path === '/letters' || path.startsWith('/letters/')) {
    return { ...item, changefreq: EnumChangefreq.MONTHLY, priority: 0.6 };
  }
  if (path.startsWith('/projects/')) {
    return { ...item, changefreq: EnumChangefreq.MONTHLY, priority: 0.7 };
  }
  // Events churn fastest as the calendar fills in.
  if (path === '/events' || path.startsWith('/events/')) {
    return { ...item, changefreq: EnumChangefreq.WEEKLY, priority: 0.6 };
  }
  if (path === '/join' || path === '/contact') {
    return { ...item, changefreq: EnumChangefreq.MONTHLY, priority: 0.6 };
  }
  // Utility pages — exist for humans, not for ranking.
  if (path === '/sitemap') {
    return { ...item, changefreq: EnumChangefreq.YEARLY, priority: 0.3 };
  }
  return item;
};

// Prototypes are ordinary pages under src/pages/prototypes/, so a build that
// isn't meant to have them deletes them once it finishes (the pattern gallery
// leaves itself out through getStaticPaths). See src/lib/preview-pages.ts.
/** @returns {import('astro').AstroIntegration} */
const previewPagesOnlyWhereAllowed = () => ({
  name: 'lvbt-preview-pages',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      if (process.env.PUBLIC_LVBT_PREVIEW_PAGES === '1') return;
      const root = fileURLToPath(dir);
      await rm(`${root}prototypes`, { recursive: true, force: true });
    },
  },
});

export default defineConfig({
  site: 'https://lasvegasfortransit.org',
  integrations: [
    mdx(),
    sitemap({
      changefreq: EnumChangefreq.MONTHLY,
      priority: 0.5,
      lastmod: new Date(),
      filter: sitemapFilter,
      serialize: sitemapSerialize,
    }),
    // Iconify-backed vector icons. Tree-shaken at build — only the icon names
    // actually referenced via `<Icon name="…" />` end up in the bundle. Used
    // for the event format pill and reusable for any future iconography.
    icon(),
    previewPagesOnlyWhereAllowed(),
    ...analyticsIntegrations(process.env.LVBT_REQUIRE_ANALYTICS === '1'),
  ],
  // /sitemap.xml is the URL most humans (and some lazy crawlers) type, but
  // @astrojs/sitemap publishes the index at /sitemap-index.xml. Astro emits a
  // static HTML meta-refresh redirect for this in dev and in the build; for
  // production a real 301 is also pinned in public/_redirects.
  redirects: {
    '/sitemap.xml': '/sitemap-index.xml',
    '/get-involved': '/go',
    '/wwd': 'https://lvwwd.org/',
    '/week-without-driving': 'https://lvwwd.org/',
  },
  vite: {
    plugins: [tailwindcss()],
    // The site's script-src policy permits external scripts. Astro otherwise
    // inlines small module bundles, which the browser correctly refuses.
    build: { assetsInlineLimit: (filePath) => (filePath.endsWith('.js') ? false : undefined) },
  },
  markdown: {
    shikiConfig: {
      theme: 'github-light',
      wrap: true,
    },
  },
});
