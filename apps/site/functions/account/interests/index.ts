/// <reference types="@cloudflare/workers-types" />

// /account/interests: the teams a member would like to help and when they are free.
import {
  interestTeams,
  memberInterests,
  updatePreferences,
} from '@lasvegasfortransit/platform-storage/member-preferences';
import { redirect } from '../../join/_page';
import { setValue, type SignInPagesEnv } from '../../sign-in/_shared';
import { showHtml } from '../../../platform/html';
import { teamChoices } from '../../../platform/team-choices';
import { checkValues } from '../../../platform/week-picker';
import { accountPage, backToAccount, field, formOf, signedIn } from '../_account';

const texts = (form: FormData, name: string) =>
  form.getAll(name).filter((value) => typeof value === 'string');

export const onRequestGet: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  if (signed.person.membershipStatus !== 'member') return redirect('/account/');
  const db = signed.env.PLATFORM_DB;
  const [interests, teams] = await Promise.all([
    memberInterests(db, signed.person.id),
    interestTeams(db),
  ]);
  return accountPage(env, request, '/account/interests/', {
    fill: (rewriter) =>
      checkValues(rewriter, interests)
        .on('[data-slot="team-choices"]', showHtml(teamChoices(teams, interests.teamIds)))
        .on('input[name="availability"]', setValue(interests.availability)),
  });
};

export const onRequestPost: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  const form = await formOf(request);
  await updatePreferences(signed.env.PLATFORM_DB, signed.person.id, {
    teamIds: texts(form, 'teams'),
    availableHours: texts(form, 'hours'),
    ifNeededHours: texts(form, 'if_needed'),
    availability: field(form, 'availability'),
  });
  return backToAccount('interests');
};
