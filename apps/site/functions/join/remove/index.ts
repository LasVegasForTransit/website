/// <reference types="@cloudflare/workers-types" />

// /join/remove/?token=…: the unsubscribe link in our emails. GET only shows buttons, because
// email security scanners open links automatically. POST turns off the newsletter, or removes
// the details of someone who never joined.

import { t } from '@lasvegasfortransit/platform-core/messages';
import { checkRemovalToken, removeEmail, unsubscribe } from '../../../platform/remove';
import {
  builtPage,
  finish,
  platformEnv,
  show,
  showEmailText,
  showText,
  type JoinEnv,
} from '../_page';

const PAGE = '/join/remove/';

async function result(env: JoinEnv, request: Request, text: string): Promise<Response> {
  const page = await builtPage(env, request, PAGE);
  return finish(new HTMLRewriter().on('[data-slot="result"]', showText(text)).transform(page), 200);
}

export const onRequestGet: PagesFunction<JoinEnv> = async ({ env, request }) => {
  const token = new URL(request.url).searchParams.get('token') ?? '';
  const platform = platformEnv(env);
  const check =
    platform && token ? await checkRemovalToken(platform, token) : { kind: 'invalid' as const };
  if (check.kind === 'invalid') return result(env, request, t('remove.invalid'));

  const page = await builtPage(env, request, PAGE);
  const rewriter = new HTMLRewriter()
    .on('[data-slot="body"]', showEmailText(t('remove.body', { email: check.email })))
    .on('[data-slot="remove-form"]', show())
    .on('[data-slot="token"]', {
      element(element) {
        element.setAttribute('value', token);
      },
    });
  return finish(rewriter.transform(page), 200);
};

const RESULT = {
  removed: () => t('remove.removed'),
  unsubscribed: () => t('remove.done'),
  unavailable: () => t('remove.unavailable'),
  invalid: () => t('remove.invalid'),
};
const ONE_CLICK_STATUS = { unsubscribed: 200, unavailable: 503, invalid: 400 };

export const onRequestPost: PagesFunction<JoinEnv> = async ({ env, request }) => {
  const form = await request.formData().catch(() => new FormData());
  const oneClick = form.get('List-Unsubscribe') === 'One-Click';
  const token = oneClick ? new URL(request.url).searchParams.get('token') : form.get('token');
  const platform = platformEnv(env);
  if (oneClick) {
    if (!platform || typeof token !== 'string' || !token)
      return new Response(null, { status: 400 });
    const outcome = await unsubscribe(platform, token);
    return new Response(null, { status: ONE_CLICK_STATUS[outcome] });
  }
  if (!platform || typeof token !== 'string' || !token) {
    return result(env, request, t('remove.invalid'));
  }
  const outcome: keyof typeof RESULT =
    form.get('action') === 'remove'
      ? await removeEmail(platform, token)
      : await unsubscribe(platform, token);
  return result(env, request, RESULT[outcome]());
};
