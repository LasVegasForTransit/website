// Discord alerts for new applications: which channel, who is pinged, and the queue. The jobs
// worker holds the bot token, so it does the sending (apps/jobs/src/application-alerts.ts).
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import { REPLY_DAYS } from '@lasvegasfortransit/platform-core/journey';
import type { Actor } from '@lasvegasfortransit/platform-core/staff-types';
import type { Db, SqlValue, Statement } from './db';
import { STAFF_ADMIN_SCOPE } from './staff-scope';

export interface AlertSettings {
  guildId: string;
  channelId: string;
  channelName: string;
  pingPersonId: string | null;
  pingRoleId: string | null;
  /** The person's or role's name. */
  pingName: string | null;
  /** The Discord account to ping. Null when that person can no longer be pinged. */
  pingDiscordId: string | null;
}
export interface AlertPerson {
  id: string;
  name: string;
  /** Null until they connect Discord in their member account. */
  discordId: string | null;
}

const DISCORD_ACCOUNT = `(SELECT i.external_id FROM identities i WHERE i.person_id=p.id AND i.platform='discord'
  AND i.link_method IN ('self_linked','staff_confirmed')
  AND NOT EXISTS(SELECT 1 FROM discord_disconnects d WHERE d.identity_record_id=i.id) LIMIT 1)`;
const NAME = `coalesce(nullif(trim(coalesce(p.given_name,'')||' '||coalesce(p.family_name,'')),''),p.email,'')`;

/** Administrators can open every application, so they are who an alert can ping by name. */
export async function alertPeople(db: Db): Promise<AlertPerson[]> {
  const { results } = await db
    .prepare(
      `SELECT p.id,${NAME} AS name,${DISCORD_ACCOUNT} AS discordId FROM staff_administrators s
       JOIN people p ON p.id=s.person_id AND p.deleted_at IS NULL AND p.membership_status='member' ORDER BY name,p.id LIMIT 50`,
    )
    .all<AlertPerson>();
  return results;
}

/** Null while alerts are off. */
export async function alertSettings(db: Db): Promise<AlertSettings | null> {
  return await db
    .prepare(
      `SELECT a.guild_id AS guildId,a.channel_id AS channelId,a.channel_name AS channelName,a.ping_person_id AS pingPersonId,
         a.ping_role_id AS pingRoleId,coalesce(a.ping_role_name,${NAME}) AS pingName,
         CASE WHEN p.membership_status='member' AND EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=p.id) THEN ${DISCORD_ACCOUNT} END AS pingDiscordId
       FROM application_alert_settings a LEFT JOIN people p ON p.id=a.ping_person_id AND p.deleted_at IS NULL WHERE a.id=1`,
    )
    .first<AlertSettings>();
}

export interface NewAlertSettings {
  guildId: string;
  channelId: string;
  channelName: string;
  pingPersonId: string | null;
  pingRole: { id: string; name: string } | null;
}
/** Administrators only. Null turns alerts off and drops any that have not gone out. */
export async function saveAlertSettings(
  db: Db,
  actor: Actor,
  settings: NewAlertSettings | null,
  now = new Date(),
): Promise<boolean> {
  const stamp = now.toISOString();
  const save = settings
    ? [
        db
          .prepare(
            `INSERT INTO application_alert_settings(id,guild_id,channel_id,channel_name,ping_person_id,ping_role_id,ping_role_name,saved_by,saved_at)
             SELECT 1,?,?,?,?,?,?,?,? WHERE ${STAFF_ADMIN_SCOPE}
             ON CONFLICT(id) DO UPDATE SET guild_id=excluded.guild_id,channel_id=excluded.channel_id,channel_name=excluded.channel_name,
               ping_person_id=excluded.ping_person_id,ping_role_id=excluded.ping_role_id,ping_role_name=excluded.ping_role_name,
               saved_by=excluded.saved_by,saved_at=excluded.saved_at`,
          )
          .bind(
            settings.guildId,
            settings.channelId,
            settings.channelName,
            settings.pingPersonId,
            settings.pingRole?.id ?? null,
            settings.pingRole?.name ?? null,
            actor.personId,
            stamp,
            actor.personId,
          ),
      ]
    : [
        db
          .prepare(`DELETE FROM application_alert_settings WHERE ${STAFF_ADMIN_SCOPE}`)
          .bind(actor.personId),
        db
          .prepare(
            `UPDATE application_alerts SET state='skipped',updated_at=? WHERE state IN ('queued','failed') AND ${STAFF_ADMIN_SCOPE}`,
          )
          .bind(stamp, actor.personId),
      ];
  const saved = settings && {
    channelId: settings.channelId,
    pingPersonId: settings.pingPersonId,
    pingRoleId: settings.pingRole?.id ?? null,
  };
  const audit = db
    .prepare(
      `INSERT INTO staff_audits(id,actor_id,action,target_id,details,occurred_at) SELECT ?,?,'application_alerts.save','application-alerts',?,? WHERE ${STAFF_ADMIN_SCOPE}`,
    )
    .bind(
      ulid(),
      actor.personId,
      JSON.stringify(saved ?? { channelId: null, pingPersonId: null, pingRoleId: null }),
      stamp,
      actor.personId,
    );
  const results = (await db.batch([audit, ...save])) as { meta: { changes: number } }[];
  return (results[0]?.meta.changes ?? 0) > 0;
}

