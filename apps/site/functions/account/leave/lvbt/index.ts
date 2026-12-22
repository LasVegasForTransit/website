/// <reference types="@cloudflare/workers-types" />

// /account/leave/lvbt: leave LVBT. GET lists everything that ends; POST ends it all at once.
import { t } from '@lasvegasfortransit/platform-core/messages';
import { leaveLvbt, leavingSummary } from '@lasvegasfortransit/platform-storage/departures';
import { responsibleFor } from '@lasvegasfortransit/platform-storage/member-notices';
import { accountView } from '../../../../platform/account';
import { html, showHtml } from '../../../../platform/html';
import { contactName } from '../../../../platform/volunteer-page';
import { redirect, show } from '../../../join/_page';
import type { SignInPagesEnv } from '../../../sign-in/_shared';
import { accountPage, backToAccount, sendNotices, signedIn } from '../../_account';

export const onRequestGet: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  const db = signed.env.PLATFORM_DB;
  const view = await accountView(db, signed.person.id);
  if (view?.person.membership_status !== 'member') return redirect('/account/');
  const summary = await leavingSummary(db, signed.person.id);
  if (summary.onlyAdministrator)
    return accountPage(env, request, '/account/leave/lvbt/', {
      fill: (rewriter) => rewriter.on('[data-slot="only-administrator"]', show()),
    });
  const teams = await Promise.all(
    summary.teams.map(async (team) => {
      const lead = (await responsibleFor(db, team.committeeId)).find(
        (contact) => contact.personId !== signed.person.id,
      );
      return team.role === 'lead'
        ? t('volunteer.leave.lvbtTeamLead', { team: team.name })
        : t('volunteer.leave.lvbtTeam', {
            team: team.name,
            lead: contactName(lead),
          });
    }),
  );
  const ends = [
    t('volunteer.leave.lvbtMembership'),
    ...teams,
    ...summary.applications.map((entry) =>
      t('volunteer.leave.lvbtApplication', { title: entry.title }),
    ),
    t('volunteer.leave.lvbtEmails'),
  ];
  return accountPage(env, request, '/account/leave/lvbt/', {
    fill: (rewriter) =>
      rewriter
        .on('[data-slot="confirm"]', show())
        .on(
          '[data-slot="effects"]',
          showHtml(html`${ends.map((entry) => html`<li>${entry}</li>`)}`),
        ),
  });
};

export const onRequestPost: PagesFunction<SignInPagesEnv> = async (context) => {
  const signed = await signedIn(context.env, context.request);
  if (signed instanceof Response) return signed;
  const outcome = await leaveLvbt(signed.env.PLATFORM_DB, signed.person.id);
  if (outcome === 'only_administrator') return redirect('/account/leave/lvbt/');
  if (outcome === 'unavailable') return backToAccount('unavailable');
  sendNotices(context, signed.env);
  return backToAccount('left_lvbt');
};
