/// <reference types="@cloudflare/workers-types" />

// /account/contact: turn the newsletter, or calls and texts, on or off. Neither changes
// membership. "Rejoin LVBT" posts here too.
import { setCallPermission, turnOffNewsletter, turnOnNewsletter } from '../../../platform/account';
import { redirect } from '../../join/_page';
import type { SignInPagesEnv } from '../../sign-in/_shared';
import { backToAccount, field, formOf, signedIn } from '../_account';

export const onRequestGet: PagesFunction = () => redirect('/account/#contact');

export const onRequestPost: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  const { person } = signed;
  switch (field(await formOf(request), 'action')) {
    case 'newsletter_off':
      return backToAccount(
        (await turnOffNewsletter(signed.env, person.id)) ? 'newsletter_off' : 'unavailable',
      );
    case 'newsletter_on':
      return backToAccount(
        (await turnOnNewsletter(signed.env, person)) ? 'newsletter_on' : 'unavailable',
      );
    case 'rejoin':
      return backToAccount(
        (await turnOnNewsletter(signed.env, person)) ? 'rejoined' : 'unavailable',
      );
    case 'calls_on':
      await setCallPermission(signed.env.PLATFORM_DB, person.id, true);
      return backToAccount('calls_on');
    case 'calls_off':
      await setCallPermission(signed.env.PLATFORM_DB, person.id, false);
      return backToAccount('calls_off');
    default:
      return redirect('/account/');
  }
};