/** Add this to the batch that saves an application. It does nothing while alerts are off. */
export function queueApplicationAlert(
  db: Db,
  applicationId: string,
  stamp: string,
  when: { sql: string; values: SqlValue[] },
): Statement {
  return db
    .prepare(
      `INSERT INTO application_alerts(application_id,next_attempt_at,created_at,updated_at)
       SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM application_alert_settings) AND ${when.sql} ON CONFLICT(application_id) DO NOTHING`,
    )
    .bind(applicationId, stamp, stamp, stamp, ...when.values);
}

export const ALERT_ATTEMPTS = 5;
const LEASE_MINUTES = 5;
export interface DueAlert {
  applicationId: string;
  /** What they applied for: a listing, or the team itself. */
  title: string;
  /** The team, when they applied for one of its listings. */
  team: string | null;
  replyBy: string;
  /** False once someone has answered, or the applicant withdrew. */
  waiting: boolean;
}
/** Take the alerts that are due. Two runs never take the same one. */
export async function takeApplicationAlerts(db: Db, now: Date, limit = 5): Promise<DueAlert[]> {
  const stamp = now.toISOString();
  const { results: taken } = await db
    .prepare(
      `UPDATE application_alerts SET state='sending',attempts=attempts+1,updated_at=?,next_attempt_at=?
       WHERE application_id IN (SELECT application_id FROM application_alerts WHERE state IN ('queued','sending') AND next_attempt_at<=? ORDER BY next_attempt_at,application_id LIMIT ?)
       RETURNING application_id`,
    )
    .bind(stamp, new Date(now.getTime() + LEASE_MINUTES * 60_000).toISOString(), stamp, limit)
    .all<{ application_id: string }>();
  if (taken.length === 0) return [];
  const { results } = await db
    .prepare(
      `SELECT a.id AS applicationId,coalesce(a.role_title,c.name,'') AS title,CASE WHEN a.role_title IS NOT NULL THEN c.name END AS team,
         a.submitted_at,a.state='submitted' AS waiting FROM committee_applications a LEFT JOIN committees c ON c.id=a.committee_id
       WHERE a.id IN (SELECT value FROM json_each(?)) ORDER BY a.submitted_at,a.id`,
    )
    .bind(JSON.stringify(taken.map((row) => row.application_id)))
    .all<Omit<DueAlert, 'replyBy' | 'waiting'> & { submitted_at: string; waiting: number }>();
  return results.map(({ submitted_at, waiting, ...row }) => ({
    ...row,
    replyBy: new Date(Date.parse(submitted_at) + REPLY_DAYS * 86_400_000).toISOString(),
    waiting: Boolean(waiting),
  }));
}

/** Any outcome but `sent` and `skipped` is why it failed, and it is tried again. */
export async function finishApplicationAlert(
  db: Db,
  applicationId: string,
  outcome: string,
  now: Date,
): Promise<void> {
  const stamp = now.toISOString();
  if (outcome === 'sent' || outcome === 'skipped') {
    await db
      .prepare(
        `UPDATE application_alerts SET state=?,sent_at=?,last_error=NULL,updated_at=? WHERE application_id=? AND state='sending'`,
      )
      .bind(outcome, outcome === 'sent' ? stamp : null, stamp, applicationId)
      .run();
    return;
  }
  // Wait 5, 10, 20 then 40 minutes between tries, then stop and show it in the staff portal.
  await db
    .prepare(
      `UPDATE application_alerts SET state=CASE WHEN attempts>=? THEN 'failed' ELSE 'queued' END,last_error=?,updated_at=?,
       next_attempt_at=strftime('%Y-%m-%dT%H:%M:%fZ',julianday(?)+5.0*(1<<(attempts-1))/1440) WHERE application_id=? AND state='sending'`,
    )
    .bind(ALERT_ATTEMPTS, outcome, stamp, stamp, applicationId)
    .run();
}

const TROUBLE = `(state='failed' OR (state IN ('queued','sending') AND last_error IS NOT NULL))`;
/** How many alerts did not go out, for administrators. */
export async function failedAlerts(db: Db, actor: Actor): Promise<number> {
  const row = await db
    .prepare(
      `SELECT count(*) AS n FROM application_alerts WHERE ${TROUBLE} AND ${STAFF_ADMIN_SCOPE}`,
    )
    .bind(actor.personId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}
/** Put them back in the queue. */
export async function retryAlerts(db: Db, actor: Actor, now = new Date()): Promise<void> {
  const stamp = now.toISOString();
  await db
    .prepare(
      `UPDATE application_alerts SET state='queued',attempts=0,last_error=NULL,next_attempt_at=?,updated_at=? WHERE ${TROUBLE} AND state<>'sending' AND ${STAFF_ADMIN_SCOPE}`,
    )
    .bind(stamp, stamp, actor.personId)
    .run();
}
