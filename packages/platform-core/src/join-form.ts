// Reading and checking a join submission. Pure: no network, no storage. The
// same rules serve the join form and the newsletter box.

export const INTERESTS = ['events', 'meetings', 'volunteering', 'news'] as const;
export type Interest = (typeof INTERESTS)[number];
export const MICROMOBILITY = ['bike', 'e-bike', 'scooter', 'skateboard'] as const;
export type Micromobility = (typeof MICROMOBILITY)[number];

export function validReferral(value: string | null): string | null {
  const referral = value?.trim().toLowerCase() ?? '';
  return /^[a-z0-9][a-z0-9_-]{0,79}$/.test(referral) ? referral : null;
}

/** The address of a listing on the website, or null. */
export function validOpening(value: string | null): string | null {
  const slug = value?.trim() ?? '';
  return /^[a-z0-9-]{1,100}$/.test(slug) ? slug : null;
}

export type JoinOrigin = 'join_form' | 'newsletter_box';

export const CONSENT_WORDING: Record<JoinOrigin, string> = {
  join_form: 'join-form-v1',
  newsletter_box: 'newsletter-box-v1',
};

export interface JoinInput {
  origin: JoinOrigin;
  email: string;
  givenName: string;
  familyName: string;
  zip: string;
  phone: string;
  /** Held in memory for one geocoding call, then dropped. Never stored. */
  address: string;
  interests: Interest[];
  /** Teams they would like to help (`committees.id`). */
  teams: string[];
  /** They agreed to calls and texts about volunteering. */
  mayCall: boolean;
  /** The role, project or task they picked before joining (`openings.slug`). */
  opening: string | null;
  discordUsername: string;
  ownsCar: 'yes' | 'no' | null;
  micromobility: Micromobility[];
  /** Source supplied by the referring campaign or partner. */
  referral: string | null;
  consent: boolean;
  /** One-time token from the form, used to make a double submit harmless. */
  formToken: string;
  /** Hidden field bots fill in and people never see. */
  honeypot: string;
}

export type JoinField = 'email' | 'given_name' | 'zip' | 'phone' | 'consent';
export type JoinErrors = Partial<Record<JoinField, 'invalid' | 'required'>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LENGTH = 200;

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim().slice(0, MAX_LENGTH) : '';
}

export function readJoinForm(form: FormData): JoinInput {
  const origin = text(form, 'origin') === 'newsletter_box' ? 'newsletter_box' : 'join_form';
  const interests = form
    .getAll('interests')
    .filter((value): value is Interest => INTERESTS.includes(value as Interest));
  const teams = form
    .getAll('teams')
    .filter((value): value is string => typeof value === 'string' && validOpening(value) !== null)
    .slice(0, 50);
  const selectedTransport = form
    .getAll('transport_options')
    .filter(
      (value): value is string =>
        typeof value === 'string' && ['car', 'none', ...MICROMOBILITY].includes(value),
    );
  const specificTransport = selectedTransport.filter((value) => value !== 'none');
  const legacyCar = text(form, 'owns_car');
  const legacyMicromobility = form
    .getAll('micromobility')
    .filter((value): value is Micromobility => MICROMOBILITY.includes(value as Micromobility));
  return {
    origin,
    email: text(form, 'email').toLowerCase(),
    givenName: text(form, 'given_name'),
    familyName: text(form, 'family_name'),
    zip: text(form, 'zip'),
    phone: text(form, 'phone'),
    address: text(form, 'address'),
    // Someone who picks a team wants to volunteer.
    interests: [
      ...new Set<Interest>([...interests, ...(teams.length > 0 ? ['volunteering' as const] : [])]),
    ],
    teams: [...new Set(teams)],
    mayCall: form.get('may_call') === 'yes',
    opening: validOpening(text(form, 'opening')),
    discordUsername: text(form, 'discord_username'),
    ownsCar: selectedTransport.length
      ? specificTransport.includes('car')
        ? 'yes'
        : 'no'
      : ['yes', 'no'].includes(legacyCar)
        ? (legacyCar as 'yes' | 'no')
        : null,
    micromobility: [
      ...new Set(
        (selectedTransport.length ? specificTransport : legacyMicromobility).filter(
          (value): value is Micromobility => MICROMOBILITY.includes(value as Micromobility),
        ),
      ),
    ],
    referral: validReferral(text(form, 'referral')),
    consent: form.get('consent') === 'yes',
    formToken: text(form, 'form_token'),
    honeypot: text(form, 'website'),
  };
}

/**
 * A US phone number in E.164 form (+17025550123), or null when it can't be
 * read as one. Only US numbers are accepted for now.
 */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replaceAll(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

/** A stored US phone number as people write it: (702) 555-0123. */
export function formatPhone(e164: string): string {
  const match = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : e164;
}

export function validateJoin(input: JoinInput): JoinErrors {
  const errors: JoinErrors = {};
  if (!EMAIL_PATTERN.test(input.email)) errors.email = input.email ? 'invalid' : 'required';
  if (input.origin === 'join_form' && !input.givenName.trim()) errors.given_name = 'required';
  if (input.zip && !/^\d{5}$/.test(input.zip)) errors.zip = 'invalid';
  if ((input.phone || input.mayCall) && normalizePhone(input.phone) === null)
    errors.phone = 'invalid';
  if (!input.consent) errors.consent = 'required';
  return errors;
}

export function hasErrors(errors: JoinErrors): boolean {
  return Object.keys(errors).length > 0;
}
