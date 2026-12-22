/// <reference types="@cloudflare/workers-types" />

// /join/<slug>: one role or project from the listings staff edit.
import type { Opening } from '@lasvegasfortransit/platform-storage/openings';
import { t } from '@lasvegasfortransit/platform-core/messages';
import { readCookie, SIGNED_IN_COOKIE } from '@lasvegasfortransit/platform-core/web-auth';
import { emailLink, html, showHtml } from '../../platform/html';
import {
  openingActions,
  openNowLink,
  openingClosed,
  openingFactList,
  openingSteps,
} from '../../platform/open-work-page';
import { openingMarkdown } from '../../platform/opening-markdown';
import { canonicalUrl, paths } from '../../src/lib/paths';
import { listPath } from '../../src/lib/volunteer-lists';
import { site } from '../../src/lib/site';
import { jobPostingSchema } from '../../src/lib/structured-data';
import { builtPage, finish, show, showText, type JoinEnv } from './_page';
import { readOpening } from './_saved-listings';

/** A role's listing for job search sites. */
function jobPostingScript(opening: Opening, url: string): string {
  const schema = jobPostingSchema(
    {
      data: {
        title: opening.title,
        summary: opening.summary,
        bodyHtml: openingMarkdown(opening.body).text,
        commitment: opening.timeEstimate,
        team: opening.committeeName ?? undefined,
        datePosted: new Date(opening.publishedAt ?? Date.now()),
        validThrough: opening.closesOn ?? undefined,
      },
    },
    url,
  );
  // "<" could end the script early, so it is written as an escape.
  const json = JSON.stringify(schema).replaceAll('<', String.raw`\u003c`);
  return `<script type="application/ld+json">${json}</script>`;
}

/** Only the message and a way to reach us, when the listing can't be read. */
function notLoaded(template: Response): Response {
  return finish(
    new HTMLRewriter()
      .on('[data-slot="title"]', showText(t('openWork.notLoaded')))
      .on(
        '[data-slot="summary"]',
        showHtml(html`${t('openWork.notLoadedBody')} ${emailLink(site.email.general)}`),
      )
      .on('[data-listing-part]', {
        element(element) {
          element.remove();
        },
      })
      .transform(template),
    503,
  );
}

export const onRequestGet: PagesFunction<JoinEnv, 'opening'> = async ({
  env,
  request,
  params,
  waitUntil,
}) => {
  const slug = String(params.opening);
  let opening: Opening | null = null;
  try {
    opening = env.PLATFORM_DB ? await readOpening(env.PLATFORM_DB, slug, { waitUntil }) : null;
  } catch (error) {
    console.error('join: the listing could not be read', error instanceof Error ? error.name : '');
    return notLoaded(await builtPage(env, request, '/join/opening/'));
  }
  if (!opening) return finish(await builtPage(env, request, '/404.html'), 404);
  const template = await builtPage(env, request, '/join/opening/');
  const url = canonicalUrl(paths.role(slug));
  const closed = openingClosed(opening);
  const attribute = (name: string, value: string): HTMLRewriterElementContentHandlers => ({
    element(element) {
      element.setAttribute(name, value);
    },
  });
  const title = `${opening.title} — ${site.name}`;
  let rewriter = new HTMLRewriter()
    .on('title', {
      element(element) {
        element.setInnerContent(title);
      },
    })
    .on('meta[name="description"]', attribute('content', opening.summary))
    .on('meta[property="og:title"]', attribute('content', title))
    .on('meta[property="og:description"]', attribute('content', opening.summary))
    .on('meta[property="og:url"]', attribute('content', url))
    .on('link[rel="canonical"]', attribute('href', url))
    .on('[data-slot="title"]', showText(opening.title))
    .on('[data-slot="summary"]', showText(opening.summary))
    .on('[data-slot="facts"]', showHtml(openingFactList(opening)))
    .on('[data-slot="body"]', showHtml(openingMarkdown(opening.body)));
  // The trail reads Home / Join / Roles, and ends at the kind's own page.
  rewriter = rewriter.on('nav[aria-label="Breadcrumb"] [aria-current="page"]', {
    element(element) {
      element.setInnerContent(
        `<a href="${listPath(opening.kind)}" class="nav-link no-underline hover:text-primary">${t(`openWork.title.${opening.kind}`)}</a>`,
        { html: true },
      );
      element.removeAttribute('aria-current');
      element.removeAttribute('class');
    },
  });
  if (closed) {
    rewriter = rewriter
      .on('[data-slot="closed"]', show())
      .on('[data-slot="closed-reason"]', showText(closed))
      .on('[data-slot="open-now"]', showHtml(openNowLink(opening.kind)))
      .on('head', {
        element(element) {
          element.append('<meta name="robots" content="noindex">', { html: true });
        },
      });
    return finish(rewriter.transform(template), 200);
  }
  const signedIn = readCookie(request, SIGNED_IN_COOKIE) !== null;
  rewriter = rewriter
    .on('[data-slot="actions"]', showHtml(openingActions(opening, signedIn)))
    .on('[data-slot="steps-section"]', show())
    .on('[data-slot="steps"]', showHtml(openingSteps()));
  if (opening.kind === 'role') {
    const script = jobPostingScript(opening, url);
    rewriter = rewriter.on('head', {
      element(element) {
        element.append(script, { html: true });
      },
    });
  }
  return finish(rewriter.transform(template), 200);
};
