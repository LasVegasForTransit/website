// The questions a lead asks an applicant, and the answers.
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import type { Actor } from '@lasvegasfortransit/platform-core/staff-types';
import { ApplicationReader, NOTE_LIMIT, type DecisionOutcome } from './application-records';
import { notifyMember, notifyResponsible } from './member-notices';

/** Re-checked at write time from current records, not the request's actor snapshot. */
export const DECIDER = `EXISTS (SELECT 1 FROM people s WHERE s.id=? AND s.deleted_at IS NULL AND s.membership_status='member' AND
  (EXISTS (SELECT 1 FROM staff_administrators WHERE person_id=s.id) OR
   EXISTS (SELECT 1 FROM committee_assignments l WHERE l.person_id=s.id AND l.committee_id=committee_applications.committee_id
     AND l.role='lead' AND l.ended_at IS NULL)))`;

export class ApplicationConversation extends ApplicationReader {
  /** Ask the applicant something. The reply date starts again when they answer. */
  async ask(actor: Actor, id: string, body: string, now = new Date()): Promise<DecisionOutcome> {
    const application = await this.entry(actor, id, now);
    if (!application) return { kind: 'not_found' };
    if (application.state !== 'submitted') return { kind: 'conflict' };
    const text = body.trim();
    if (!text || text.length > NOTE_LIMIT) return { kind: 'invalid' };
    const messageId = ulid();
    const stamp = now.toISOString();
    const results = (await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO application_messages(id,application_id,author_id,from_applicant,body,sent_at)
           SELECT ?,id,?,0,?,? FROM committee_applications WHERE id=? AND state='submitted' AND ${DECIDER}`,
        )
        .bind(messageId, actor.personId, text, stamp, id, actor.personId),
      notifyMember(this.db, application.personId, {
        kind: 'question_asked',
        applicationId: id,
        committeeId: application.committeeId,
        aboutPersonId: actor.personId,
        key: `question_asked:${messageId}`,
        stamp,
        when: {
          sql: 'EXISTS(SELECT 1 FROM application_messages WHERE id=?)',
          values: [messageId],
        },
      }),
    ])) as { meta: { changes: number } }[];
    return (results[0]?.meta.changes ?? 0) > 0 ? { kind: 'ok' } : { kind: 'forbidden' };
  }

  /** The applicant writes back. Allowed only after a question, so it stays a conversation. */
  async answer(personId: string, id: string, body: string, now = new Date()): Promise<boolean> {
    const text = body.trim();
    const application = await this.own(personId, id);
    if (!application?.waitingOnApplicant || !text || text.length > NOTE_LIMIT) return false;
    const asker = await this.db
      .prepare(
        `SELECT author_id FROM application_messages WHERE application_id=? AND from_applicant=0 ORDER BY sent_at DESC,id DESC LIMIT 1`,
      )
      .bind(id)
      .first<{ author_id: string | null }>();
    const messageId = ulid();
    const stamp = now.toISOString();
    const results = (await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO application_messages(id,application_id,author_id,from_applicant,body,sent_at)
           SELECT ?,id,person_id,1,?,? FROM committee_applications WHERE id=? AND person_id=? AND state='submitted'
             AND (SELECT from_applicant FROM application_messages WHERE application_id=committee_applications.id ORDER BY sent_at DESC,id DESC LIMIT 1)=0`,
        )
        .bind(messageId, text, stamp, id, personId),
      notifyResponsible(this.db, {
        kind: 'question_answered',
        applicationId: id,
        committeeId: application.committeeId,
        aboutPersonId: personId,
        namedPersonId: asker?.author_id ?? null,
        key: `question_answered:${messageId}`,
        stamp,
        when: {
          sql: 'EXISTS(SELECT 1 FROM application_messages WHERE id=?)',
          values: [messageId],
        },
      }),
    ])) as { meta: { changes: number } }[];
    return (results[0]?.meta.changes ?? 0) > 0;
  }
}
