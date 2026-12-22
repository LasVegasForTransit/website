/// <reference types="@cloudflare/workers-types" />

// /account/leave: three separate choices, each saying what it ends. Stop the newsletter, leave
// a team, or leave LVBT.
import { t } from '@lasvegasfortransit/platform-core/messages';
import { leavingSummary } from '@lasvegasfortransit/platform-storage/departures';
import { responsibleFor } from '@lasvegasfortransit/platform-storage/member-notices';
import { buttonClass } from '../../../src/components/app/styles';
import { accountView } from '../../../platform/account';
import { html, showHtml } from '../../../platform/html';
import { contactName } from '../../../platform/volunteer-page';
import { redirect } from '../../join/_page';
import type { SignInPagesEnv } from '../../sign-in/_shared';
import { accountPage, signedIn } from '../_account';

const ROW =
  'grid gap-x-8 gap-y-4 border-t border-on-surface/15 py-6 last:border-b sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center';

export const onRequestGet: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  const db = signed.env.PLATFORM_DB;
  const view = await accountView(db, signed.person.id);
  if (view?.person.membership_status !== 'member') return redirect('/account/');
  const summary = await leavingSummary(db, signed.person.id);
  const teams = await Promise.all(
    summary.teams.map(async (team) => ({
      ...team,
      contacts: await responsibleFor(db, team.committeeId),
    })),
  );
  const row = (title: string, body: string, action: ReturnType<typeof html>) =>
    html`<li class="${ROW}">
      <div class="min-w-0">
        <h2 class="text-title-md">${title}</h2>
        <p class="mt-2 max-w-prose">${body}</p>
      </div>
      ${action}
    </li>`;
  const choices = html`${row(
    t('volunteer.leave.newsletter'),
    t('volunteer.leave.newsletterBody'),
    view.newsletterOn
      ? html`<form method="post" action="/account/contact/">
          <input type="hidden" name="action" value="newsletter_off" />
          <button type="submit" class="${buttonClass.secondary}">
            ${t('volunteer.turnOff')}<span class="sr-only">: ${t('volunteer.newsletter')}</span>
          </button>
        </form>`
      : html`<p class="font-bold">${t('volunteer.leave.newsletterIsOff')}</p>`,
  )}
  ${teams.map((team) => {
    const lead = team.contacts.find((contact) => contact.personId !== signed.person.id);
    return row(
      t('volunteer.leave.team', { team: team.name }),
      t('volunteer.leave.teamBody', { lead: contactName(lead) }),
      html`<a href="/account/leave/team/?team=${team.committeeId}" class="${buttonClass.secondary}"
        >${t('volunteer.leave.confirmTeam')}<span class="sr-only">: ${team.name}</span></a
      >`,
    );
  })}
  ${row(
    t('volunteer.leave.lvbt'),
    t('volunteer.leave.lvbtBody'),
    html`<a href="/account/leave/lvbt/" class="${buttonClass.secondary}"
      >${t('volunteer.leave.lvbt')}</a
    >`,
  )}`;
  return accountPage(env, request, '/account/leave/', {
    fill: (rewriter) => rewriter.on('[data-slot="choices"]', showHtml(choices)),
  });
};
