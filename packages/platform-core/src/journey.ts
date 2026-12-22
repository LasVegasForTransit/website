// The stages and steps of volunteering, in the order they happen. The `volunteer_journeys` view
// (platform-storage/migrations/0072_volunteer_journeys.sql) works out which one each person is
// at; the member account and the staff portal turn them into words from here, so both portals
// describe a person the same way.

export const STAGES = [
  'joined',
  'welcomed',
  'on_team',
  'first_task_done',
  'regular',
  'left',
] as const;
export type Stage = (typeof STAGES)[number];

/** What happens next. Null for team leads and people who left. */
export type Step =
  | 'welcome'
  | 'suggest_team'
  | 'reply_application'
  | 'answer_question'
  | 'first_task'
  | 'finish_task'
  | 'confirm_task'
  | 'next_task'
  | 'check_in';

/** The four steps members see. Someone who was welcomed is still at "Joined". */
export const MEMBER_STEPS = ['joined', 'on_team', 'first_task', 'regular'] as const;
export type MemberStep = (typeof MEMBER_STEPS)[number];

export type StepState = 'done' | 'current' | 'next';

/** Where a member is in the four steps. The step they are working towards is current. */
export function memberSteps(stage: Stage): { step: MemberStep; state: StepState }[] {
  const reached = { joined: 1, welcomed: 1, on_team: 2, first_task_done: 3, regular: 4, left: 0 }[
    stage
  ];
  return MEMBER_STEPS.map((step, index) => ({
    step,
    state: index < reached ? 'done' : index === reached ? 'current' : 'next',
  }));
}
/** Days a lead has to reply to an application, an answer or a finished task. */
export const REPLY_DAYS = 3;
/** Days to finish a task when nobody sets another date. */
export const TASK_DAYS = 7;

/** What can be waiting for a lead or an administrator in the staff portal. */
export type NeedKind =
  | 'reply_application'
  | 'confirm_task'
  | 'late_task'
  | 'welcome'
  | 'suggest_team'
  | 'first_task'
  | 'next_task'
  | 'check_in'
  | 'choose_lead'
  | 'listing_owner'
  | 'failed_emails'
  | 'failed_alerts';
