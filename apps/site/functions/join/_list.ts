/// <reference types="@cloudflare/workers-types" />

// /join/roles and /join/projects: one kind each, from the listings staff edit in the staff portal.
// ?q= searches the projects.
import type { Db } from '@lasvegasfortransit/platform-storage/db';
import { publicOpenings, type OpeningKind } from '@lasvegasfortransit/platform-storage/openings';
import { showHtml } from '../../platform/html';
import { openingList } from '../../platform/open-work-page';
import { listPath } from '../../src/lib/volunteer-lists';
import { builtPage, finish, type JoinEnv } from './_page';
import { setValue } from '../sign-in/_shared';

export function listPage(kind: OpeningKind): PagesFunction<JoinEnv> {
  return async ({ env, request }) => {
    const page = await builtPage(env, request, listPath(kind));
    if (!env.PLATFORM_DB) return finish(page, 200);
    try {
      const openings = await publicOpenings(env.PLATFORM_DB as unknown as Db);
      const query =
        kind === 'project'
          ? (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100)
          : '';
      return finish(
        new HTMLRewriter()
          .on('[data-slot="openings"]', showHtml(openingList(kind, openings, query)))
          .on('input[name="q"]', setValue(query))
          .transform(page),
        200,
      );
    } catch (error) {
      console.error('join: the list could not be read', error instanceof Error ? error.name : '');
      return finish(page, 200);
    }
  };
}
