# Platform database schema

Contributors use this reference to check what the platform database stores and which rules protect
it. Read the relevant table or migration section before changing storage code. Cloudflare D1 is the
hosted database that accepts Structured Query Language (SQL) commands; see the
[glossary](../../../docs/reference/glossary.md#d1).

The numbered `.sql` files beside this page create and update the schema. This page describes the
checked-in schema, not the migrations installed on a live database. Maintainers must inspect the
selected database and release before deployment. Historical local-test results below do not prove
hosted performance or production readiness.

No table stores a street address. The platform keeps a ZIP code and census block instead.

## Apply the migrations

For local work, complete [project setup](../../../docs/tutorials/start-here.md), then run this
command from the repository root:

```sh
pnpm -C apps/site exec wrangler d1 migrations apply lvbt-platform --local
```

Wrangler, Cloudflare's command-line tool, records completed migrations in `d1_migrations`. Repeating
the command applies only migrations that have not run.

Maintainers apply remote migrations only through the selected release's
[staff release procedure](../../../docs/reference/staff-portal-operations.md#release-order-and-rollback).
That procedure covers backups, preview checks, application order and recovery. Do not apply a newer
checkout's migrations to an older deployed app.

## Terms used below

A **transaction** saves a group of changes together. If one change fails, the database undoes the
group. A **guard** is a check that rejects a write when its required conditions no longer hold. A
**trigger** runs a database rule when a row changes.

An **identity** links a person to an outside account. A **provider** is an outside service such as
Discord or Beehiiv. The **outbox** stores accepted work waiting for a provider. A **generation** is
a revision number for the current membership or assignment. A **lease** gives one worker temporary
control of a task. A **receipt** records a completed operation; a provider confirmation requires a
separate read from that provider. **Reconciliation** checks that provider access matches the saved
membership and assignments, then repairs differences.

An **archive** keeps a merged profile available for undo. **Erasure** removes personal information
irreversibly. **Physical removal** later deletes the erased profile row. These are different steps.

## people

One row per human LVBT knows about, whether or not they are a member.

| Column                      | Meaning                                                                                                                                         |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                        | The person's sortable identifier, a Universally Unique Lexicographically Sortable Identifier (ULID).                                            |
| `given_name`, `family_name` | Their first and last name, if they gave them.                                                                                                   |
| `email`                     | Their email address, trimmed and lowercased; unique among people who are not deleted.                                                           |
| `email_verified_at`         | When they proved they own the email address, if they have.                                                                                      |
| `phone`                     | Their phone number in international form, such as `+17025550123`.                                                                               |
| `zip`                       | Their 5-digit ZIP code.                                                                                                                         |
| `census_block`              | The 15-digit code of the 2020 census block they live in, worked out once from an address that was then thrown away.                             |
| `census_block_vintage`      | The census year of that block, `2020`.                                                                                                          |
| `place_name`                | The Census place their block is in, such as `Paradise CDP` or `Henderson city`.                                                                 |
| `region_id`                 | Their LVBT region, from the `regions` table.                                                                                                    |
| `region_source`             | How the region was set: `address`, `member_choice`, `zip` or `staff`.                                                                           |
| `region_set_at`             | When the region was last set.                                                                                                                   |
| `preferred_language`        | The language they read LVBT's screens in; `en` for now.                                                                                         |
| `membership_status`         | `member`, `former_member` or `not_member`, computed from their consent under the membership rules and never typed in.                           |
| `membership_rules_version`  | Which version of the membership rules computed that status.                                                                                     |
| `created_at`, `updated_at`  | When the row was created and last changed.                                                                                                      |
| `deleted_at`                | When the entry was archived by a merge or explicitly deleted. Erased ordinary deletions become eligible for physical removal after thirty days. |
| `erased_at`                 | When explicit deletion erased personal fields and saved copies; merge archival alone leaves this empty.                                         |

## consent_records

Evidence that a person agreed to something. Historical roster imports also retain the linked
provider identity and private import run, alongside the original consent and withdrawal timestamps.

| Column                             | Meaning                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `id`, `person_id`                  | The record and the person it belongs to.                                                                          |
| `scope`                            | What they agreed to: `newsletter`, `event_reminders` or `volunteer_contact`.                                      |
| `given_at`                         | When they agreed.                                                                                                 |
| `source`                           | Where they agreed, such as `join_form`, `newsletter_box`, `google_form` or `external_form` (any other form tool). |
| `method`                           | How: `checkbox`, `double_opt_in`, `paper_signature` or `unknown`.                                                 |
| `wording_version`                  | The exact wording they saw, such as `join-form-v1`.                                                               |
| `withdrawn_at`, `withdrawn_source` | When and where they took it back, if they did.                                                                    |

Historical roster imports keep the provider's original consent and withdrawal timestamps. The
`consent_import_origin_given` index makes a repeated import of the same provider event a no-op.
Imported evidence is linked only after identity matching succeeds and any possible-duplicate review
is resolved. A newer local withdrawal prevents an older active roster snapshot from restoring
membership; a newer active consent is not undone by an older imported withdrawal.

## field_sources

Where each field on a person came from: one row per person and field, naming the source that last
set it and when.

## identities

A link between a person and their account on another platform.

| Column           | Meaning                                                                                             |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| `platform`       | `beehiiv`, `notion_intake`, `google_workspace`, `discord`, `givebutter` or `luma`.                  |
| `external_id`    | The account's identifier on that platform; unique per platform.                                     |
| `external_email` | The email address that platform holds, if any.                                                      |
| `link_method`    | How the link was made: `verified_email`, `staff_confirmed`, `self_linked` or `created_by_platform`. |

## engagement_events

One timestamped thing a person did, such as joining. Events are only ever added: a database rule
refuses any change to an existing event. `details` holds extra facts as JSON, for example the
interests ticked on the join form.

## review_queue

A possible match between two people that a staff member confirms (`merged`) or rejects
(`kept_separate`). `reason` says why the pair was queued, and `details` holds anything the incoming
record said that couldn't be stored on the new person, such as an email another person already has.
Each pair is queued once per reason. Keeping a pair separate resolves all of its pending reasons and
prevents any reason from queuing that pair again, in either direction. See the
[matching rules](../src/person-service.md#matching).

## onboarding_actions

Featured actions for the member welcome email and welcome page. `id` identifies the action.
`referral_source` optionally names its campaign or partner; someone arriving from that source sees a
different action instead of being sent back. `interest` optionally targets one of the join form
interests, so an event or public meeting can reach the people who selected it. `title`,
`description`, `label`, and `href` are the visible action. `starts_at` and `ends_at` are Coordinated
Universal Time (UTC) timestamps in ISO 8601 format; `priority` selects among overlapping actions;
`active` allows staff to turn one off without deleting it. Add or edit rows in D1 to change the
featured action without changing application code. Migrations 0007 and 0008 seed Week Without
Driving as the first time-limited action and assign its referral source.

## merges

The record of two people combined into one, with the moved rows as JSON so the merge can be undone.

## membership_rules

The versioned definition of who counts as a member. Version 1: anyone with an active newsletter
consent is a member; someone who withdrew it is a former member.

## regions and zip_regions

`regions` lists LVBT's ten regions. `zip_regions` holds, for each ZIP code, the share of its 2020
population in each region; a ZIP code sets a person's region only when one region holds at least 90
percent. It is empty until the ZIP crosswalk is built, so for now members whose region can't be told
from an address choose it themselves.

## rate_limits and form_submissions

`rate_limits` counts attempts per hashed caller per hour, so the join form can refuse an eleventh
join from one connection. The caller is stored only as a keyed hash, never as an IP address.
`form_submissions` remembers each join form's one-time token, so submitting the same form twice
joins the person once.

## intake_submissions

One row per submission to the intake interface, keyed by the idempotency key the form tool sent,
with the answer LVBT gave. A repeat within 30 days gets the same answer and changes nothing. See
[connect a form tool](../../../docs/guides/connect-a-form-tool.md).

## Workspace sign-in and linking

Migration 0009 adds `workspace_oauth_states`, with ten-minute state hashes, Proof Key for Code
Exchange (PKCE) verifiers, one-use values called nonces, fixed callback addresses and the initiating
deployment origin. The database accepts each state once, even if two requests arrive together.
`workspace_callback_tickets` carries verified claims for at most one minute; the initiating browser
must prove its original state cookie before a ticket can create a session or start linking. Google
access and refresh tokens are not retained.

`workspace_pending_links` holds a verified Google identity for a fifteen-minute linking step, keyed
by a secret-derived token hash. `workspace_link_operations` records identity ownership for retries.
The `workspace_link` purpose in `sign_in_codes` requires `workspace_link_id`; other code purposes
cannot supply one. Codes are consumed atomically and concurrent wrong attempts increment the same
counter.

Staff sessions can reference `workspace_identity_id`. Protected staff entry requires that identity
still belongs to the session person. Staff sessions do not verify a different personal email.
Deleting an identity clears the reference and invalidates protected staff entry.

Workspace accounts are issued only to existing LVBT members. Linking never creates people or
consent. Only an active member can receive a linking code, link a Workspace identity or begin a
staff session. Every protected session read checks current membership; withdrawal invalidates staff
access even while the session cookie remains unexpired.

## Staff roles and operations

Migration 0010 seeds `committees`. Settings hold each committee's Workspace group, Discord role and
mapping to join-form interests. `committee_assignments` retains past assignments; a partial unique
index allows one current assignment per person and committee. Roles are member or lead. Ending an
assignment records who ended it and why.

`staff_administrators` contains explicitly designated administrators. The initial designation
requires the president's existing active member record and linked Google subject. Database guards
prevent removing the last administrator. `staff_operations` records actor, operation identity,
payload, result and application time so retries do not apply a mutation twice. `staff_audits`
attributes staff changes without retaining contact details in denial receipts.

Per-person download receipts use `staff_audits.action='person.export'`: `actor_id` is the
authenticated requester, `target_id` is the exported person, and `details.requested_by` is `member`
or the administrator's person ID. Administrator receipts carry permission `export.full`;
self-downloads have no staff permission. The receipt is inserted only when the same statement
confirms current session, ownership or administrator authority. No profile contents or credentials
are stored.

`reconcile_generations` and `integration_outbox` separate accepted assignments from provider work. A
newer assignment generation supersedes an older queued operation; a failed provider call leaves the
assignment in place for retry.

## Staff forms, views and welcome claims

Migration 0011 adds `staff_form_tokens`, which stores hashed, actor-and-action-bound tokens for 30
minutes. Consumption is atomic and requires current staff eligibility. `person_views` stores only
viewer and target IDs and the view time.

`welcome_claims` contains at most one current claimant per member. A claim expires after seven days;
an expired claim can be replaced atomically. Queue eligibility uses the beginning of the current
active newsletter-consent period, rather than the date a person record was first created. The
ordinary queue covers the last 60 days and orders the longest waits first. Queue rows contain no
email or phone. An owned claim remains actionable until expiry when its member ages past the queue
window.

Contact reads and mutations check current active membership and the viewer's current administrator
designation or committee-lead interest mapping. Claims confer no permission to view the full member
profile. Completion removes the claim and appends one `welcomed` engagement event with method, note
and actor in the same batch as its operation receipt and audit. A failed write rolls back the whole
batch. Retry identities are scoped to the actor, person, action and exact payload.

## Staff corrections and duplicate decisions

Migration 0012 adds `person_corrections`: each row records the affected person, administrator,
required reason, exact old/new field values and previous sources, operation ID and correction time.
Corrections are append-only and share a transaction with the person-field update, `staff` field
sources, attributed engagement event, audit receipt and pending `person_reconcile` outbox entry. The
`person` reconciliation target has a generation so a newer correction invalidates older work.
Provider success is not implied by this pending operation.

Correction permission and original values are checked again inside the write transaction. A stale
form or conflicting email produces no partial change. Changing email clears its verification and
invalidates existing sessions and codes; it does not change a linked Workspace identity or create
consent. Changing ZIP clears derived geographic facts while preserving a region explicitly chosen by
staff or the member. Membership and consent cannot be edited through the correction field API.

Only an administrator can decide to keep two records separate. One transaction resolves all pending
review reasons for the pair, records who decided and when, saves any note, and adds one
`duplicate_reviewed` event per person. The pair is the same regardless of which record appears
first. Repeated identical operation IDs return the same decision; changed payloads conflict.
Comparison reads audit both person views and never grant a lead access to the duplicate queue.

A combination archives one person and keeps the other as the live member profile. `merges` records
who approved the combination, why, its operation ID, the moved row IDs and their original values.
Consents, withdrawal evidence, identities, engagement events, committee assignments, corrections and
signup receipts move by their original keys. Existing contact details on the chosen entry remain;
blank fields can receive the other entry's details and source. Original field sources and
administrator designations remain on the archived entry for undo; a needed designation is copied to
the survivor. Historical audit actors and targets remain unchanged. An intake submission stores no
person ID and needs no ownership change.

Before saving the result, the transaction compares complete, ordered copies of the records and
checks that the administrator still has permission. Conflicting contact emails, external platforms,
current assignments or unique event references cause no partial change. Engagement and correction
content stays immutable; only a recorded ownership movement during a pending merge or undo receipt
is permitted by their triggers. Saved review snapshots remain JSON arrays after erasure. Migration
`0054_merge_review_arrays.sql` normalizes legacy quoted arrays without changing the remaining
archive fields or undo metadata. Merge bookkeeping rejects ordinary edits; explicit deletion can
irreversibly erase personal copies as described below. Sessions, codes, affected form tokens and
welcome claims are invalidated, and pending provider work for both people is superseded and replaced
with current person-reconciliation jobs. The archived person's cleanup job is valid only while its
recorded combination remains active; undo advances both generations.

`consent_withdrawals` records each actual withdrawal request even when there is already no active
consent. Its original request owner is immutable, so two entries with the same withdrawal retain
both pieces of evidence after being combined. A newer withdrawal suppresses older active consent
without manufacturing a new consent. A later rejoin remains active. Undo restores only the saved
movements and copied blank fields, preserves later activity and account additions, and respects
withdrawals recorded after the combination. A replaced or reassigned account, changed copied field,
deleted person or other incompatible restoration returns a conflict. Removed identities are never
recreated.

Active combination archives are reversible records, not ordinary deletion candidates. Explicit
deletion erases the current profile and associated archived fields and snapshots. Undo refuses
erased, deleted or modified archives. Retention physically removes ordinary deleted profiles after
thirty days and erases legacy-deletion copies before purging them. Provider cleanup IDs stay
available until managed access has been removed.

## Committee settings and managed account mappings

Migration `0013_committee_settings.sql` adds a description, time commitment, acceptance of new
assignments and a monotonically increasing settings version to each of the nine committees.
Disabling new assignments preserves current assignments, lead authority and history; it does not
request account removal. The assignment receipt checks acceptance inside its transaction. Ending an
assignment remains available when a committee is paused.

Only a current member with a staff-administrator designation can save settings. Saves require the
expected settings version, use an exact-payload operation receipt and append an attributed audit
with before and after values. Welcome interest mappings use the existing join-interest IDs.

`committee_account_mappings` retains every configured Google group email and Discord role ID,
including superseded and cleared mappings. A mapping remains assigned to its original committee, and
cannot be reassigned to another committee or erased through settings. This registry allows
reconciliation to remove earlier managed access after multiple settings changes. It stores no person
records or credentials. Changing connections advances reconciliation generations and queues current
work for non-deleted people with current or past assignments; old grants become superseded.
Metadata-only changes do not request provider work. Provider observations and actual account changes
remain the responsibility of the reconciliation runner.

### Optional Discord lead roles (0042)

`committees.discord_lead_role_id` stores an optional role in addition to the committee member role.
Only current leads with active membership receive it. `committee_account_mappings.role_kind`
distinguishes member and lead roles; existing mappings default to member. Retired mappings remain
reserved for their original committee and kind so reconciliation can remove obsolete access safely.
Both kinds share the committee's authoritative generation, while Discord observations and confirmed
change history use separate targets for lead access. A lead change cannot overwrite evidence for the
committee's member role. Administrator settings saves reject duplicate member/lead selections and
mappings reserved for another committee or kind. Provider hierarchy validation runs in the jobs
Worker immediately before changed role mappings are saved.

### Access confirmations (0014)

`access_observations` stores bounded provider reads, separate from saved membership and committee
assignments or completed outbox writes. Each row binds a person, target, provider, stable external
account (and Workspace email), mapped resource, server/domain context, generation, expected access,
read time and expiry. States are granted, absent or unknown; errors use a small failure enum, never
raw provider responses. The writer rejects a confirmation if the account, committee mapping,
assignment generation or membership has changed. It also rejects ambiguous account links, reads
dated in the future and confirmations lasting more than five minutes. The read view also requires
current runtime provider configuration. An expired or superseded observation cannot prove access.
Rows cannot be updated; a new read appends an observation. Retention must erase these account
references with the person's personal data and remove obsolete observations independently of the
three-year attributed access audit.

Access recovery requeues only the current failed reconciliation and audits the retry atomically.
Administrator removals use the committee assignment transaction, ending the authoritative assignment
and queuing the new removal generation. Retrying removal never reinstates an assignment.

### Discord synchronization (0015)

`provider_account_leases` allows only one worker at a time to make provider requests for a stable
account and server across Worker instances. A lease lasts thirty seconds and must be renewed before
each mutation; expired workers cannot save observations, retries, profile data or receipts, or
release a newer worker's lease. Discord requests have a separate bounded timeout, including
response-body reads. A timeout cannot prove whether a remote write applied; retries and periodic
reconciliation must read actual state.

`discord_profiles` holds Discord username, display name, avatar and server nickname, presence and
screening state. It references the existing identity row and is erased when that identity is erased.
These external fields never replace LVBT name, email, phone or consent. Current role confirmations
remain in `access_observations`; an API write acknowledgment alone does not establish a role.
Equal-time observations use database insertion order so a later failed read cannot lose to a random
identifier from an earlier granted read.

`provider_operation_receipts` records each provider's independent result, the fingerprint of the
current access plan and lease token. A Discord success does not finish a shared outbox job while
other provider work is unproven. The Discord plan includes current membership, stable identity
ownership, all assignment generations and all current and retired managed role mappings. Preview and
production server IDs are separately pinned. Requests remove retired roles individually and preserve
unrelated roles; grants wait until server screening is complete. Saving a result rechecks current
identity, membership, generation, job and lease inside the database transaction.

The adapter, storage pipeline and scheduled Worker have local fixture coverage. Complete provider
orchestration, maintainer release setup and live server acceptance remain required before this can
be claimed operational.

### Discord account linking (0016)

`discord_link_states` binds a ten-minute, one-use authorization to a hashed browser state, the
member's live session and the exact public or preview origin. Claiming the state precedes the OAuth
account-authorization exchange. Completing it rechecks session, current membership, expiry and
exclusive stable-account ownership inside the transaction. Sign-out deletes the bound flow;
withdrawal prevents completion. An authorization cannot replace a different connected account or
resolve ambiguous identities.

`discord_identity_profiles` keeps the verified username, display name and avatar separate from LVBT
contact information and consent. Member downloads include only their own account and server
profiles. Account deletion erases both profile snapshots immediately while retaining stable IDs
needed to remove managed access. No OAuth access token, refresh token or authorization code is
saved.

Linking saves the verified identity and profile, attributed audit, new reconciliation generations
and replacement person/committee jobs atomically. An audit failure rolls back the entire write.
Prior outstanding generations are superseded. Linking establishes account ownership; only an actual
server read can establish presence or roles.

### Shared provider pauses (0017, 0028)

`provider_backoffs` binds a persisted rate-limit deadline to a provider context: Discord application
or Google Workspace customer. Restarting the Worker or processing another account cannot bypass that
pause. A later shorter retry cannot shorten an existing deadline. Dispatchers check it before
selecting work and between accounts; HTTP transports check before each request. It stores neither
credentials nor provider response bodies. Discord non-global rate limits conservatively pause the
application as well; Workspace quota responses pause that customer.

### Membership changes and queued work (0018)

Consent changes recompute the version-one membership cache within the same transaction. A changed
membership advances the person and known committee generations, supersedes obsolete work and queues
current reconciliation for people with provider accounts or existing generations. Failed enqueueing
rolls back consent, withdrawal evidence, membership and queued work together. Rejoining supersedes
an unfinished removal; unchanged membership creates no redundant generation.

The scheduled Discord dispatcher selects only current, due work with unambiguous verified account
links. It avoids fresh completed Discord receipts without marking other provider work complete.
Never-confirmed accounts are processed ahead of expired confirmations. Deletion and archived merge
cleanup use the additional ownership guards described below. Complete shared-provider orchestration
remains unfinished.

### Periodic provider scans (0019)

`provider_scan_checkpoints` stores a Discord server's scan start, next due time, person-ID cursor,
completion time and bounded lease. Pages select live people with exactly one verified Discord
identity, including former members. A completed scan starts again at the next UTC hour; unfinished
scans resume their existing cursor. Each queued job uses the current person generation. Existing
current person or committee work is reused, including deferred retries.

The database saves the generation, queued work and next page position together. It checks the
current scan lease, page position, server and eligible identities again before saving. Failed writes
cannot skip a page; expired workers cannot overwrite resumed scans or release a successor lease. The
checkpoint stores no contact or provider profile fields. Finishing a scan means that eligible
accounts reached the queue. It does not mean that the provider has confirmed or repaired their
access.

Migration 0030 adds a separate `guild-roster:<guild-id>` checkpoint alongside the existing linked
person scan. The guild scan reads Discord's member list one 1,000-account page per scheduled run,
records its page/account/review/error counts, and resumes from the last completed page after a
restart or rate limit. `discord_role_reviews` contains only the server ID, Discord account ID,
LVBT-managed role IDs, and first/last seen times. The scan never changes roles on unlinked accounts.
A completed roster scan removes review rows that no longer match; interrupted scans leave the prior
review list intact. Staff see only role mappings within their current committee scope, while
administrators see the full list.

Migration 0046 adds nullable, bounded username, global display name and server nickname snapshots to
`discord_role_reviews`. The existing guild scan refreshes them only for accounts that still need
review. These provider names help staff recognize accounts; they never establish LVBT identity
ownership or change personal contact fields. Existing rows have no names until their page is read in
a normal scan. Erasure clears these names immediately through the permanent person key; later scans
keep them null even after the personal profile is physically purged. The indexed
`discord_erased_accounts` table retains only the opaque Discord subject ID, backfilled from
currently retained erased identities and captured during erasure. It preserves suppression after a
pending disconnect deletes the identity link, after review-row cleanup and after profile purge. It
stores no name, contact field or person profile. Account IDs and managed role observations remain
available for access cleanup. The existing completed-scan cleanup removes rows that no longer
require review.

### Deleted account cleanup (0020)

The deletion trigger advances existing person and committee generations, supersedes old work and
queues a person reconciliation bound to the original deletion timestamp. It excludes active merges,
which retain their own jobs and ownership transfers. The upgrade also queues previously deleted
ordinary accounts and removes their obsolete access confirmations. Failed queue insertion rolls back
the deletion transaction. Repeated deletion preserves the timestamp and creates no new job.

The Discord runner accepts cleanup only with the current generation, matching deletion timestamp and
verified identity still owned by that record. Deleted plans grant no roles and retain all managed
mappings for removal. Ownership transfer or merge undo invalidates delayed work before mutation or
receipt persistence. Cleanup writes neither profiles nor access observations for a deleted person;
failures retain sanitized retry state. Independent receipts do not complete other providers' work.

### Confirmed provider access changes (0021)

`provider_access_intents` stores a Discord role's pre-write state and expected change, stable
person, account, server and role IDs, current revision, operation, reason and optional requesting
staff person. Preparation rechecks the current job lease, identity ownership, membership, target
generation and managed mapping. It stores no provider response body, contact details or credentials.
Repeating the same attempt preserves its intent; a changed current revision replaces an obsolete
intent.

After a provider read confirms the intended result, one transaction adds an `access.granted` or
`access.revoked` entry to `staff_audits` and removes the matching intent. An audit failure preserves
the intent for a later read. Unchanged roles produce no entry; an actual later drift repair produces
its own entry. Pending or denied writes do not imply access was granted. Deleted-record cleanup
records stable IDs without recreating profile or access observation data. Administrator profiles
show actual provider changes; committee leads receive only their authorized committee history on the
account-updates page.

The common writer for other systems remains unfinished. Audit retention and deletion protection are
described below.

### Audit retention and expired welcome claims (0022)

`audit_retention_scope` is created and removed inside one maintenance transaction. It contains only
the scheduled clock and calendar-year cutoffs, validated against that clock. Audit deletion triggers
require both this scope and an entry older than its cutoff: one year for `person_views`, three years
for `staff_audits`. Exact-cutoff entries remain. Both audit tables reject ordinary updates. The
explicit-erasure exception below permits only redaction of staff audit details; action, actor,
target, time and receipt stay unchanged. An accidental deletion outside maintenance fails, including
deletion of an already old entry. A failed maintenance batch rolls back its deletions and the scope
together. No deletion permission persists after success or rollback. Privileged database
administrators still control the schema; this is an application write safeguard, not a separate
database authorization system.

`runMaintenance` removes at most 100 entries per category by default, with a maximum requested bound
of 1,000. It also expires welcome claims at or before their current deadline in the same
transaction, leaving renewed claims intact. Profile cleanup is described under migration 0025 below.
The scheduled Worker runs this independently of Discord readiness and logs only counts.

### Paper signup batches (0023)

`paper_batches` stores the entering staff member, event name and date, sheet wording version,
payload digest and completed receipt. Contact fields stay in the shared person records rather than
being copied into the receipt. A batch commits its people, field sources, explicit newsletter
consent, attendance, duplicate-review entries and attributed import audit together. A repeated batch
with the same actor and payload returns its receipt; changed payloads conflict. Current staff
authority and matching email ownership are checked inside the batch, preventing partial imports when
those facts change during entry.

The entry form starts with five rows and accepts up to twelve. Adding rows, validation errors and
expired forms preserve entered values without JavaScript. Blank rows are skipped. Consent requires a
marked signup box and the supported wording printed on the sheet; attendance alone creates no
membership. Verified email matches preserve known contact fields. An unverified match queues a
possible-duplicate review and withholds the conflicting email rather than transferring ownership.

The sheet records a calendar date, not an event time. Future dates are rejected using the Pacific
calendar. A withdrawal on or after the start of that Pacific day prevents historical paper consent
from renewing membership; the saved receipt explains affected signups. A withdrawal on a prior
Pacific day permits renewal, including across UTC midnight and daylight-saving changes. The twelve
row sheet prints on one US-letter page. The native browser suite verifies the protected compiled
Worker, keyboard field order, a 320-pixel viewport and the rendered print artifact. These are local
checks; an intake receipt does not confirm external mailing-list delivery.

### Staff record downloads

`collectFullExport` reads live person records and their consent, identity and activity history in
one D1 batch with the attributed `people.export` audit. Every query checks current administrator
membership and designation. Permission is checked again before an archive is returned. An audit
failure prevents delivery. Deleted people and their related rows are excluded. Current and former
members and other undeleted contacts retain their recorded membership status.

The protected `/export/` page uses a same-origin POST and a single-use form. The download has
exactly six entries: `people.csv`, `consent_records.csv`, `identities.csv`, `engagement_events.csv`,
`export.json` and `README.txt`. The comma-separated values (CSV) files contain the same primary
records as JSON. JSON also preserves field sources, committee assignments, withdrawal requests,
corrections and stored Discord profiles. Formula-like spreadsheet cells receive an added apostrophe;
JSON retains the original values. Quoted commas, quotes and line breaks are preserved.
Authentication credentials, sign-in codes, sessions and OAuth state are excluded.

The download uses the pinned browser version of the `fflate` compression library. It streams ZIP
archive chunks without Node worker processes. The filename uses the Pacific calendar date and
responses forbid caching. `pnpm -C apps/staff test:export` verifies an actual browser download from
the compiled HTTPS Worker with JavaScript disabled, consent records, current lead denial, expired
forms, same-origin enforcement and an attributed audit. The local fixture exported 5,005 people
within the thirty-second target; hosted preview performance and production release are still
unverified. Independent ZIP integrity and CSV/JSON content checks passed on that generated file.
This does not complete deletion retention.

### Explicit profile erasure (0024)

`deletePersonData` resolves the current active combination inside one D1 transaction. It clears
names, contact and location fields, email verification and saved language preference on the current
profile and its archives. The irreversible `erased_at` marker distinguishes this from an undoable
merge archive. Database guards prevent reviving an erased row or restoring its personal fields.

Correction snapshots and results, activity details, field-source rows and duplicate-review copies
are erased with their owner. Account email/profile copies and pending Workspace claims are removed;
sessions, codes, Discord linking states, staff forms and welcome claims are invalidated. Stable
external account IDs, generations and provider cleanup work remain available for access removal.
Consent evidence is removed with expired profiles by migration 0025. An origin ID attached to
another live person’s withdrawal remains as attribution rather than preventing profile cleanup.

Historical copies follow overlapping intervals in recorded operation order, including nested
combinations subsequently undone. Monotonic receipt ordering distinguishes actions in the same
millisecond and remains valid when the wall clock changes. Existing receipts are backfilled in their
original insertion order. Legacy merges without receipts use conservative copy intervals; their
precise selectivity remains unverified. Their saved profiles and full-profile correction results are
erased without changing separated members' current profiles. A later independent combination remains
reversible. If an archive contains only a third person's duplicate-review copy, only that review
copy is removed; the other members' combination can still be undone. Retained audit actions keep
attribution and time while their associated free-text details receive an irreversible erasure
marker.

The temporary erasure and copy scopes are created and removed in the same transaction. Failure rolls
back profiles, snapshots, scope and newly queued cleanup together. Repetition changes nothing.
Concurrent merge/undo receipts compare current snapshots before applying and cannot restore erased
information. Completion writes for corrections, reviews, combinations and committee settings update
only their own operation receipt, preserving unrelated saved results and retries.

These guarantees have local storage and compiled HTTPS staff/Discord runtime checks. The next
migration adds physical profile removal and legacy erasure backfill; old unconfirmed provider-intent
retention remains unfinished.

### Expired profiles and stable internal keys (0025)

`people` holds personal profiles. `person_keys` holds only their opaque internal ID and deletion and
erasure timestamps. Existing foreign keys are moved to this key table without deleting or copying
identity, receipt, intent or attribution rows. Profile business triggers are recreated against
`people`, including membership updates, access scheduling, last-administrator protection and erasure
guards. New profiles create their key inside the same statement. An erased key cannot be reset and
its profile cannot be recreated, including through SQLite replacement writes. Personal-record and
account-profile guards also reject late inserts or updates owned by an erased key. Origin and actor
references on another person’s records remain valid.

Maintenance first backfills up to 100 ordinary deletion roots, applying the same immediate erasure
and saved-copy rules as an explicit deletion. Associated active combinations are erased together;
the root bound does not split such a group. An intact reversible merge archive is excluded. Then a
separate scope selects at most 100 erased profiles strictly older than thirty elapsed days. Profiles
exactly at the cutoff remain. Current-owned consent evidence, withdrawals, form receipts, Workspace
link receipts, assignments and staff designation rows are removed with the profile. Withdrawal
origins and actor references owned by other records retain only the opaque key. Selection, erasure,
child cleanup, profile deletion and scope removal share the audit-maintenance transaction. Cleanup
also removes personal copies left by late writes from older deployments before these guards existed.
A failure rolls all of it back. Direct profile deletion outside this validated scope is rejected.

`reconciliation_people` exposes live profiles plus erased keys whose profile has been purged. It is
used only by the provider worker; staff sign-in, search and member pages still require a profile.
Deleted access plans normalize membership to `not_member` before and after purge, preserving an
interrupted removal's revision and saved intent. Verified external IDs, generations, queued provider
work and unconfirmed intents remain available. A validated provider read can still confirm removal
and write its audit receipt without recreating profile or access-observation data.

Storage tests cover exact cutoffs, bounded repeats, legacy erasure, reversible archives, rollback,
origin and actor attribution, and pending removal after purge. An upgrade fixture preserves every
existing row, including pending intents and receipts, before exercising undo and restored membership
and audit guards. Compiled scheduled-Worker checks additionally exercise bounded actual D1 cleanup
and Discord removal after physical profile cleanup against an isolated provider fixture. These are
local acceptance checks. Large connected merge groups still need Worker-budget validation. Retiring
retained operational keys, identities and old unconfirmed intents after all providers finish remains
open; pending removals must not be silently discarded to meet a storage deadline.

### Google group reconciliation (0026)

`google_group_checkpoints` records fresh per-group readback for an outbox operation and canonical
plan revision. A changed assignment, link, membership or mapping invalidates earlier checkpoints.
They expire after five minutes and disappear with their outbox operation. They contain group keys
and receipt metadata, without a member email or personal profile. The account-level Google receipt
requires all groups in the current plan to be confirmed in the same conditional write. Its expiry
cannot exceed the earliest group proof, and future-dated checkpoints are refused. It never completes
other providers.

### Google periodic scans (0027)

The same checkpoint table also stores a Workspace customer-scoped scan. Each bounded page queues
current person reconciliation for exactly one verified, linked Google identity, including former
members; unverified and ambiguous links are excluded. Checkpoints contain only the customer ID,
person-ID cursor, scan times and a short lease. Generation initialization, outbox insertion and
cursor advancement are one D1 batch, so a failed page cannot be skipped and an expired scan cannot
overwrite its successor. Scans repeat hourly after completion. Queue coverage does not prove that
Google access matches saved membership and assignments.

### Google customer quota pauses (0028)

`provider_backoffs` now accepts the Workspace provider and stores its customer ID in the generic
provider-context column. The migration preserves existing Discord application deadlines. A Google
rate-limit response pauses that customer's runner across restarts; shorter later responses cannot
reduce the saved deadline.

`provider_access_intents` now accepts Google as well as Discord. The upgrade preserves outstanding
Discord intents, their opaque person-key references and identity foreign keys. Remote changes are
prepared under a current account lease and complete snapshot of current membership and account
settings, then audited only after a validated provider read. Access observations and receipts use
the same conditional-write guard so a superseded request cannot overwrite newer membership or
failure state. Hosted migration and provider acceptance remain separate requirements.

### Complete Google group inventories (0032)

`google_group_inventory` and `google_group_inventory_members` hold the latest complete check of a
registered group. Each replacement is one transaction. An older collector cannot replace a newer
check, and an identical replay cannot extend its freshness. Stored members contain only operational
account IDs, membership types and group roles. Names and contact details come from current canonical
records when an authorized staff page needs them.

Checks expire after five minutes. `google_group_check_failures` records a failed attempt without
deleting the last complete inventory or creating a partial count. A domain-wide or unresolved
external membership makes the exact people count unavailable. Maintenance removes unused inventories
and old failure records after 24 hours, with member rows following their parent inventory. These
caches neither grant access nor change membership consent.

### Newsletter provider observations (0033)

`beehiiv_poll_checkpoints` keeps one publication's page position, retry deadline and temporary
worker lease. A page and its position are saved atomically, so an interrupted scan retries the same
page. An expired worker cannot overwrite its successor. Completed scans become due fifteen minutes
after the scan started. `beehiiv_poll_cursors` detects repeated cursor tokens across invocations and
retains only the current scan's tokens when a new page is saved.

`beehiiv_subscription_observations` stores subscription IDs, delivery status, the provider's
creation time and the time each status was observed. It contains no addresses or credentials.
Creation and observation times are distinct from consent-change evidence. Missing rows in a partial
scan imply no withdrawal, and these observations alone neither create people nor grant or withdraw
membership.

### Durable newsletter requests (0034)

`newsletter_sync_jobs` changes in the same transaction as newsletter consent, withdrawals, connected
subscription ownership, or a relevant profile change. Each change advances the person's generation.
An accepted withdrawal therefore retains retry work even when the mailing provider is unavailable.
Historical imports and missing consent never authorize a new subscription. Permission from a fresh
consent remains tied to that exact, still-active record and is cleared on successful completion.

`newsletter_account_leases` allows only one worker at a time to make requests for a publication and
subscription across people and generations. Email reservations use opaque digests; neither table
stores contact details. Account leases remain held when a newer request supersedes a running one.
Completion requires the same saved consent, profile, identity ownership, generation and live lease.
A stale worker cannot save success or release its successor's reservation. Erased profiles retain
stable subscription IDs for provider cleanup without restoring personal details.

A verified address change can carry an existing active mailing preference to the confirmed inbox.
The request retains an exact consent reference, an address digest and the matching inbox
verification time. An unrelated address edit or later withdrawal cannot reuse that permission.
Original consent dates and methods remain intact.

### Newsletter write recovery (0035)

`newsletter_write_intents` retains a purpose-encrypted target address before a subscription creation
request. Its authenticated encryption binds the intent, publication and original person. Once a
separate provider read supplies the stable subscription ID, the address cipher is cleared. If a
worker stops or a profile is erased, later work can still finish cleanup without storing unencrypted
contact details. Unconfirmed creation cannot be dismissed merely because one lookup finds no result.

`newsletter_target_receipts` records completed targets within the exact current generation and
revision. Bounded cleanup can resume without repeatedly revisiting earlier addresses. These receipts
are operation progress, not consent evidence or a continuously current delivery status. Changes to
saved membership or account settings and provider drift must advance the generation before a new
reconciliation pass. `newsletter_provider_backoffs` retains publication-wide retry deadlines across
workers and restarts.

### Newsletter changes and deletion (0036–0038)

`newsletter_inbound_events` stores an authenticated subscription change with its original time,
publication, subscription and event IDs. Its address is purpose-encrypted while processing or review
still needs it. `newsletter_inbound_deliveries` separates delivery retries from the original change.
Conflicting event or delivery identifiers are rejected.

`newsletter_source_operations` binds the final inbox outcome to the same transaction as consent,
membership and engagement changes. A changed owner, prior choice or inbox row invalidates the whole
planned write. `newsletter_write_attempts` retains minimal outgoing attempt information so a delayed
confirmation cannot be mistaken for a new member choice. Completed processing clears the address;
unclear choices require staff review.

`newsletter_address_tombstones` stores only an address fingerprint and erasure time. Old messages
for that address and messages for an erased connected account cannot retain an address or create a
profile. A later unclear choice requires review; a fresh verified website signup can establish new
membership without restoring the removed record.

`newsletter_erasure_checks` holds temporary fingerprints and verifies the exact current addresses
and active merge group inside deletion's transaction. Changed ownership rolls back before any
profile is cleared. Ordinary deletion retries that preparation up to three times; continued changes
leave the records intact for a later retry. Legacy retention uses the same address cleanup before
purging. Temporary checks are empty after a successful transaction.

The `person_retention_profile_copies` trigger removes linked profile and session copies as part of
an authorized physical profile deletion. Its scope remains the existing retention permission. Counts
come from the selected profiles rather than incidental trigger writes, and the complete maintenance
pass retains its 50-query limit. Pending outgoing account cleanup and its stable IDs survive profile
purging until the external account has been removed.

### Complete newsletter provider erasure (0039)

Permanent account erasure is distinguished by `person_keys.erased_at`; a reversible archive has no
such marker. An erased account's runner unsubscribes its owned Beehiiv targets, deletes each
subscriber, and independently confirms absence before recording completion. Normal withdrawal and
archive cleanup only unsubscribe.

Migration `0039_newsletter_erasure_cleanup.sql` advances and requeues every erased account's job,
including older completed unsubscribes, and invalidates its old leases. Historical target receipts
preserve stable subscriber IDs when an interrupted creation finished without attaching an identity.
Recovery selects only that erased person and publication, rechecks ownership, and retains retry work
until absence is confirmed. Receipts from earlier generations do not count as confirmed erasure.

See
[staff portal operations](../../../docs/reference/staff-portal-operations.md#verify-newsletter-cleanup-after-account-deletion)
for migration checks, isolated preview testing and failure recovery.

### Newsletter status differences (0040)

`newsletter_poll_choices` records a meaningful change to a subscription's active/inactive status,
with its publication, stable subscription ID, revision, first observation, latest sighting, and the
prior active baseline. Repeated reads of the same status do not change that first observation.
Paused and undeliverable statuses cannot manufacture withdrawals. Unknown active subscriptions
remain available for staff follow-up without creating a person or consent.

`newsletter_poll_operations` binds one processing outcome per revision to the same transaction as
consent, history, and membership changes. A changed owner, consent, or observation invalidates the
whole write. A prior active observation or verified outgoing delivery can bound an unsubscribe
interval; otherwise the configured policy retains a staff review. A signup after the observation
wins. Pending inactive differences block older outgoing grants in their own publication.

`consent_records.withdrawn_time_basis` and `consent_withdrawals.time_basis` distinguish an original
choice date from the effective date of a status observation. An observed withdrawal leaves
`source_occurred_at` null. Staff decisions apply the reviewed observation without inventing a
confirmation date, using an exact, replay-safe `staff_operations` record; the audit and all
resulting membership changes share its transaction. Review cannot create permission or revive an
erased account.

### Member privacy maintenance (0041)

`person_deletion_log` retains immutable, opaque receipts for local erasure. The requester is
`member`, a trusted staff identifier, or `retention`; no name or email is retained. `requested_at`
preserves the erasure scope's actual request timestamp. `completed_at` means local irreversible
erasure, not a successful remote provider deletion. Legacy backfill is identified explicitly, keeps
the stored erasure time as its completion, and leaves `requested_at` null because the original
request time is unknown. It cannot recover an unknown original requester. Erasure clears remaining
local consent, form, link-operation, and committee histories while preserving provider retry work.

`member_privacy_runs` records a Pacific calendar day and fixed 18-month cutoff. The separate bounded
maintenance invocation starts at 03:00 Pacific and resumes incomplete batches during the day. Any
consent, including withdrawn consent of any scope, a non-check-in identity, or recent engagement
excludes a profile. Completed days do not repeat erasure; ordinary 30-day purge remains a separate
bounded pass.

`workspace_offboarding_queue` flags a connected Google account when membership ends or the person is
erased. Only a current administrator can mark a particular revision reviewed. A later erasure or
membership change reopens review. No Google account or file is deleted by this flag. Follow
[Operate member data retention](../../../docs/guides/operate-member-data-retention.md) for setup,
verification, receipt interpretation, and recovery.

## Roster import review evidence

`roster_import_records` retains bounded matching and signup facts from each original source. An
unverified email match stays unlinked with `suggested_person_id`, without creating a second profile;
a current administrator must confirm the displayed source and person before attachment. Its source,
source ID and evidence hash make unchanged repeats safe. Matching rules attach the row to a person
only when they identify that person. An administrator reviews source rows that remain unassigned.
`held` means staff need to confirm missing or conflicting information. It does not create consent or
assert a joining date. `applied` means that version was handled; `superseded` preserves an earlier
hold after newer evidence applied; `erased` retains only the replay marker without personal
evidence.

Original answer, wording, method and timestamps remain distinct from observation and import times.
The table contains an explicit allowlist, not arbitrary provider payloads. It follows person merge
ownership, erasure and retention. Unassigned personal evidence is cleared after 30 days, and erasure
also clears an unassigned row matching the person's recorded email. Administrator exports retain
assigned evidence with each person and unassigned evidence once at the top level. Member downloads
exclude acquisition metadata, source-sheet links, response IDs and operational references.

`membership_roll` records authoritative current Beehiiv membership separately from historical
newsletter consent. Each source account has one row with its person, original provider status,
observation time, optional original account and actual withdrawal times, recognition/revocation
state, a review reason and a concurrency token. Active recognized membership participates in rule
version 2; it never creates a consent answer, signup date or `member_since`. Existing rule version 1
remains immutable. A real later withdrawal takes precedence, and unclear ordering holds provider
writes for staff review. Erasure and physical retention remove the row; merge and undo preserve its
owner. Administrator and member exports include the applicable evidence.

### Scheduled read budget (0045)

`people_pending_erasure` indexes erasure state and deletion time for deleted profiles. Legacy
erasure seeks unerased deletions without revisiting profiles already erased during the thirty-day
retention window. The existing deletion-time index continues to support physical purge. Due provider
selection and shared completion use indexed opaque person keys, whose deletion state mirrors profile
updates, so an idle queue does not materialize the full reconciliation view. Provider ownership,
generation, fresh-receipt and archived-merge guards remain required. Follow the retention operator
guide to verify the index and applications before enabling minute schedules.

### Organization roles (0047)

`organization_roles` is the administrator-maintained catalog of descriptive roles. Names are
normalized, limited to 100 characters and unique without case distinctions. Renaming updates the
label for every assignment. Retiring a definition prevents new assignments while preserving its
existing associations and history. No role is seeded or inferred from committee leadership.

`person_organization_roles` associates any number of roles with a person, independently from
committee associations, staff administrator designation and access permissions. One association per
person and role can be current; ended associations retain their dates. Administrator mutations use
current-authority guards, operation receipts and atomic audit writes. New assignments require a
current member and active definition. Existing associations can be removed after membership ends.

Merge and undo track each association by its original ID and owner. Conflicting current associations
for the same role refuse a combination rather than discard history. Erasure immediately deletes the
person's associations and prevents their recreation; the shared catalog remains. Personal downloads
include role names and dates without the assigning staff identifiers. Administrator archives retain
the catalog once and role association history with each person. Applying this additive migration
before activating the corresponding applications leaves existing permissions unchanged.

### Observation read budget (0048)

`access_observation_resource_latest` indexes a person's provider, server context, resource and
observation time. The Discord mismatch trigger compares shared role observations by that resource
rather than by committee target. Its newer-observation check therefore remains an indexed range
lookup as historical snapshots accumulate. The existing trigger, equal-time row ordering, ownership,
generation, lease and expected-access guards remain unchanged. Apply the index before accepting the
corresponding scheduled release; query counts alone do not measure rows read by triggers.

### Erasure audit read budget (0049)

`staff_audit_target` indexes affected audit targets for profile erasure. Together with the existing
operation index, it lets cleanup find audits of affected people, combinations and corrections
without scanning unrelated retained history. The audit guard still permits only authorized redaction
of personal details and preserves the recorded actor, action and time. Apply this additive index
before activating the matching staff/jobs release. Creating the index itself reads the retained
audit table, so include that migration in the account's daily database allowance.

### Provider selection pages (0050)

`integration_outbox_selection` indexes three active operation lanes by due time and ID. Canonical
membership revocations receive a removal marker when queued. Deletion, disconnection and committee
removal also use the urgent lane. The migration classifies existing active membership revocations
before creating the index.

Discord selection and shared completion each claim at most 16 urgent, 16 other explicit and 32
periodic operations. Each selector saves opaque operation keys and its position in
`outbox_selection_cursors` before checking current generation, ownership and provider receipts in
the same transaction. Indexed ranges wrap within that fixed page budget. Completion checks every
required provider and cannot close an unfinished operation. Provider leases still guard external
effects.

A blocked backlog no longer requires a full scan on each minute tick. Large backlogs within one lane
take several calls to revisit; the selector orders by observation age inside its current page rather
than across all stored operations. Apply this migration before activating the matching jobs release.
Backfill and index creation consume database reads and writes during migration.

### Scheduled database budget (0051)

`scheduled_work_budget` records each database's scheduled usage for one UTC day. A scheduled run
reserves allowance before starting. A lease tied to that run prevents two scheduled runs from
spending the same allowance. Verified row counters replace the reservation with actual usage.
Missing counters, database failures and reservation overruns retain a conservative charge and close
work until the next UTC day. A run that crashes keeps its reservation. A worker whose lease expired
cannot refund a newer run's allowance or another day's allowance.

The ledger contains no member data. Apply it before activating the matching jobs release. Keep it
when rolling application code back; dropping it discards capacity accounting. The ledger covers
scheduled work in that database, not the account-wide usage of staff/member requests, imports,
backups or other databases. See [staff availability](../../../docs/reference/staff-availability.md)
for allocations, remaining limits and deferral recovery.

## Team account setup

`staff_team_accounts` records explicit Staff Portal account creation separately from newsletter
membership and staff roles. It permits a verified organization identity to use basic volunteer
paper-entry tools while the person's membership status remains `not_member`. Former members and
erased people remain ineligible. Erasure removes the team enrollment; identity tombstones continue
to prevent recreation.

`staff_member_handoffs` binds a short-lived cross-origin connection to the pending portal login,
authentication mode, initiating staff origin and live member session. It stores keyed hashes rather
than session tokens. Member approval requires a same-origin POST; portal completion still requires
the original host-only pending cookie. Session deletion or person erasure removes approved proofs.

### Notion task check-ins (0054)

`task_checkin_sources` stores source identity and revisioned policy, including the enablement flag.
Credentials remain in Worker secrets. `task_checkin_mappings` links a workspace-scoped Notion user
to one person; it neither grants membership nor enables messages. A conflicting mapping must be
reviewed rather than overwritten.

Mapping versions distinguish a reviewed match from a removed or recreated one. An administrator can
explicitly correct or remove the current version. The atomic audited change pauses affected people's
delivery choices across the workspace, preserves opt-outs, and removes old card controls. History
stays with its recording person; a corrected match never transfers consent or membership. Optional
bounded assignee names are display hints within retained task snapshots, not identity keys.

`task_checkin_consent_receipts` records volunteer-initiated Discord choices idempotently.
`task_checkin_consents` stores each person's current delivery choice and the policy revision they
accepted. Unlinking Discord revokes consent. Linking it again requires a new affirmative choice.

`task_checkin_tasks` holds minimal task snapshots and source revisions. `task_checkin_scans` retains
the pagination cursor and worker lease. Partial or failed scans preserve unseen tasks; only a
complete pass can mark absent work ineligible. Stale workers and changed policy revisions cannot
commit a scan page.

`task_checkin_operations` stores durable response and delivery intents, bounded attempts, leases,
and outcomes. Queuing and claiming both recheck current assignment, verified Discord identity,
consent, source policy, and task revisions. Interrupted effects are held for reconciliation.
`task_checkin_cards` holds private message references, revision-bound opaque interaction tokens,
snooze state, and the last reminder evaluation time. Evaluation ordering lets bounded scheduled
batches make progress across all participating assignees. Policy changes, consent changes, and task
changes invalidate obsolete unsent work. Person erasure removes their response payloads, mappings,
consent, and private card references in the erasure transaction.

`task_checkin_digests` retains one daily receipt per source and person. Each receipt pins the
reviewed policy, opt-in revision, and Notion identity, and records a bounded attempt count and
provider result. Interrupted effects remain held for reconciliation. Consent and source changes
supersede unsent summaries; erasing a person removes their private digest references.

`task_checkin_card_refreshes` keeps the newest requested render of an existing private card.
Response receipts and source changes enqueue work transactionally. A generation fence invalidates
older renders, while the in-flight edit keeps its lease until it finishes; subsequent renders then
apply the newest state. Interrupted edits can retry idempotently, with bounded attempts. Current
consent, reviewed source policy, verified identity, and private destination are rechecked before
editing; the queue never creates a replacement message.

`task_checkin_retired_cards` preserves the owner and private destination of replaced card controls.
Retired references can only explain that a task changed; they cannot authorize an action or expose
the current task. Deleting the parent card removes its retired references.

`task_checkin_recovery` records an administrator's request to check an uncertain comment against
Notion. A bounded lease protects each read-only check; only a matching integration-authored comment
reference can confirm the original response. Unresolved-comment absence keeps the response held.
Current administrator authority and the original operation version are checked before confirmation.
Closing a held update cancels pending recovery without claiming a Notion write. Deleting the
original operation also removes its recovery record.

`task_checkin_notifications` reserves message attempts atomically across reminders and daily
summaries for each person in a source. Rolling 24-hour and minimum-spacing checks read the current
source settings and current operation lease. Ambiguous sends retain their reservation; a retry of
the same known retryable intent renews its reservation against the same shared limits. Entries do
not contain message content, Discord destinations, or tokens. Erasure removes the person's entries.

`task_checkin_escalations` records each task support event and recipient separately. Confirmed
blockers and configured overdue thresholds use distinct deduplicated events. Subject and recipient
consent revisions remain independent; project leads additionally require their current workspace
mapping and a fresh provider-side lead check. Unavailable routes remain in administrator review.
Leased sends share notification reservations with reminders and summaries, while ambiguous creates
remain held until reviewed. An administrator can close without confirming delivery; an uncertain
create cannot be retried. Erasing either person removes the associated record. Cards keep a separate
escalation evaluation cursor so reminder scans cannot starve support scans.

`task_checkin_provider_backoffs` holds the earliest next Notion request for a task source. Worker
invocations share the wait, and a later failure can extend but never shorten it. It contains no
person references or provider payload. Closing a routing review does not clear provider backoff.
Routing failures persist as minimal escalation review records, with a bounded automatic recheck;
completed recipient discovery supersedes the temporary routing review.

Reassigning a Discord identity during a profile merge or undo pauses affected check-in preferences
and advances their revision. Existing stop choices remain stopped, and no consent receipt is
fabricated. Task controls for both records are removed and unsent support work is superseded;
uncertain effects remain available for review. A prior opt-in cannot revive merely because an
identity returns to its previous person record.

Task history keeps its original record owner. Private exports and verified Notion mappings follow
only active, unerased merge links to the current profile; undo removes that association. Mapping
lookups are anchored to the current person or Notion account, with an index for reverse merge links.
Two Notion accounts in one merged family require staff review rather than an implicit choice. A
current approved participant still needs a new self-authored check-in consent after identity
reassignment. Notification caps and daily-summary deduplication include the active merge family, so
combining records does not reset those limits.

## Shared Discord work links

Migration `0055_discord_work_links.sql` adds project homes, typed work conversations, and durable
shared effects. Scope keys bind environment, guild, and Notion workspace. Active project placements
and conversation subjects are unique within that scope. Link generations invalidate old controls and
pending writes; these tables never grant private reminder consent. Preview receipts expire after ten
minutes. Operations retain provider result IDs and source keys for reconciliation. Uncertain effects
are held rather than blindly retried. Person deletion revokes pending shared work and pauses project
homes approved by that person.

Migration `0057_discord_work_routes.sql` stores reusable Notion source routes separately from
project homes. Only one active route may claim a source within a workspace and Discord guild; paused
routes may be edited without altering existing project or conversation links. Revisions fence
concurrent edits. Route writes check the current administrator and create an audit entry in the same
transaction. A stored route does not itself grant authority or start processing: callers must
validate destination access and source policy, and workers must recheck the approved authority and
audience before performing provider writes.

Migration `0058_discord_work_requests.sql` records per-route eligibility observations and
deduplicates requests by workspace, source, and Notion page. Existing eligible pages are baselined
on activation; new eligible pages and later ineligible-to-eligible transitions may produce requests.
Observations from paused or superseded route revisions cannot queue work. Request records contain no
page content and are not themselves authority to create a Discord resource. A request may be
atomically attached to one provision operation after source, actor, and destination checks; its
state follows that operation. Retryable provider errors defer the request, and uncertain or
unauthorized results remain held for review. When a page becomes ineligible and then eligible again,
a held request can be rechecked only if no provision operation exists for it; possible external
effects remain held for reconciliation.

Migration `0059_discord_work_route_scans.sql` leases one bounded source page at a time. A scan
retains its cursor across failures and restarts when the route revision changes. An expired lease,
paused route, or changed revision cannot advance a cursor or record scan observations. An
administrator-requested baseline can scan a paused route without producing requests. Activation
requires a completed baseline for the same revision and atomically switches the route and scan to
active operation. Baseline observations retain their revision and are read as the starting state,
avoiding an unbounded rewrite of all observed pages. The scan retains a bounded failure indicator
for organizer status and clears it after a successful page; stale leases cannot overwrite the
current scan's status.

Migration `0060_discord_work_location_indexes.sql` indexes scoped Discord destinations and threads
so organizer controls can find linked work without scanning unrelated conversations.

Migration `0061_discord_work_canonical_identity.sql` enforces uniqueness for active routes and
linked homes and conversations after normalizing Notion UUID capitalization and hyphenation. It
rejects existing conflicts for operator reconciliation rather than selecting a link automatically.

Migration `0062_discord_work_comment_identity.sql` prevents the same Discord message from being
saved twice to a Notion page when the page UUID has different spelling. Existing duplicate records
block the migration for operator reconciliation.

Migration `0063_discord_work_canonical_reservation.sql` prevents competing in-flight provisioning
operations for the same source and page when their UUID spellings differ. Existing collisions block
the migration so an operator can reconcile any uncertain provider effects first.

Migration `0064_discord_work_tag_serialization.sql` permits only one pending or uncertain tag update
per conversation. Conflicting existing operations block the migration for operator review.

Migration `0065_discord_work_existing_events.sql` records whether an event needs existing-post
reconciliation independently of its stable request identifier, preserving that classification when
an unstarted request is reused after a route changes.

Migration `0066_committee_applications.sql` adds `committees.taking_applications` (default off, so
administrators open each committee to member requests) and `committee_applications`: a member's
application for a posted role or request to join a committee. Each row moves once from `submitted`
to `accepted`, `declined` or `withdrawn`; checks tie the decider, decision time and resulting
committee assignment to that state. A member has at most one waiting application per role, or per
committee when no role was posted. Erasing a person deletes their applications, and erased people
cannot apply. Accepting creates an ordinary `committee_assignments` row, so Discord and Google
access follow the existing reconcilers.

Migration `0067_event_slugs.sql` stores the public calendar feed snapshot and historical event slug
mappings for on-request `/events` rendering. `event_feed_snapshots` holds the single latest valid
snapshot row (`id = 1`) with its SHA-256 content hash (`ics_sha256`), HTTP `ETag` (`ics_etag`),
pre-parsed JSON entry payload (`parsed_json`), raw ICS text (`ics_text`), and fetch timestamp
(`fetched_at`) so conditional `304` or hash-identical revalidations skip `ical.js` parsing and D1
writes and outages fall back to `parsed_json` without re-parsing ICS. `event_slugs` records each
event's `slug`, its 10-character lowercase RFC 4648 base32 `stable_id` derived from its calendar
occurrence ID SHA-256 digest, its calendar `uid`, and whether the slug `is_current` (indexed on
`(stable_id, is_current)` and `(uid, is_current)` so syncs read only active rows) so renamed or
rescheduled events redirect (`301`) from old URLs and `/events/id/<stable_id>` while deleted events
return `410`.

Migration `0068_discord_region_roles.sql` lets each LVBT region own one Discord role.
`regions.discord_role_id` holds the current role and `regions.settings_version` rejects saves made
from an out-of-date settings page. `discord_region_role_mappings` keeps every role a region has ever
used, so the reconciler can still remove a retired role from members after an administrator changes
or clears the connection. A trigger records each change in that history and queues a Discord
reconciliation for every person with a connected Discord account. `people.discord_region_visible` is
the member's choice to show their region on Discord. It defaults to shown, and changing it or the
person's region queues a reconciliation for that person only. Committee and region roles share one
registry, so a role connected to a region cannot be chosen for a committee and the reverse.

Migration `0069_membership_departures.sql` separates leaving LVBT from turning off the newsletter.
`membership_departures` records when someone left. The view `membership_standing` is the one place
that decides who is a member and since when; triggers copy its answer to `people`. It installs
membership rule 3. Withdrawals from before the rule took effect keep their old meaning, so running
the migration changes nobody's membership.

Migration `0070_openings.sql` adds `openings`, the roles and projects that the website, member
accounts and staff portal share. The service checks that a listing has everything people need before
it opens, and `slug` never changes once saved. It copies in the four roles that were website files,
with their addresses. `work_type` is the kind of work the website groups projects by. A project can
have no team, so the same migration copies `committee_applications` into a table that lets an
accepted application have no assignment.

Migration `0071_volunteer_tasks.sql` adds `volunteer_tasks` (one piece of work a lead gave one
person), `application_messages` (questions and answers on an application), `member_preferences`
(each saved choice of teams and free hours; the newest counts) and `member_notices` (the email
queue). Leaving a team or LVBT releases unfinished tasks. A notice's `dedupe_key` keeps one event
from writing to the same person twice. `committees` gains the next meeting and `instant_join_until`.
Erasing a person deletes these records.

Migration `0072_volunteer_journeys.sql` adds the view `volunteer_journeys`: each member's stage, the
one next step and when it is due. Both portals read it, so they cannot disagree.

Migration `0073_application_alerts.sql` adds `application_alert_settings`, one row while Discord
alerts are on with the server, channel and who to ping, and `application_alerts`, one queued alert
per application. Deleting an application deletes its alert, and erasing the pinged person clears the
ping.
