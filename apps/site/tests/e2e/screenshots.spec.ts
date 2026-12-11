import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { expect, test, type Page } from '../../scripts/deploy/access-browser';

// Routes are sourced from the built sitemap so dynamic content-collection
// routes (projects, events) stay in sync without a hand-maintained list.
// Requires `pnpm build` to have produced dist/sitemap-0.xml — Playwright's
// webServer config runs the build before this spec executes.
const SITEMAP_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist/sitemap-0.xml');
const PROD_ORIGIN = 'https://lasvegasfortransit.org';

const sitemap = readFileSync(SITEMAP_PATH, 'utf8');
const allPaths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => (m[1] ?? '').replace(PROD_ORIGIN, ''))
  .map((p) => p || '/');

if (allPaths.length === 0) {
  throw new Error(`No URLs found in ${SITEMAP_PATH}. Did the build run?`);
}

// Content-collection detail pages (projects/<slug>, events/<slug>, join/<slug>,
// ...) share one template per family — screenshotting every instance just
// multiplies the baseline count without adding visual coverage. Keep one
// exemplar per family (the first in sitemap order) and drop the rest.
const detailChildrenBySegment = new Map<string, string[]>();
for (const path of allPaths) {
  const [segment, ...rest] = path.split('/').filter(Boolean);
  if (!segment || rest.length === 0) continue; // top-level page, not a detail page
  detailChildrenBySegment.set(segment, [...(detailChildrenBySegment.get(segment) ?? []), path]);
}
const skippedDuplicates = new Set(
  [...detailChildrenBySegment.values()]
    .filter((children) => children.length > 1)
    .flatMap((children) => children.slice(1)),
);
// Pages whose content is fetched from a third party at build time, plus the
// events index, which filters on the current date. Their pixels change with
// no code change — a newly published newsletter issue, an organizer editing
// the calendar, or simply a date passing — so comparing them would fail this
// gate on pull requests that changed none of it. Everything that renders from
// the repository stays in scope.
const EXTERNALLY_SOURCED = /^\/(events|newsletter)(\/|$)/;

const paths = allPaths.filter(
  (path) => !skippedDuplicates.has(path) && !EXTERNALLY_SOURCED.test(path),
);

if (skippedDuplicates.size > 0) {
  console.log(
    `[screenshots] skipping ${skippedDuplicates.size} duplicate detail-page route(s), keeping one exemplar per family`,
  );
}

// Each route gets two snapshots: a viewport-only capture (what the user
// sees on initial load, no scrolling) and a full-page capture (everything
// down the scroll). Together they catch above-the-fold regressions and
// long-page layout regressions independently.
for (const path of paths) {
  const base = path === '/' ? 'root' : path.replace(/^\/|\/$/g, '').replace(/\//g, '-');

  test.describe(`page ${path}`, () => {
    test.beforeEach(async ({ page }) => {
      // Event chronology has its own live-clock tests. Keep the visual reference
      // date fixed so a gathering ending cannot fail unrelated PRs.
      if (path === '/programs/' || path.startsWith('/campaigns/arts-district/')) {
        await page.clock.setFixedTime(new Date('2026-10-04T12:00:00Z'));
      }
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      // Wait for web fonts to settle — otherwise the snapshot can race
      // the Public Sans variable font and produce flaky diffs.
      await page.evaluate(() => document.fonts.ready);
      // Force scroll-triggered reveal elements to their final state so
      // baselines are deterministic regardless of which IO callbacks
      // have fired by capture time.
      await page.evaluate(() => {
        document
          .querySelectorAll('.reveal, .reveal-stat, .reveal-quote')
          .forEach((el) => el.classList.add('is-visible'));
      });
    });

    // The home page names the next social club meetup from the calendar at
    // build time. Mask that date and link so a meetup passing cannot fail
    // unrelated pull requests.
    const mask = (page: Page) => [page.locator('[data-home-live]')];

    test('viewport (initial load)', async ({ page }) => {
      await expect(page).toHaveScreenshot(`${base}-viewport.png`, {
        fullPage: false,
        mask: mask(page),
      });
    });

    test('full page (entire scroll)', async ({ page }) => {
      // Full-page captures include imagery outside the initial viewport.
      // Decode lazy images before comparing so loading cannot race the capture.
      await page.evaluate(async () => {
        await Promise.all(
          Array.from(document.images, (image) => {
            image.loading = 'eager';
            return image.decode();
          }),
        );
      });
      await expect(page).toHaveScreenshot(`${base}-full.png`, { fullPage: true, mask: mask(page) });
    });
  });
}
