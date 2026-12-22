/// <reference types="@cloudflare/workers-types" />

// /account: everything LVBT holds about the signed-in member, with a way to
// change each part. Sends a signed-out visitor to sign in and back.

import { accountHome, type Volunteering } from '../../platform/account-home';
import { showHtml } from '../../platform/html';
import {
  contactName,
  contactRows,
  finishedTasks,
  interestSummary,
  nextStepCard,
  progress,
  teamCards,
  workLists,
} from '../../platform/volunteer-page';
import { formatPhone } from '@lasvegasfortransit/platform-core/join-form';
import { formatDate, formatFullDate, t } from '@lasvegasfortransit/platform-core/messages';
import { show, showEmailText, showText } from '../join/_page';
import type { SignInPagesEnv } from '../sign-in/_shared';
import { accountPage, signedIn, takeNotice } from './_account';
import { discordLinkConfigured } from '@lasvegasfortransit/platform-integrations/discord-link';
import { DiscordLinkService } from '@lasvegasfortransit/platform-storage/discord-link';
import { SESSION_COOKIE, readCookie } from '@lasvegasfortransit/platform-core/web-auth';
import { fillDiscordProfile } from '../../platform/discord-profile-page';
import { applicationTitle, fillGetInvolved } from '../../platform/get-involved-page';
import { discordRegionVisibility } from '@lasvegasfortransit/platform-storage/discord-region';

// The notices a redirect can leave for this page, by the id in the cookie.
const NOTICES: Record<string, () => string> = {
  signed_in: () => t('signIn.signedIn'),
  discord_connected: () => t('discord.connectedNotice'),
  discord_disconnected: () => t('discord.disconnected'),
  discord_cancelled: () => t('discord.cancelled'),
  name: () => t('account.updated.name'),
  phone: () => t('account.updated.phone'),
  email: () => t('account.updated.email'),
  area: () => t('account.updated.area'),
  area_placed: () => t('account.updated.areaPlaced'),
  newsletter_off: () => t('volunteer.updated.newsletterOff'),
  newsletter_on: () => t('volunteer.updated.newsletterOn'),
  calls_on: () => t('volunteer.updated.callsOn'),
  calls_off: () => t('volunteer.updated.callsOff'),
  left_team: () => t('volunteer.updated.leftTeamPlain'),
  left_lvbt: () => t('volunteer.updated.leftLvbt'),
  rejoined: () => t('volunteer.updated.rejoined'),
  interests: () => t('volunteer.updated.interests'),
  answered: () => t('volunteer.updated.answeredPlain'),
  task_sent: () => t('volunteer.updated.taskSent'),
  task_given_back: () => t('volunteer.updated.taskGivenBack'),
  team_joined: () => t('volunteer.updated.joinedTeam'),
  team_join_closed: () => t('volunteer.updated.joinClosed'),
  unavailable: () => t('account.unavailable'),
  application_duplicate: () => t('applications.duplicate'),
  application_on_team: () => t('applications.alreadyOnTeam'),
  application_closed: () => t('applications.closed'),
  application_not_member: () => t('applications.notMember'),
  application_unknown: () => t('applications.unknown'),
  discord_region: () => t('discord.regionSaved'),
};

/** The notice text. "Sent" and "Withdrawn" name the application they are about. */
function noticeText(key: string | null, volunteering: Volunteering | null): string | undefined {
  const applications = volunteering?.applications ?? [];
  if (key === 'application_sent') {
    // The application just sent is the newest waiting one.
    const latest = applications.find((entry) => entry.state === 'submitted');
    const named = latest && latest.id === volunteering?.journey.applicationId;
    return t('applications.sent', {
      contact: named ? contactName(volunteering.contact) : t('applications.sentLead'),
      due: latest ? formatDate(new Date(latest.replyBy)) : '',
    });
  }
  if (key === 'application_withdrawn') {
    const latest = applications
      .filter((entry) => entry.state === 'withdrawn')
      .sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''))[0];
    return latest
      ? t('applications.withdrawnNotice', { title: applicationTitle(latest) })
      : undefined;
  }
  return key && Object.hasOwn(NOTICES, key) ? NOTICES[key]?.() : undefined;
}

