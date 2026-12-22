/// <reference types="@cloudflare/workers-types" />

// /account/teams/join: join a team that is trying instant joining.
import { joinTeamNow } from '@lasvegasfortransit/platform-storage/team-details';
import { redirect } from '../../../join/_page';
import type { SignInPagesEnv } from '../../../sign-in/_shared';
import { backToAccount, field, formOf, sendNotices, signedIn } from '../../_account';

export const onRequestGet: PagesFunction = () => redirect('/account/#open-work');

export const onRequestPost: PagesFunction<SignInPagesEnv> = async (context) => {
  const signed = await signedIn(context.env, context.request);
  if (signed instanceof Response) return signed;
  const team = field(await formOf(context.request), 'team').slice(0, 100);
  const outcome = await joinTeamNow(signed.env.PLATFORM_DB, signed.person.id, team);
  if (outcome === 'joined') sendNotices(context, signed.env);
  return backToAccount(
    outcome === 'joined'
      ? 'team_joined'
      : outcome === 'already'
        ? 'application_on_team'
        : 'team_join_closed',
  );
};
