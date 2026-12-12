/**
 * One-shot script: generates public/og-default.png at 1200×630, the link
 * preview image shown when a page is shared without its own image.
 * Run: pnpm tsx scripts/generate-og-image.ts
 * Commit the output. Rerun only when the copy or brand colors change.
 *
 * The card follows the brand guide's layout rules: a dark slab with the
 * primary stripe across the top, the name in the wordmark's two colors, one
 * statement with one orange phrase, and 64px of clear space on every side so
 * platforms that crop the edges keep everything that matters.
 */
import { chromium } from '@playwright/test';
import { writeFileSync } from 'fs';
import { resolve, join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { tmpdir } from 'os';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'og-default.png');

// The HTML lives in tmpdir() and Playwright loads it via file://, so a plain
// file:// URL to the site's vendored font works in @font-face.
const fontUrl = `file://${join(ROOT, 'public/fonts/public-sans-latin.woff2')}`;

const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @font-face {
      font-family: 'Public Sans';
      src: url('${fontUrl}') format('woff2');
      font-weight: 100 900;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 1200px; height: 630px; overflow: hidden; }
    body {
      position: relative;
      background: #0F1115;
      color: #F7F4EC;
      font-family: 'Public Sans', sans-serif;
      border-top: 16px solid #E5471A;
      padding: 56px 64px 64px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .name {
      font-size: 44px;
      font-weight: 900;
      line-height: 1;
      letter-spacing: -0.02em;
    }
    .name span { display: block; color: #E5471A; margin-top: 4px; }
    h1 {
      font-size: 72px;
      font-weight: 800;
      line-height: 1.02;
      letter-spacing: -0.03em;
      max-width: 1000px;
    }
    h1 em { font-style: normal; color: #E5471A; }
    .url {
      position: absolute;
      top: 72px;
      right: 64px;
      font-size: 24px;
      font-weight: 600;
      color: #A8ACB4;
    }
  </style>
</head>
<body>
  <div class="name">Las Vegans<span>for Better Transit</span></div>
  <p class="url">lasvegasfortransit.org</p>
  <h1>14th-busiest bus system in the country. <em>Zero miles of rail.</em></h1>
</body>
</html>`;

// Write to a temp HTML file so Playwright can load it with file:// (needed for local font paths)
const tmpHtml = join(tmpdir(), 'lvbt-og-card.html');
writeFileSync(tmpHtml, html, 'utf8');

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.goto(`file://${tmpHtml}`);
  await page.evaluate(() => document.fonts.ready);
  const shot = await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } });
  // The card is a few flat colors, so a palette PNG keeps it under the
  // 20 KB raster budget without a WebP copy.
  await sharp(shot).png({ palette: true, colors: 32 }).toFile(OUT);
} finally {
  await browser.close();
}

console.log(`✓ og-default.png written to ${OUT}`);
