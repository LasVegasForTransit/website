// What the account page shows: where the member is, what happens next and who does it, their
// teams, tasks and applications, and how we may contact them. Reads only.
import { lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import type { Db } from '@lasvegasfortransit/platform-storage/db';
import {
  CommitteeApplicationService,
  type ApplicationMessage,
  type MemberApplication,
  type OpenCommittee,
} from '@lasvegasfortransit/platform-storage/committee-applications';
import { leavingSummary, type OwnTeam } from '@lasvegasfortransit/platform-storage/departures';
import {
  memberInterests,
  type MemberInterests,
} from '@lasvegasfortransit/platform-storage/member-preferences';
import { responsibleFor, type Contact } from '@lasvegasfortransit/platform-storage/member-notices';
import { publicOpenings, type Opening } from '@lasvegasfortransit/platform-storage/openings';
import { loadActor } from '@lasvegasfortransit/platform-storage/staff-roles';
import { teamDetails, type TeamDetails } from '@lasvegasfortransit/platform-storage/team-details';
import {
  journeyFor,
  JourneyService,
  type Journey,
} from '@lasvegasfortransit/platform-storage/volunteer-journeys';
import {
  MemberTaskService,
  type VolunteerTask,
} from '@lasvegasfortransit/platform-storage/volunteer-tasks';
import { accountView, type AccountView } from './account';

export interface MemberTeam extends OwnTeam {
  details: TeamDetails | null;
}
export interface Volunteering {
  journey: Journey;
  /** Who the next step belongs to, or who to ask about it. */
  contact: Contact | null;
  /** The last question asked, when the member owes an answer. */
  question: ApplicationMessage | null;
  task: VolunteerTask | null;
  teams: MemberTeam[];
  tasks: VolunteerTask[];
  applications: MemberApplication[];
  committees: OpenCommittee[];
  instant: Set<string>;
  openings: Opening[];
  interests: MemberInterests;
  /** What is waiting in the staff portal, for leads and administrators. */
  waiting: number | null;
}
export interface AccountHome {
  view: AccountView;
  volunteering: Volunteering | null;
}

export async function instantTeams(db: Db, now = new Date()): Promise<Set<string>> {
  const { results } = await db
    .prepare(`SELECT id FROM committees WHERE accepting_members=1 AND instant_join_until>=?`)
    .bind(lasVegasDay(now))
    .all<{ id: string }>();
  return new Set(results.map((row) => row.id));
}

/** Who answers an application: the owner of the listing, or the team's leads. */
export async function applicationContact(
  db: Db,
  application: Pick<MemberApplication, 'roleSlug' | 'committeeId'>,
): Promise<Contact | null> {
  const owner = application.roleSlug
    ? await db
        .prepare(`SELECT owner_id FROM openings WHERE slug=?`)
        .bind(application.roleSlug)
        .first<{ owner_id: string | null }>()
    : null;
  return (await responsibleFor(db, application.committeeId, owner?.owner_id ?? null))[0] ?? null;
}

async function waitingForStaff(db: Db, personId: string, now: Date): Promise<number | null> {
  const actor = await loadActor(db, personId);
  if (!actor) return null;
  return (await new JourneyService(db).needsYou(actor, now)).items.length;
}

async function stepContact(
  db: Db,
  journey: Journey,
  about: { task: VolunteerTask | null; application: MemberApplication | null },
): Promise<Contact | null> {
  if (about.task)
    return (
      (await responsibleFor(db, about.task.committeeId, about.task.contactId)).find(
        (person) => person.personId !== journey.personId,
      ) ?? null
    );
  if (about.application) return applicationContact(db, about.application);
  if (!journey.stepTeamId) return null;
  return (
    (await responsibleFor(db, journey.stepTeamId)).find(
      (person) => person.personId !== journey.personId,
    ) ?? null
  );
}

async function volunteering(db: Db, personId: string, now: Date): Promise<Volunteering | null> {
  const journey = await journeyFor(db, personId);
  if (!journey) return null;
  const service = new CommitteeApplicationService(db);
  const [applications, committees, instant, tasks, own, interests, openings] = await Promise.all([
    service.forPerson(personId),
    service.openCommittees(),
    instantTeams(db, now),
    new MemberTaskService(db).list(personId),
    leavingSummary(db, personId),
    memberInterests(db, personId),
    publicOpenings(db, now),
  ]);
  const teams = await Promise.all(
    own.teams.map(async (team) => ({
      ...team,
      details: await teamDetails(db, team.committeeId, now),
    })),
  );
  const onTask = journey.step === 'finish_task' || journey.step === 'confirm_task';
  const onApplication = journey.step === 'reply_application' || journey.step === 'answer_question';
  const task = onTask ? (tasks.find((entry) => entry.id === journey.taskId) ?? null) : null;
  const application = onApplication
    ? (applications.find((entry) => entry.id === journey.applicationId) ?? null)
    : null;
  const messages =
    journey.step === 'answer_question' && application ? await service.messages(application.id) : [];
  return {
    journey,
    contact: await stepContact(db, journey, { task, application }),
    question: messages.filter((message) => !message.fromApplicant).at(-1) ?? null,
    task,
    teams,
    tasks,
    applications,
    committees,
    instant,
    openings,
    interests,
    waiting: journey.step === null ? await waitingForStaff(db, personId, now) : null,
  };
}

export async function accountHome(
  db: Db,
  personId: string,
  now = new Date(),
): Promise<AccountHome | null> {
  const view = await accountView(db, personId);
  if (!view) return null;
  return {
    view,
    volunteering:
      view.person.membership_status === 'member' ? await volunteering(db, personId, now) : null,
  };
}
