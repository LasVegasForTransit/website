/**
 * Who is a member is decided in one place: the `membership_standing` view
 * (migrations/0069_membership_departures.sql). Newsletter evidence shows that
 * someone joined; only a departure ends membership.
 */
export const CURRENT_MEMBERSHIP_VERSION = 3;
/** For an UPDATE on `people`. */
export const MEMBERSHIP_STATUS_SQL = `(SELECT status FROM membership_standing WHERE person_id=people.id)`;
/** When the current membership began, for the person aliased `p`. Null when it was never recorded. */
export const MEMBER_SINCE = `(SELECT since FROM membership_standing WHERE person_id=p.id)`;
