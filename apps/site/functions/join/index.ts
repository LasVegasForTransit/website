/// <reference types="@cloudflare/workers-types" />

// /join: how to become a member, and how many roles and projects are open.
import { openingCount } from '../../platform/open-work-page';
import { VOLUNTEER_LISTS } from '../../src/lib/volunteer-lists';
import { builtPage, finish, showText, type JoinEnv } from './_page';
import { readOpenings } from './_saved-listings';

export const onRequestGet: PagesFunction<JoinEnv> = async ({ env, request, waitUntil }) => {
  const page = await builtPage(env, request, '/join/');
  if (!env.PLATFORM_DB) return finish(page, 200);
  try {
    const openings = await readOpenings(env.PLATFORM_DB, { waitUntil });
    let rewriter = new HTMLRewriter();
    for (const { kind } of VOLUNTEER_LISTS)
      rewriter = rewriter.on(`[data-slot="count-${kind}"]`, showText(openingCount(kind, openings)));
    return finish(rewriter.transform(page), 200);
  } catch (error) {
    console.error('join: listings could not be read', error instanceof Error ? error.name : '');
    return finish(page, 200);
  }
};