/** A new Discord connection also says whether the member's region is shown there. */
function withRegionSharing(
  text: string | undefined,
  key: string | null,
  regionVisible: boolean | null,
): string | undefined {
  if (!text || key !== 'discord_connected') return text;
  return `${text} ${regionVisible ? t('discord.regionConnected') : t('discord.regionHidden')}`;
}

function fillVolunteering(
  rewriter: HTMLRewriter,
  data: Volunteering,
  discordConnected: boolean,
): HTMLRewriter {
  let filled = fillGetInvolved(rewriter, {
    applications: data.applications,
    committees: data.committees,
    onCommittees: new Set(data.teams.map((team) => team.committeeId)),
    instant: data.instant,
  })
    .on('[data-slot="volunteering"], [data-slot="volunteering-nav"]', show())
    .on('[data-slot="next-step"]', showHtml(nextStepCard(data)))
    .on('[data-slot="progress"]', showHtml(progress(data)))
    .on('[data-slot="open-work-list"]', showHtml(workLists(data)))
    .on('[data-slot="interest-summary"]', showHtml(interestSummary(data)));
  if (data.committees.length > 0) filled = filled.on('[data-slot="teams"]', show());
  if (data.applications.length > 0)
    filled = filled.on('[data-slot="applications"], [data-slot="applications-nav"]', show());
  if (data.teams.length > 0)
    filled = filled
      .on('[data-slot="team"], [data-slot="team-nav"]', show())
      .on('[data-slot="team-cards"]', showHtml(teamCards(data, discordConnected)));
  const finished = finishedTasks(data);
  if (finished)
    filled = filled
      .on('[data-slot="finished-tasks"]', show())
      .on('[data-slot="finished-tasks-body"]', showHtml(finished));
  return filled;
}

export const onRequestGet: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  const home = await accountHome(signed.env.PLATFORM_DB, signed.person.id);
  if (!home) return new Response(null, { status: 303, headers: { Location: '/sign-in/' } });
  const { view, volunteering } = home;
  const { person } = view;
  const notice = takeNotice(request);
  const name = [person.given_name, person.family_name].filter(Boolean).join(' ');
  const connectedDiscord = discordLinkConfigured(env)
    ? await new DiscordLinkService(signed.env).profile(readCookie(request, SESSION_COOKIE) ?? '')
    : null;
  const discord =
    person.membership_status === 'member' || connectedDiscord?.linked ? connectedDiscord : null;
  const regionVisible = discord
    ? await discordRegionVisibility(signed.env, readCookie(request, SESSION_COOKIE) ?? '')
    : null;
  const text = withRegionSharing(noticeText(notice.key, volunteering), notice.key, regionVisible);

  return accountPage(env, request, '/account/', {
    fill: (rewriter) => {
      let filled = fillDiscordProfile(rewriter, discord, regionVisible);
      if (volunteering)
        filled = fillVolunteering(filled, volunteering, Boolean(connectedDiscord?.linked)).on(
          '[data-slot="contact-rows"]',
          showHtml(contactRows(home)),
        );
      if (person.membership_status !== 'member')
        filled = filled.on('[data-slot="discord-manage"]', {
          element(element) {
            element.remove();
          },
        });
      if (person.given_name) {
        filled = filled.on(
          '[data-slot="greeting"]',
          showText(t('account.greetingNamed', { name: person.given_name })),
        );
      }
      if (name) filled = filled.on('[data-slot="name"]', showText(name));
      if (person.email) filled = filled.on('[data-slot="email"]', showEmailText(person.email));
      if (person.phone) {
        filled = filled.on('[data-slot="phone"]', showText(formatPhone(person.phone)));
      }
      if (view.area) filled = filled.on('[data-slot="area"]', showText(view.area));
      if (volunteering) {
        filled = filled
          .on(
            '[data-slot="member-since"]',
            showText(
              view.memberSince
                ? t('account.memberSince', { date: formatFullDate(new Date(view.memberSince)) })
                : t('account.member'),
            ),
          )
          .on('[data-slot="member-check"]', show());
      } else {
        filled = filled
          .on('[data-slot="rejoin"]', show())
          .on('[data-slot="membership-inactive"]', show());
      }
      if (text) filled = filled.on('[data-slot="notice"]', showText(text));
      return filled;
    },
    status: 200,
    headers: notice.clear,
  });
};
