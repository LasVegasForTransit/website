/// <reference types="@cloudflare/workers-types" />

// /account/discord/connected: what a member sees right after connecting
// Discord. It reads the verified account and the roles LVBT keeps in sync,
// then hands off to Discord, whose server onboarding covers the rest.

import { formatMonthYear, t } from '@lasvegasfortransit/platform-core/messages';
import { regionName } from '@lasvegasfortransit/platform-core/regions';
import { readSession } from '@lasvegasfortransit/platform-storage/auth';
import { escapeHtml } from '@lasvegasfortransit/platform-integrations/email';
import { isDiscordId as discordId } from '@lasvegasfortransit/platform-core/discord-identity';
import {
  DiscordLinkService,
  type DiscordConnectionSummary,
} from '@lasvegasfortransit/platform-storage/discord-link';
import {
  requestDiscordChannels,
  type DiscordChannelLink,
} from '@lasvegasfortransit/platform-integrations/discord-channels';
import { linkClass, tagClass } from '../../../src/components/app/styles';
import { accountView } from '../../../platform/account';
import { accountPage } from '../_account';
import { show, showText } from '../../join/_page';
import type { SignInPagesEnv } from '../../sign-in/_shared';
import { discordMember, discordReply } from './_discord';

/** One list item per synced committee, in the order the summary gives them. */
export function committeeItems(connection: DiscordConnectionSummary): string {
  return connection.committees
    .map(
      (committee) =>
        `<li>${escapeHtml(
          committee.lead
            ? t('discord.accessLead', { name: committee.name })
            : t('discord.accessCommittee', { name: committee.name }),
        )}</li>`,
    )
    .join('');
}

/** Each channel the member's roles open, linked by name. */
export function channelItems(guildId: string, channels: DiscordChannelLink[]): string {
  return channels
    .map(
      (channel) =>
        `<li><a href="https://discord.com/channels/${guildId}/${channel.id}" class="${linkClass}">#${escapeHtml(channel.name)}</a>${channel.description ? `<p class="mt-1 text-on-surface-variant">${escapeHtml(channel.description)}</p>` : ''}</li>`,
    )
    .join('');
}

export interface MemberLabels {
  area: string | null;
  committees: DiscordConnectionSummary['committees'];
}

/** The labels on the member card: area first, then committees. */
export function labelItems({ area, committees }: MemberLabels): string {
  const labels = [
    ...(area ? [{ text: area, primary: true }] : []),
    ...committees.map((committee) => ({
      text: committee.lead ? t('discord.cardLead', { name: committee.name }) : committee.name,
      primary: false,
    })),
  ];
  return labels
    .map(
      (label) =>
        `<li class="${label.primary ? tagClass.primary : tagClass.default}">${escapeHtml(label.text)}</li>`,
    )
    .join('');
}

export interface MemberCard {
  name: string;
  username: string;
  memberSince: string | null;
  labels: string;
}

/** The member card: Discord account, how long they've been a member, and their labels. */
export function fillMemberCard(rewriter: HTMLRewriter, card: MemberCard): HTMLRewriter {
  let filled = rewriter
    .on('[data-slot="discord-initial"]', showText(Array.from(card.name)[0]?.toUpperCase() ?? 'D'))
    .on('[data-slot="discord-display-name"]', showText(card.name))
    .on('[data-slot="discord-username"]', showText(`@${card.username}`));
  if (card.memberSince)
    filled = filled.on(
      '[data-slot="discord-member-since"]',
      showText(t('account.memberSince', { date: formatMonthYear(new Date(card.memberSince)) })),
    );
  if (card.labels)
    filled = filled.on('[data-slot="discord-labels"]', {
      element(element) {
        element.removeAttribute('hidden');
        element.setInnerContent(card.labels, { html: true });
      },
    });
  return filled;
}

export function discordServerUrl(guildId: string | undefined): string | null {
  return discordId(guildId) ? `https://discord.com/channels/${guildId}` : null;
}

export const onRequestGet: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await discordMember(env, request);
  // The connect page explains why connecting is unavailable, as a full page.
  if (signed instanceof Response)
    return signed.status < 400
      ? signed
      : discordReply(null, 303, { Location: '/account/discord/' });
  const connection = await new DiscordLinkService(signed.platform).connection(signed.sessionToken);
  if (!connection) return discordReply(null, 303, { Location: '/account/discord/' });
  const server = discordServerUrl(env.LVBT_DISCORD_GUILD_ID);
  const guildId = server ? env.LVBT_DISCORD_GUILD_ID : undefined;
  // Live channel names come from the jobs Worker; without them the page lists roles by name.
  const channels =
    guildId && env.LVBT_DISCORD_JOBS
      ? await requestDiscordChannels(env.LVBT_DISCORD_JOBS, {
          member: connection.memberRole,
          roleIds: connection.roleIds,
        })
      : null;
  const session = await readSession(signed.platform, signed.sessionToken);
  const view = session ? await accountView(signed.platform.PLATFORM_DB, session.personId) : null;
  const card: MemberCard = {
    name: connection.displayName ?? connection.username,
    username: connection.username,
    memberSince: view?.memberSince ?? null,
    labels: labelItems({
      area: view ? (regionName(view.person.region_id) ?? view.person.place_name ?? null) : null,
      committees: connection.committees,
    }),
  };
  return accountPage(env, request, '/account/discord/connected/', {
    fill: (rewriter) => {
      let filled = fillMemberCard(rewriter, card);
      if (channels?.length && guildId)
        filled = filled.on('[data-slot="discord-access"]', {
          element(element) {
            element.setInnerContent(channelItems(guildId, channels), { html: true });
          },
        });
      else {
        if (connection.memberRole)
          filled = filled.on('[data-slot="discord-access-member"]', show());
        if (connection.committees.length)
          filled = filled.on('[data-slot="discord-access-committees"]', {
            element(element) {
              element.replace(committeeItems(connection), { html: true });
            },
          });
      }
      if (!connection.committees.length)
        filled = filled.on('[data-slot="discord-access-none"]', show());
      // The first channel is where a new member says hi; without one, the button opens the server.
      const first = channels?.[0];
      if (first && guildId)
        filled = filled
          .on('[data-slot="discord-say-hi-reason"]', show())
          .on('[data-slot="discord-open"]', {
            element(element) {
              element.setAttribute('href', `https://discord.com/channels/${guildId}/${first.id}`);
            },
          })
          .on('[data-slot="discord-open"]', showText(t('discord.sayHi', { name: first.name })));
      else if (server)
        filled = filled.on('[data-slot="discord-open"]', {
          element(element) {
            element.setAttribute('href', server);
          },
        });
      return filled;
    },
  });
};
