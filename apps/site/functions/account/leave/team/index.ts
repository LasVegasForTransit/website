/// <reference types="@cloudflare/workers-types" />

// /account/leave/team: leave one team. GET says what ends; POST does it.
import { t } from '@lasvegasfortransit/platform-core/messages';
import { leaveTeam, leavingSummary } from '@lasvegasfortransit/platform-storage/departures';
import { responsibleFor } from '@lasvegasfortransit/platform-storage/member-notices';
import { html, showHtml } from '../../../../platform/html';
import { contactName } from '../../../../platform/volunteer-page';
import { redirect, showText } from '../../../join/_page';
import { setValue, type SignInPagesEnv } from '../../../sign-in/_shared';
import { accountPage, backToAccount, field, formOf, sendNotices, signedIn } from '../../_account';

export const onRequestGet: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  const db = signed.env.PLATFORM_DB;
  const id = new URL(request.url).searchParams.get('team') ?? '';
  const { teams } = await leavingSummary(db, signed.person.id);
  const team = teams.find((entry) => entry.committeeId === id);
  if (!team) return redirect('/account/leave/');
  const lead = (await responsibleFor(db, id)).find(
    (contact) => contact.personId !== signed.person.id,
  );
  const title = t('volunteer.leave.teamTitle', { team: team.name });
  const effects = [
    team.role === 'lead'
      ? t('volunteer.leave.teamLeadBody')
      : t('volunteer.leave.teamBody', { lead: contactName(lead) }),
    t('volunteer.leave.teamBodyDiscord'),
  ];
  return accountPage(env, request, '/account/leave/team/', {
    fill: (rewriter) =>
      rewriter
        .on('title', {
          element(element) {
            element.setInnerContent(`${title} | LVBT`);
          },
        })
        .on('[data-slot="heading"]', showText(title))
        .on(
          '[data-slot="effects"]',
          showHtml(html`${effects.map((effect) => html`<li>${effect}</li>`)}`),
        )
        .on('input[name="team"]', setValue(id)),
  });
};

export const onRequestPost: PagesFunction<SignInPagesEnv> = async (context) => {
  const signed = await signedIn(context.env, context.request);
  if (signed instanceof Response) return signed;
  const team = field(await formOf(context.request), 'team').slice(0, 100);
  if (!(await leaveTeam(signed.env.PLATFORM_DB, signed.person.id, team)))
    return redirect('/account/leave/');
  sendNotices(context, signed.env);
  return backToAccount('left_team');
};
