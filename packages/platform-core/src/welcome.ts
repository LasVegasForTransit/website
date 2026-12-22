export const WELCOME_METHODS = ['email', 'phone', 'text', 'discord', 'in_person'] as const;
export type WelcomeMethod = (typeof WELCOME_METHODS)[number];
export interface WelcomeClaim {
  id: string;
  personId: string;
  actorId: string;
  claimedAt: string;
  expiresAt: string;
}
export interface WelcomeContact {
  /** Names of the teams they are interested in. */
  interests: string[];
  givenName: string | null;
  familyName: string | null;
  email: string | null;
  phone: string | null;
  /** They agreed to calls and texts about volunteering. */
  mayCall: boolean;
}
export interface WelcomeQueueRow {
  personId: string;
  givenName: string | null;
  familyName: string | null;
  joinedAt: string | null;
  source: string | null;
  interests: string[];
  waitingDays: number | null;
  overdue: boolean;
  claimedBy: string | null;
  claimedByName: string | null;
  claimExpiresAt: string | null;
}
