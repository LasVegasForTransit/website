/// <reference types="@cloudflare/workers-types" />

// /join/member: the join form. GET serves the built form with a fresh
// one-time token. POST joins the visitor, or serves the form again with their
// input and the errors. The newsletter box posts here too, as JSON when its
// script runs and as an ordinary form when it doesn't.

import { ulid } from '@lasvegasfortransit/platform-core/ids';
import {
  readJoinForm,
  validOpening,
  validReferral,
  type JoinInput,
} from '@lasvegasfortransit/platform-core/join-form';
import { processJoin, type JoinOutcome } from '../../../platform/join';
import { t } from '@lasvegasfortransit/platform-core/messages';
import { interestTeams } from '@lasvegasfortransit/platform-storage/member-preferences';
import { publicOpening, type Opening } from '@lasvegasfortransit/platform-storage/openings';
import { openingPath } from '../../../platform/open-work-page';
import { askForCode, stepCookie } from '../../../platform/sign-in';
import { platformSignIn, type SignInPagesEnv } from '../../sign-in/_shared';
import { renderJoinForm, type FormState } from '../_form';
import { joinStepCookie, platformEnv, redirect, wantsJson, type JoinEnv } from '../_page';

const FORM_PATH = '/join/member/';

async function pickedOpening(env: JoinEnv, slug: string | null): Promise<Opening | null> {
  const platform = platformEnv(env);
  if (!platform || !slug) return null;
  const opening = await publicOpening(platform.PLATFORM_DB, slug);
  return opening?.status === 'open' ? opening : null;
}

async function renderForm(
  env: JoinEnv,
  request: Request,
  state: FormState & { slug?: string | null },
  status: number,
): Promise<Response> {
  const platform = platformEnv(env);
  const [opening, teams] = await Promise.all([
    pickedOpening(env, state.slug ?? state.input?.opening ?? null),
    platform ? interestTeams(platform.PLATFORM_DB) : [],
  ]);
  return renderJoinForm(env, request, { ...state, opening, teams, path: FORM_PATH }, status);
}

interface JoinContext {
  env: JoinEnv & SignInPagesEnv;
  request: Request;
  waitUntil: (promise: Promise<unknown>) => void;
}

/**
 * Someone who picked a role or project goes on to it. Their email needs confirming first, so send
 * the sign-in code now. Null when that isn't possible; the welcome page then links to it.
 */
async function continueToOpening(
  context: JoinContext,
  email: string,
  opening: Opening,
): Promise<Response | null> {
  const signIn = platformSignIn(context.env);
  if (!signIn) return null;
  const outcome = await askForCode(signIn, {
    email,
    next: openingPath(opening),
    callerAddress: context.request.headers.get('CF-Connecting-IP') ?? 'unknown',
    origin: new URL(context.request.url).origin,
  });
  if (outcome.kind !== 'sent') return null;
  if (outcome.send) context.waitUntil(outcome.send());
  return redirect('/sign-in/code/', {
    'Set-Cookie': await stepCookie(signIn.LVBT_SIGN_IN_SECRET, outcome.step),
  });
}

function jsonOutcome(outcome: JoinOutcome): Response {
  const status =
    outcome.kind === 'invalid'
      ? 400
      : outcome.kind === 'rate_limited'
        ? 429
        : outcome.kind === 'unavailable'
          ? 503
          : 200;
  const body =
    outcome.kind === 'invalid'
      ? { status: outcome.kind, errors: outcome.errors }
      : { status: outcome.kind === 'discarded' ? 'joined' : outcome.kind };
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export const onRequestGet: PagesFunction<JoinEnv> = async ({ env, request }) =>
  renderForm(
    env,
    request,
    {
      formToken: ulid(),
      referral: validReferral(new URL(request.url).searchParams.get('from')),
      slug: validOpening(new URL(request.url).searchParams.get('for')),
    },
    200,
  );

/** They joined. Go on to the role or project they picked, or to the welcome page. */
async function welcome(
  context: JoinContext,
  input: JoinInput,
  outcome: Extract<JoinOutcome, { kind: 'joined' }>,
): Promise<Response> {
  const opening = await pickedOpening(context.env, input.opening);
  const continued = opening ? await continueToOpening(context, outcome.email, opening) : null;
  if (continued) return continued;
  const secret = platformEnv(context.env)?.LVBT_LINK_SIGNING_SECRET ?? '';
  const cookie = await joinStepCookie(secret, {
    personId: outcome.personId,
    givenName: outcome.givenName,
    email: outcome.email,
    address: outcome.address,
    interests: input.interests,
    referral: input.referral,
    opening: opening?.slug ?? null,
  });
  const next = outcome.needsRegion && !opening ? '/join/member/region/' : '/join/member/welcome/';
  return redirect(next, { 'Set-Cookie': cookie });
}

export const onRequestPost: PagesFunction<JoinEnv & SignInPagesEnv> = async (context) => {
  const { env, request } = context;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return renderForm(env, request, { formToken: ulid() }, 400);
  }
  const input = readJoinForm(form);
  const formToken = input.formToken || ulid();
  const platform = platformEnv(env);

  const outcome: JoinOutcome = platform
    ? await processJoin(platform, input, request.headers.get('CF-Connecting-IP') ?? 'unknown')
    : { kind: 'unavailable' };

  if (wantsJson(request)) return jsonOutcome(outcome);

  switch (outcome.kind) {
    case 'discarded':
      return redirect('/join/member/welcome/');
    case 'rate_limited':
      return renderForm(env, request, { formToken, input, notice: t('join.rateLimited') }, 429);
    case 'invalid':
      return renderForm(env, request, { formToken, input, errors: outcome.errors }, 400);
    case 'unavailable':
      return renderForm(env, request, { formToken, input, notice: t('join.unavailable') }, 503);
    case 'joined':
      return welcome(context, input, outcome);
  }
};
