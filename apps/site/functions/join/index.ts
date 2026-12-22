/// <reference types="@cloudflare/workers-types" />

// /join: how to become a member, and how many roles and projects are open.
import type { Db } from '@lasvegasfortransit/platform-storage/db';
import { publicOpenings } from '@lasvegasfortransit/platform-storage/openings';
import { openingCount } from '../../platform/open-work-page';
import { VOLUNTEER_LISTS } from '../../src/lib/volunteer-lists';
import { builtPage, finish, showText, type JoinEnv } from './_page';

export const onRequestGet: PagesFunction<JoinEnv> = async ({ env, request }) => {
  const page = await builtPage(env, request, '/join/');
  if (!env.PLATFORM_DB) return finish(page, 200);
  try {
    const openings = await publicOpenings(env.PLATFORM_DB as unknown as Db);
    let rewriter = new HTMLRewriter();
    for (const { kind } of VOLUNTEER_LISTS)
      rewriter = rewriter.on(`[data-slot="count-${kind}"]`, showText(openingCount(kind, openings)));
    return finish(rewriter.transform(page), 200);
  } catch (error) {
    console.error('join: listings could not be read', error instanceof Error ? error.name : '');
    return finish(page, 200);
  }
};
