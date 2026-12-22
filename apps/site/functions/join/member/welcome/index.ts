/// <reference types="@cloudflare/workers-types" />

// /join/member/welcome: "You're in." Shows only what this browser just
// submitted, read from the signed join-step cookie.

import { t } from '@lasvegasfortransit/platform-core/messages';
import { discordLinkConfigured } from '@lasvegasfortransit/platform-integrations/discord-link';
import { featuredWelcomeAction, welcomeAction } from '../../../../platform/member-welcome';
import { publicOpening } from '@lasvegasfortransit/platform-storage/openings';
import { openingPath } from '../../../../platform/open-work-page';
import {
  builtPage,
  show,
  finish,
  platformEnv,
  readJoinStep,
  showEmailText,
  showText,
  type JoinEnv,
} from '../../_page';

export const onRequestGet: PagesFunction<JoinEnv> = async ({ env, request }) => {
  const page = await builtPage(env, request, '/join/member/welcome/');
  const platform = platformEnv(env);
  const step = platform ? await readJoinStep(platform.LVBT_LINK_SIGNING_SECRET, request) : null;
  let rewriter = new HTMLRewriter();
  if (discordLinkConfigured(env))
    rewriter = rewriter.on('[data-slot="discord-invitation"]', show());
  if (!step) return finish(rewriter.transform(page), 200);

  if (step.givenName) {
    rewriter = rewriter.on(
      '[data-slot="heading"]',
      showText(t('welcome.headingNamed', { name: step.givenName })),
    );
  }
  if (step.email) {
    rewriter = rewriter.on(
      '[data-slot="sent-to"]',
      showEmailText(t('welcome.sentTo', { email: step.email })),
    );
  }
  const featured = platform
    ? await featuredWelcomeAction(platform.PLATFORM_DB, step.referral, step.interests)
    : null;
  const opening =
    platform && step.opening ? await publicOpening(platform.PLATFORM_DB, step.opening) : null;
  const action =
    opening?.status === 'open'
      ? {
          title: opening.title,
          description: t('welcome.openingRole'),
          label: t('welcome.openingRoleAction'),
          href: openingPath(opening),
        }
      : welcomeAction(step.interests, featured);
  rewriter = rewriter
    .on('[data-slot="next-action-title"]', showText(action.title))
    .on('[data-slot="next-action-description"]', showText(action.description))
    .on('[data-slot="next-action-link"]', {
      element(element) {
        element.setAttribute('href', action.href);
        element.setInnerContent(action.label);
      },
    });
  if (step.address === 'not_placed') {
    rewriter = rewriter.on('[data-slot="address-notice"]', showText(t('welcome.addressNotPlaced')));
  } else if (step.address === 'unavailable') {
    rewriter = rewriter.on(
      '[data-slot="address-notice"]',
      showText(t('welcome.addressUnavailable')),
    );
  }
  return finish(rewriter.transform(page), 200);
};
