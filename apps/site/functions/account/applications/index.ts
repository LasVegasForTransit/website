/// <reference types="@cloudflare/workers-types" />

// /account/applications/?id=…: one of your own applications, with the lead's questions and
// your answers. POST sends an answer.
import { formatDate, t } from '@lasvegasfortransit/platform-core/messages';
import {
  CommitteeApplicationService,
  NOTE_LIMIT,
} from '@lasvegasfortransit/platform-storage/committee-applications';
import { applicationContact } from '../../../platform/account-home';
import { applicationTitle, stepper } from '../../../platform/get-involved-page';
import { Html, html, showHtml } from '../../../platform/html';
import { contactLine } from '../../../platform/volunteer-page';
import { show, showText } from '../../join/_page';
import { setValue, type SignInPagesEnv } from '../../sign-in/_shared';
import {
  accountPage,
  backToAccount,
  field,
  formOf,
  sendNotices,
  signedIn,
  type Signed,
} from '../_account';

async function page(
  env: SignInPagesEnv,
  request: Request,
  input: { signed: Signed; id: string; answer?: string; error?: string },
): Promise<Response> {
  const db = input.signed.env.PLATFORM_DB;
  const service = new CommitteeApplicationService(db);
  const application = await service.own(input.signed.person.id, input.id);
  if (!application) return backToAccount('application_unknown');
  const messages = await service.messages(application.id);
  const contact = await applicationContact(db, application);
  const title = applicationTitle(application);
  const note = await service.ownNote(input.signed.person.id, application.id);
  const sent = (iso: string) => formatDate(new Date(iso));
  const conversation = html`${
    note &&
    html`<li>
      <p class="text-sm font-bold">
        ${t('volunteer.conversation.note')}, ${sent(application.submittedAt)}
      </p>
      <p class="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">${note}</p>
    </li>`
  }${messages.map(
    (message) =>
      html`<li class="${!message.fromApplicant && 'border-l-4 border-primary pl-5'}">
        <p class="text-sm font-bold">
          ${message.fromApplicant ? t('volunteer.conversation.you') : (message.authorName ?? t('volunteer.someone'))},
          ${sent(message.sentAt)}
        </p>
        <p class="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">${message.body}</p>
      </li>`,
  )}${
    application.decisionNote &&
    application.state !== 'withdrawn' &&
    html`<li class="border-l-4 border-primary pl-5">
      <p class="text-sm font-bold">
        ${contact?.name || t('volunteer.someone')},
        ${sent(application.decidedAt ?? application.submittedAt)}
      </p>
      <p class="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">${application.decisionNote}</p>
    </li>`
  }`;
  return accountPage(env, request, '/account/applications/', {
    status: input.error ? 400 : 200,
    fill: (rewriter) => {
      let filled = rewriter
        .on('[data-slot="heading"]', showText(title))
        .on('[data-slot="progress"]', showHtml(new Html(stepper(application))));
      if (conversation.text)
        filled = filled
          .on('[data-slot="messages-section"]', show())
          .on('[data-slot="messages"]', showHtml(conversation));
      const line = contactLine(contact, application.committeeName);
      if (line && application.state === 'submitted')
        filled = filled.on('[data-slot="contact"]', showHtml(line));
      if (application.waitingOnApplicant)
        filled = filled
          .on('[data-slot="answer-form"]', show())
          .on('input[name="id"]', setValue(application.id))
          .on('textarea[name="answer"]', showText(input.answer ?? ''));
      if (input.error) filled = filled.on('[data-slot="notice"]', showText(input.error));
      return filled;
    },
  });
}

export const onRequestGet: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  const id = (new URL(request.url).searchParams.get('id') ?? '').slice(0, 40);
  return page(env, request, { signed, id });
};

export const onRequestPost: PagesFunction<SignInPagesEnv> = async (context) => {
  const signed = await signedIn(context.env, context.request);
  if (signed instanceof Response) return signed;
  const form = await formOf(context.request);
  const id = field(form, 'id').slice(0, 40);
  const answer = field(form, 'answer');
  if (!answer.trim() || answer.trim().length > NOTE_LIMIT)
    return page(context.env, context.request, {
      signed,
      id,
      answer: answer.slice(0, NOTE_LIMIT),
      error: answer.trim() ? t('applications.tooLong') : t('volunteer.conversation.empty'),
    });
  const saved = await new CommitteeApplicationService(signed.env.PLATFORM_DB).answer(
    signed.person.id,
    id,
    answer,
  );
  if (!saved) return backToAccount('application_unknown');
  sendNotices(context, signed.env);
  return backToAccount('answered');
};
