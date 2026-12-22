// Membership status is computed, never typed in. The rules are versioned so
// the Membership Model Design project can change who counts as a member by
// adding a version rather than rewriting people's records.

export type MembershipStatus = 'member' | 'former_member' | 'not_member';
export type ConsentScope = 'newsletter' | 'event_reminders' | 'volunteer_contact';

export interface MembershipRule {
  version: number;
  description: string;
  member_if: {
    active_consent: ConsentScope;
    current_roll?: boolean;
    /** Membership stays after the newsletter is turned off. */
    kept_after_unsubscribing?: boolean;
  };
  former_member_if: {
    withdrawn_consent: ConsentScope;
    withdrawn_roll?: boolean;
    /** Leaving LVBT ends membership. */
    departure?: boolean;
  };
}

export interface ConsentState {
  scope: ConsentScope;
  withdrawnAt: string | null;
}

export const MEMBERSHIP_RULES_V1: MembershipRule = {
  version: 1,
  description: 'A member is anyone with an active newsletter consent.',
  member_if: { active_consent: 'newsletter' },
  former_member_if: { withdrawn_consent: 'newsletter' },
};

export const MEMBERSHIP_RULES_V2: MembershipRule = {
  version: 2,
  description:
    'A member has active newsletter consent or recognized current membership; unknown history stays unknown.',
  member_if: { active_consent: 'newsletter', current_roll: true },
  former_member_if: { withdrawn_consent: 'newsletter', withdrawn_roll: true },
};

/**
 * The current rule. The `membership_standing` view (platform-storage/migrations/
 * 0069_membership_departures.sql) applies it, including the withdrawals made under version 2.
 */
export const MEMBERSHIP_RULES_V3: MembershipRule = {
  version: 3,
  description:
    'A member joined LVBT and has not left. Turning off the newsletter does not end membership.',
  member_if: { active_consent: 'newsletter', current_roll: true, kept_after_unsubscribing: true },
  former_member_if: { withdrawn_consent: 'newsletter', withdrawn_roll: true, departure: true },
};

export interface CurrentMembershipRoll {
  entitled: boolean;
  revokedAt: string | null;
}

/** Version 3: joining counts until the person leaves, and joining again after that counts too. */
function keptStatus(
  joined: readonly { givenAt?: string }[],
  roll: CurrentMembershipRoll | undefined,
  leftAt: string | null,
): MembershipStatus {
  if (leftAt === null)
    return joined.length > 0 || roll?.entitled || roll?.revokedAt ? 'member' : 'not_member';
  return joined.some((consent) => (consent.givenAt ?? '') > leftAt) ? 'member' : 'former_member';
}

/** `leftAt` is when the person last left LVBT, or null. Only version 3 reads it. */
export function membershipStatus(
  consents: readonly (ConsentState & { givenAt?: string })[],
  rule: MembershipRule = MEMBERSHIP_RULES_V3,
  roll?: CurrentMembershipRoll,
  leftAt: string | null = null,
): MembershipStatus {
  const joined = consents.filter((consent) => consent.scope === rule.member_if.active_consent);
  if (joined.some((consent) => consent.withdrawnAt === null)) return 'member';
  if (rule.member_if.kept_after_unsubscribing) return keptStatus(joined, roll, leftAt);
  if (joined.length > 0 || (rule.former_member_if.withdrawn_roll && roll?.revokedAt))
    return 'former_member';
  return rule.member_if.current_roll && roll?.entitled ? 'member' : 'not_member';
}
