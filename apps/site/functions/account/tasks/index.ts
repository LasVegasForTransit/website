/// <reference types="@cloudflare/workers-types" />

// /account/tasks/?id=…: one of your tasks. What to do, by when and who to ask. POST says it is finished, or gives it back.
import { addDays, formatDay, lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { REPLY_DAYS } from '@lasvegasfortransit/platform-core/journey';
import { formatDate, t } from '@lasvegasfortransit/platform-core/messages';
import { responsibleFor } from '@lasvegasfortransit/platform-storage/member-notices';
import { MemberTaskService } from '@lasvegasfortransit/platform-storage/volunteer-tasks';
import { emailLink, html, showHtml } from '../../../platform/html';
import { contactName } from '../../../platform/volunteer-page';
import { redirect, show, showText } from '../../join/_page';
import { setValue, type SignInPagesEnv } from '../../sign-in/_shared';
import { accountPage, backToAccount, field, formOf, sendNotices, signedIn } from '../_account';

export const onRequestGet: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  const db = signed.env.PLATFORM_DB;
  const id = (new URL(request.url).searchParams.get('id') ?? '').slice(0, 40);
  const task = await new MemberTaskService(db).entry(signed.person.id, id);
  if (!task || task.state === 'released') return redirect('/account/');
  const contact = (await responsibleFor(db, task.committeeId, task.contactId)).find(
    (person) => person.personId !== signed.person.id,
  );
  const name = contactName(contact);
  const facts = [
    { label: t('volunteer.taskPage.due'), value: html`${formatDay(task.dueOn)}` },
    ...(task.committeeName
      ? [{ label: t('volunteer.taskPage.team'), value: html`${task.committeeName}` }]
      : []),
    {
      label: t('volunteer.taskPage.contact'),
      value: html`${name}${contact?.email && html`<span class="block text-sm font-normal">${emailLink(contact.email)}</span>`}`,
    },
  ];
  const answerBy = addDays(lasVegasDay(new Date(task.submittedAt ?? Date.now())), REPLY_DAYS);
  const status =
    task.state === 'submitted'
      ? t('volunteer.taskPage.checking', { contact: name, date: formatDay(answerBy) })
      : task.state === 'done'
        ? t('volunteer.taskPage.done', {
            contact: task.confirmedByName ?? name,
            date: formatDate(new Date(task.doneAt ?? task.assignedAt)),
          })
        : null;
  return accountPage(env, request, '/account/tasks/', {
    fill: (rewriter) => {
      let filled = rewriter
        .on('title', {
          element(element) {
            element.setInnerContent(`${task.title} | LVBT`);
          },
        })
        .on('[data-slot="heading"]', showText(task.title))
        .on(
          '[data-slot="facts"]',
          showHtml(
            html`${facts.map(
              (fact) =>
                html`<div>
                  <dt class="text-sm font-semibold text-on-surface-variant">${fact.label}</dt>
                  <dd class="mt-1 font-bold [overflow-wrap:anywhere]">${fact.value}</dd>
                </div>`,
            )}`,
          ),
        );
      if (task.details) filled = filled.on('[data-slot="details"]', showText(task.details));
      if (status) filled = filled.on('[data-slot="status"]', showText(status));
      if (task.state === 'assigned')
        filled = filled
          .on('[data-slot="finish"]', show())
          .on('input[name="id"]', setValue(task.id))
          .on(
            '[data-slot="note-label"]',
            showText(t('volunteer.taskPage.noteLabel', { contact: name })),
          )
          .on(
            '[data-slot="give-back-body"]',
            showText(t('volunteer.taskPage.giveBackBody', { contact: name })),
          );
      return filled;
    },
  });
};

export const onRequestPost: PagesFunction<SignInPagesEnv> = async (context) => {
  const signed = await signedIn(context.env, context.request);
  if (signed instanceof Response) return signed;
  const form = await formOf(context.request);
  const id = field(form, 'id').slice(0, 40);
  const tasks = new MemberTaskService(signed.env.PLATFORM_DB);
  if (field(form, 'action') === 'give_back') {
    if (!(await tasks.giveBack(signed.person.id, id))) return redirect('/account/');
    return backToAccount('task_given_back');
  }
  if (!(await tasks.submit(signed.person.id, id, field(form, 'note').slice(0, 2000))))
    return redirect('/account/');
  sendNotices(context, signed.env);
  return backToAccount('task_sent');
};
