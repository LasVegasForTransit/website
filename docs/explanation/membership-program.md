# Membership program

**Status: proposed program design.** Program leads and contributors use this page to review how a
supporter could become a regular participant and then a leader. Some supporting software now exists,
but that does not make the proposed engagement levels an approved or implemented membership model.
See [membership intake](../reference/membership-intake.md) for signup behavior and the
implementation notes below for the distinction.

Read [voice-and-tone.md](./voice-and-tone.md) first if you're writing member-facing text based on
this design.

---

## What this is, and what it isn't

This document is about **engagement** — helping supporters participate and helping participants take
on leadership. It is the answer to two questions:

1. How do we get members to actually show up — to events, to comment periods, to the work?
2. How does a member become a lead, with real ownership of a slice of LVBT?

It is **not** the donation/perks system. We consider donations and participation **separately** (see
[The donation axis](#the-donation-axis-keep-it-separate)). A broke college student can be our best
organizer; a generous donor may never attend a thing. Using donations to measure participation
misrepresents both.

---

## Principles

These constrain every design choice below. Remove a proposed feature if it violates one.

- **The ladder rewards contribution, not consumption.** Status comes from showing up and doing the
  work, never from paying for it.
- **Do not treat people as a means to an end.** Members are organizers and neighbors, not
  "conversion funnel" units. People should understand why a program feature applies to them and how
  it recognizes their contribution.
- **Each level must offer something useful.** Advancing should give a person access, responsibility,
  or a stronger connection to the group. A label alone is not enough.
- **Recognition is opt-in and public; tracking is quiet.** We celebrate people by name only with
  their say-so. Internal participation records stay internal.
- **Leadership is sustainable or it's a liability.** A lead who burns out is worse than no lead.
  Build in support, check-ins, and graceful off-ramps from day one.
- **No cringe, no leaderboards.** This is organizing, not a loyalty punch card. Milestones can be
  warm; gamification that feels manipulative fails the "would this read well in a union hall" test.

---

## The ladder

The proposed **ladder of engagement** has five levels of participation. Each level involves a larger
commitment. The program should make it easy for someone to choose a next step:

| Rung               | Who they are             | How they got here                             | What it unlocks                                                                                        |
| ------------------ | ------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **0 · Subscriber** | Gave an email only       | Newsletter box                                | Updates. Not yet a member.                                                                             |
| **1 · Member**     | Opted in, in our roster  | Membership form                               | Welcome flow, Discord (the chat platform where the community organizes), event invites, a name we know |
| **2 · Regular**    | Shows up repeatedly      | Attended events / took actions over time      | Recognition, input on priorities, first call for limited opportunities                                 |
| **3 · Lead**       | Owns a slice of the work | Promoted (see [criteria](#promotion-to-lead)) | Responsibility, access, a defined role, a say in direction                                             |
| **4 · Core**       | Ongoing leadership       | Sustained lead + invited                      | Steering the org; cross-team direction                                                                 |

The program should support people who take on more work and people who need to step back. See
[Lifecycle](#lifecycle-and-states).

The design aims to help people move beyond levels 0–1: Members can become Regulars, and willing
Regulars can become Leads. More leads would let LVBT do work beyond what one founder can manage.

---

## Incentivizing attendance

Event attendance is the main activity this design encourages. Repeated participation also helps
leads judge whether someone is ready for a larger role. Attendance support and promotion criteria
therefore need to work together.

What actually gets people to show up, roughly in order of power:

1. **Belonging.** People come back for people. A named group, familiar faces, a Discord where the
   planning happens, an in-person community that's genuinely warm. This costs little and gives
   people a reason to return. Everything else is secondary.
2. **A clear, personal ask.** "Come to the RTC meeting Thursday, we need bodies in the room and I
   saved you a seat" beats a calendar blast. Leads should make direct asks. The software should help
   them see whom to contact and who has stopped attending. It should not replace that conversation.
3. **Visible impact.** People attend when showing up obviously matters — a comment period that
   swings a vote, a turnout number that makes the paper. Tie events to stakes, and report back what
   the turnout _did_.
4. **Recognition.** Member spotlights, a shout-out in the newsletter, a thank-you that uses their
   name. Opt-in, never a leaderboard.
5. **Milestones.** Light, warm markers — "first event," "showed up all quarter." A Discord role, not
   a points balance. Optional; skip if it ever feels gamey.
6. **Progression itself.** Becoming a Regular, then being asked to lead, is the real reward. The
   ladder _is_ the incentive system.

**Anti-patterns to avoid:** paid-tier line-skipping (corrupts the contribution principle), public
attendance scoreboards (shames the busy), and any mechanic that makes a newcomer feel behind on day
one.

---

## Promotion to lead

This is the part most orgs never systematize, and it's where the leverage is. An existing lead
should offer the role through a personal conversation that recognizes the person's contributions.

### Criteria

A Member is ready to be offered a lead role when, roughly, all of these hold. Treat them as signals
for a human judgment call, not an automatic score:

- **Shows up.** A track record of attendance over a sustained window — they're a Regular, not a
  one-timer.
- **Takes initiative.** Has already done something unprompted: brought a friend, spoke at a meeting,
  fixed a thing, started a conversation.
- **Values fit.** Coalition-minded, accurate, not in it to grind an unrelated axe. (See
  voice-and-tone: pointed when warranted, never impossible to work with.)
- **Capacity, honestly assessed.** Has the time and isn't already overextended elsewhere. A yes here
  is consent, not pressure.

The promotion itself is **a conversation, not a notification.** Someone — a Core member or existing
Lead — asks them directly, names the specific role, and is explicit about scope and expected time.
They can say no and stay a Regular with no penalty.

### What a "lead" actually is

A lead is responsible for a defined part of LVBT's work and can make decisions about it. These
examples are not a fixed list:

- **Event lead** — hosts a recurring event or owns turnout for a campaign moment.
- **Working-group lead** — runs a team (events, comms, data/tools, coalition, research). See
  [Roles and teams](#roles-and-teams).
- **Corridor/campaign lead** — owns a specific fight (e.g. a BRT corridor, the 2027 funding push),
  end to end.

Each role needs a **scope** (the work they own), a **mandate** (the decisions they can make without
asking), and an **ask** (the recurring commitment).

### Onboarding a lead

Stepping up should come with a real handoff, not just a new title:

- A short orientation: how LVBT works, who does what, where the docs are.
- The **access** the role needs (Discord role, shared docs, calendar, whatever tooling — granted on
  promotion, revoked gracefully on step-down).
- A named **point of contact** they can go to when stuck.
- Written **expectations**: the commitment, and explicitly what is _not_ expected (so they don't
  infer infinite obligation).

### Keeping leads (the part that's actually hard)

Recruiting leads is easy; keeping them is the whole game.

- **Regular low-stakes check-ins.** Catch overload before it becomes a quiet disappearance.
- **Distribute load.** No single hero role. If a slice needs 20 hrs/week, it's two roles.
- **A real off-ramp.** "I need to step back" is always an acceptable sentence. Leads can drop to
  Regular or pause without it being a failure — and we want them able to come _back_, which only
  happens if leaving was graceful.
- **Alumni stay warm.** A former lead is a future lead and a current ally.

---

## Lifecycle and states

A member isn't a fixed rung; they move. The proposed program would track their current **state**,
then respond when their participation changes:

```text
Prospective → Member → Regular → Lead → Core
                 │         │        │
                 └─────────┴────────┴──→ Lapsing → Lapsed → (re-engage) → Member
```

- **Lapsing** — was active, hasn't shown up in a while. The trigger for a personal re-engagement ask
  (from a lead, ideally), _before_ they're gone.
- **Lapsed** — disengaged. Stays on the roster; gets occasional warm re-entry invites, never guilt.
- **Re-engagement** needs its own planned support. A former Regular already knows the group and may
  need less help to return than a newcomer needs to get started.

The single most valuable operational habit this enables: **someone notices when a Regular goes
quiet, and reaches out as a person.** That's the whole point of tracking state — not metrics for
their own sake.

---

## Roles and teams

People need defined work they can lead. The likely teams (again, illustrative — let them form around
real work and real people):

- **Events** — meetups, RTC-meeting turnout, tabling, social.
- **Comms** — newsletter, social, press, the editorial voice.
- **Data & tools** — the dashboards and civic-engagement tools (see
  [innovation-ideas.md](./innovation-ideas.md)).
- **Coalition** — relationships with labor, faith, business, RTC staff, legislators.
- **Research / policy** — fact sheets, the objection-rebuttal reference, testimony.

A Member can volunteer into a team without being a Lead; a Lead _runs_ one. Teams are how the org
scales past the founder.

---

## The donation axis (keep it separate)

LVBT also wants donor recognition and perks. **That is a different system and this doc is not it.**
Track it as an independent attribute, not a rung on this ladder:

- **Engagement rung** (Member → Lead) answers _"how involved are they?"_
- **Donor status** answers _"have they given, and how much?"_

The two measures are independent. A person can be high on one and zero on the other. Donor perks
(recognition wall, donor newsletter segment, etc.) attach to the donor attribute; ladder unlocks
attach to the rung. The one hard rule: **donating never buys a rung.** Money can earn thanks and
perks; it cannot earn organizer status, because the moment it does, leadership stops meaning what we
need it to mean.

(The technical pipeline for detecting donations and tiering perks is a separate build; it's sketched
in the membership-intake reference's neighborhood, not here.)

---

## What we'd measure

Program leads should track a measure only when it helps them make a decision:

- **Activation rate** — Subscriber → Member. Is the front door working?
- **Attendance rate** — share of Members who attend in a given window. Is the community alive?
- **Repeat rate** — Member → Regular. Are first-timers coming back? (This shows whether the program
  helps people return.)
- **Ladder conversion** — Regular → Lead. Are we growing leaders or hoarding work?
- **Active leads** — count, and trend. The real capacity number.
- **Member-led events** — events not run by the founder/Core. This shows whether more people can
  organize events.
- **Lead retention / lapse** — are we keeping leaders or burning them?

If a metric wouldn't change a decision, don't track it.

---

## How this maps to what we already have

This section connects the proposed program to code in this repository. It does not certify what is
active in production. The [Organizing Platform decision](./decisions/organizing-platform.md) sets
the software architecture; operator guides describe how staff use implemented features.

- **The roster lives in the person record**, one row per person LVBT knows about, in the platform's
  Cloudflare D1 database — not in Notion. It's read and written only through the
  [person service](../../packages/platform-storage/src/person-service.md), and every sign-up, from
  any form, lands there (see [membership-intake.md](../reference/membership-intake.md)). Staff can
  already record organization roles and attendance. Those responsibilities and event records remain
  separate from this design's proposed `Stage`, Regular thresholds, and `Lapsing` flag. The staff
  console provides member search, profiles, review and a **Welcome** queue where staff claim and
  record follow-up. The Google Form handler saves member records without creating new Notion welcome
  pages. Retiring the former Notion process still requires the
  [approved operational transition](../reference/membership-intake.md#staff-follow-up-in-notion).
- **Events already flow through a public calendar** ([events-pipeline.md](./events-pipeline.md)).
  Staff can [record attendance and enter paper signups](../guides/enter-paper-signups.md). Those
  records do not implement the proposed Regular level, automatic lapse alerts, or every planned
  check-in method. The **Event Attendance Record** work and this program design must keep those
  distinctions clear.
- **Discord Account Linking and Role Sync** implements optional Discord account linking and
  reconciliation of member and committee access. It does not implement this proposed engagement
  ladder. Joining Discord is optional and does not establish or end LVBT membership. A person can
  belong to multiple committees at once; ending one assignment preserves the others and unrelated
  Discord roles. Synchronization needs separately configured and accepted provider access; its
  presence in source does not prove it is active in a deployed environment.
- **Newsletter segments** (Beehiiv, our newsletter-sending platform — see
  [glossary](../reference/glossary.md#beehiiv)) can carry recognition and re-engagement flows, as
  before.
- **Member sign-in already exists.** A member signs in with a one-time code emailed to them at
  `/sign-in` — there's no password — and manages their own record at `/account`: their name, phone,
  area, email, teams, applications, tasks, newsletter and contact choices. This is rungs 3–4's login
  prerequisite, built earlier than this document assumed it would be needed, because members needed
  a way to manage their own data regardless of where they sit on the ladder.

### The interim definition of "member" differs from rung 1

LVBT's interim definition is **"joined LVBT and has not left"**. Turning off the newsletter does not
end membership. An accepted signup records newsletter consent and establishes membership in the
canonical person record before scheduled delivery to Beehiiv completes. The current active Beehiiv
subscriber roll can also establish membership through the reviewed import process, without inventing
a missing historical signup date, answer or consent record. An ambiguous unsubscribe chronology
holds conflicting mailing-list changes for staff review and preserves membership while that conflict
is unresolved. See [import existing members](../guides/import-existing-members.md) for the evidence
rules.

This is an interim rule, not a permanent one: it will hold until the **LVBT Membership Model
Design** project decides what "member" should mean and whether that matches this ladder.

That interim rule is looser than this document's rung 1, **Member**, which requires opting in
through the membership form and appearing in the roster. Every newsletter signup counts as joining,
which is closer to rung 0, **Subscriber**, in the ladder above. Don't assume the two match until the
Membership Model Design project says they do. Until then, "member" in the platform's data and
"Member" on this ladder are two different things that happen to share a word.

The source includes sign-in, account management, staff tools, and manual attendance recording. Those
features do not establish the proposed engagement levels. Production activation and provider
acceptance must be verified against the
[staff acceptance checklist](../reference/staff-portal-acceptance.md), rather than inferred from
available source code.

---

## Open questions for the implementer

Decisions intentionally left open — resolve with whoever owns the program:

- **How is attendance captured?** QR check-in, manual, RSVP-based? Manual attendance recording now
  exists. Decide which additional methods the program needs and choose ones people can use without
  extra work.
- **What are the rung thresholds?** "Regular" = how many events, over what window? Start loose and
  human; tighten only if it needs automating.
- **Who owns promotions?** Founder-only at first, or any Core/Lead can nominate?
- **Milestones — yes or no?** Decide deliberately; they're easy to overdo.
- **How public is recognition by default?** Opt-in is the principle; pick the exact consent moment
  (at signup? at first spotlight?).

---

## Phasing

Test the program in these stages before adding automation:

1. **Crawl** — Add `Stage`/`Role` to the member record and capture attendance. Manually mark
   Regulars. Make direct asks. No automation. This alone unlocks the most important behavior:
   noticing who's active and who's lapsing.
2. **Walk** — Define the lead role(s) and run one real promotion end to end. Stand up one team. Add
   lapse alerts.
3. **Run** — Automate state transitions, milestones, re-engagement flows, and lead-facing dashboards
   once the manual version has proven the model.

---

## Related

- [membership-intake.md](../reference/membership-intake.md) — the roster pipeline this sits on
- [events-pipeline.md](./events-pipeline.md) — where attendance capture would hook in
- [voice-and-tone.md](./voice-and-tone.md) — for any member-facing copy
- [innovation-ideas.md](./innovation-ideas.md) — the tools/teams a lead could own
- [comms-strategy.md](./comms-strategy.md) — how members hear from us
