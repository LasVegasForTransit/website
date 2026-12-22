-- Open work: every role and project LVBT needs help with.
--
-- Staff edit it in the staff portal. The website, member accounts and applications all read
-- this table, so a listing changes everywhere at once.
CREATE TABLE openings (
  id TEXT PRIMARY KEY,
  -- The address on the website, /join/<slug>/. It never changes once saved.
  slug TEXT NOT NULL UNIQUE CHECK(length(slug) BETWEEN 1 AND 100 AND slug NOT GLOB '*[^a-z0-9-]*'),
  kind TEXT NOT NULL CHECK(kind IN ('role','project')),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
  summary TEXT NOT NULL DEFAULT '' CHECK(length(summary)<=500),
  -- Paragraphs, "## " headings, "- " lists, **bold** and [links](https://...). Nothing else.
  body TEXT NOT NULL DEFAULT '' CHECK(length(body)<=12000),
  -- A project can have no team. Its contact is then an administrator.
  committee_id TEXT REFERENCES committees(id),
  -- Who answers for the listing. Without one, the team's leads do.
  owner_id TEXT REFERENCES person_keys(id),
  time_estimate TEXT NOT NULL DEFAULT '' CHECK(length(time_estimate)<=100),
  -- The kind of work a project is. The website groups projects by it.
  work_type TEXT CHECK(work_type IN ('events','research','writing','design','technology','fundraising')),
  status TEXT NOT NULL CHECK(status IN ('draft','open','closed')),
  -- The last day it is listed, in Las Vegas. An open listing past this date is closed.
  closes_on TEXT CHECK(closes_on IS NULL OR (length(closes_on)=10 AND date(closes_on)=closes_on)),
  published_at TEXT,
  closed_at TEXT,
  created_by TEXT REFERENCES person_keys(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 100,
  revision INTEGER NOT NULL DEFAULT 1,
  CHECK((status='closed')=(closed_at IS NOT NULL)),
  CHECK(status<>'open' OR published_at IS NOT NULL)
);
CREATE INDEX openings_listed ON openings(status,kind,position);
CREATE INDEX openings_team ON openings(committee_id,status);
CREATE TRIGGER openings_owner_erasure AFTER UPDATE OF erased_at ON person_keys
WHEN OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL
BEGIN
UPDATE openings SET owner_id=NULL WHERE owner_id=NEW.id;
UPDATE openings SET created_by=NULL WHERE created_by=NEW.id;
END;

-- The roles that were files in the website, at the same addresses. The Development Coordinator
-- role has no team yet, so administrators see it as needing an owner.
INSERT INTO openings(id,slug,kind,title,summary,body,committee_id,time_estimate,status,published_at,created_at,updated_at,position) VALUES
('role-technical-lead','technical-lead','role','Technical Lead','Owns LVBT''s tech stack and sets its technical direction, building the automations and public-facing tools that turn supporters into power and make the case for transit.','## About the role

LVBT''s mission is advocacy through education and public outreach, and technology is a key part of our modern approach to civic engagement. LVBT''s technical lead will have a hands-on role in shaping how we use it to fulfill that mission. You''ll take ownership of LVBT''s tech stack and work with organization leadership to develop and oversee projects aligned to our mission. We''re looking for someone future-facing who can bring an interdisciplinary approach to civic tech to our organization.

You''ll find new ways to use technology to improve our internal processes through automation and systems engineering, and to reach and grow our supporters. That might mean building tools to monitor transit-related legislation; creating a membership platform that turns supporters into recurring participants and rewards event attendance; or developing a personalized tool to help someone see how transit can improve their daily commute.

This role fits someone early in their career who''s ready to rapidly gain experience in civic tech or software engineering.

## What you''ll do

As LVBT''s first dedicated member of technical staff, you''ll set LVBT''s technical direction and build the tools to deliver on it. You''ll:

- Decide how LVBT uses technology to win, including what to build, what to adopt, and when
- Keep our existing site and systems healthy, and automate the work software should be doing instead of people
- Build the public tools that make the case for transit and turn supporters into power
- Build with agentic tools like Claude Code or Codex to move fast with a small team

## Who we''re looking for

LVBT''s ideal technical lead is someone who can execute technical projects while keeping the bigger picture of our organization''s approach and mission in mind. At minimum, we''re looking for someone who has:

- **Ability to work remotely and independently.** LVBT is a remote-first organization, and you''ll be expected to take ownership of projects with little guidance.
- **Curiosity about transit and urbanism.** You understand the value in transit and transit-oriented development and genuinely want to reduce car dependency in Las Vegas.
- **An ability to go from 0 to 1 with little guidance.** You can take an idea and finish a real software project that is usable by others.
- **Strong full-stack web development skills.** You understand how modern web applications are architected.
- **Comfort dealing with new technologies.** You can read some documentation and figure out how to use a tool within a few hours.

Bonus, but not required:

- **Experience automating things.** Whether you''re using Claude Code or n8n, you can automate repetitive tasks.
- **Familiarity with common web tools.** We use Astro, TypeScript, Tailwind, and Cloudflare Pages, but experience with all of these tools is not required.
- **An eye for design.** You understand the fundamentals of user experience design and can build digital interfaces without a dedicated designer.
- **Mentorship experience.** This role can grow to oversee volunteer contributors and fellows.
- **Open-source development experience.** LVBT values open source software development.
- **Civic tech experience.** You''ve created tools for the public.

Additionally, fluency with AI-assisted development tools like Claude Code or Codex is a bonus.

Even if you don''t think you check every box, reach out anyway! Research shows that people from underrepresented groups often hold back unless they meet every listed criterion. Reliability and enthusiasm carry more weight here than a perfect résumé.

## What you''ll get

This is a volunteer role. We''re an early-stage nonprofit without payroll yet, so we''re upfront about that — and we make sure it''s worth your time. As the technical lead, you will:

- Own the tools a real organization runs on
- Shape technical direction from day one
- Build a portfolio of live, public-facing work used by real people trying to change how this city moves
- Have the latitude to rethink how civic tech gets built
- Have a seat on a founding team building something meant to outlast any single campaign

If you''re a student, we can verify volunteer hours for any degree program or certification you need.','civic-tech','5 to 10 hours a week','open','2026-06-10T19:00:00.000Z','2026-06-10T19:00:00.000Z','2026-06-10T19:00:00.000Z',1),
('role-events-coordinator','events-coordinator','role','Events Coordinator','Dreams up and runs LVBT''s events — finding fresh, unexpected ways to get Las Vegas excited about transit, from walk audits to the Viva Vegas awards night.','## About the role

Transit fights are won by the cities that can put organized people in the room — 30 of them at a county commission meeting can change a vote, and a legislator counts the constituents behind you before they weigh your argument. Events are how LVBT turns supporters into that constituency. You''ll organize and own them, and help dream up what they should even be.

Transit doesn''t have to be a dry policy topic, and part of this job is finding fresh, sometimes unexpected ways to get people excited about it: a commission turnout, a community walk audit of a dangerous intersection, the awards night for our Viva Vegas contest — and whatever you invent that we haven''t thought of yet. These events are smaller and higher-stakes than most, and the format is wide open.

This is a strong fit for students and early-career folks looking to build real civic organizing experience. You''ll work with organization leadership, with room to take the lead on your own ideas as you find your footing.

## What you''ll do

You''ll take events from idea to follow-up, across a mix of settings:

- Dream up new ways to get people excited about transit, and try them — not every idea has to work the first time
- Plan and run events end to end — community meetings, hearing turnouts, walk audits, socials, and one-offs like the Viva Vegas awards night
- Own the logistics: venue, setup, RSVPs, and day-of execution
- Write the invites, reminders, and follow-ups that actually get people to show up
- Capture photos and short video at events to document and promote LVBT''s work
- Debrief after each event so the next one runs better

## What we''re looking for

Some experience planning or running events helps — neighborhood gatherings, school or church events, club meetups, and community fundraisers all count. This is more than a logistics gig: the role needs someone who can take initiative, own a project start to finish, keep a few events in different stages moving at once, and write the kind of invite that actually gets people to show up. Openness to trying new formats matters — our events don''t have a fixed playbook. Since our events are inherently public, willingness to appear on camera is a plus. Figure on about 3–5 hours a week, more around a big event. If you''re not sure you qualify, apply anyway.

## What you''ll get

A strong first role in organizing. You''ll learn how a nonprofit runs from the inside, put on real events with your name on them, build a network in the local community, and pick up practical skills in writing and communications along the way.

This is a volunteer position.','events','3 to 5 hours a week','open','2026-06-10T19:00:00.000Z','2026-06-10T19:00:00.000Z','2026-06-10T19:00:00.000Z',2),
('role-policy-researcher','policy-researcher','role','Policy Analyst','Tracks legislation, produces briefing materials, and builds the institutional knowledge that makes LVBT credible in every room we walk into.','## About the role

Walk into a hearing without your facts straight and you get dismissed; walk in with a tight, accurate brief and you get taken seriously. The difference is research nobody sees — and that''s what this role builds. You''ll create the institutional knowledge that makes LVBT credible in every room we walk into, right as Nevada''s 2027 legislative session opens a real window for transit funding, with the RTC, the Clark County Commission, and the state legislature all in play.

The Policy Analyst tracks what''s moving, turns it into briefing materials the team can actually use, and builds a research foundation the organization can point to for years. This isn''t reading policy PDFs for their own sake — it''s making the information usable when it counts.

## What you''ll do

- **Monitor legislation.** Track state and local bills and decisions relevant to transit, transportation funding, and land use. Know what''s moving before we get caught off guard.
- **Produce briefing materials.** Turn a 40-page bill into a one-pager. Write summaries the team can read fast and act on.
- **Build the research library.** Maintain a body of reference material that members and organizers can find and use.
- **Reach out to experts.** As research needs arise, make contact with academics, policy organizations, and government contacts who know things we need to know.
- **Support advocacy work.** When we''re making a public argument, make sure it holds up.

## What we''re looking for

You don''t need policy experience. You do need:

- Strong research and writing skills — you can find what matters and explain it clearly
- Genuine interest in transit and land use policy, not just a resume line
- Comfort working independently, and the sense to ask for direction when you need it
- Roughly 3 hours per week, with significantly more during active legislative sessions

Familiarity with Nevada state and local government is a plus, not a requirement.

## What you''ll get

You''ll come away with deep working knowledge of how transit policy functions in Nevada — the legislators, the institutions, the pressure points. You''ll build a body of research that lives in the organization after you''re done, a network of contacts in the policy and advocacy world, and experience that translates directly into roles in government, advocacy, planning, or journalism.

This is a volunteer position.','advocacy','About 3 hours a week','open','2026-06-10T19:00:00.000Z','2026-06-10T19:00:00.000Z','2026-06-10T19:00:00.000Z',3),
('role-development-coordinator','development-coordinator','role','Development Coordinator','Builds and runs the front end of LVBT''s fundraising pipeline — the research, prospecting, and outreach prep that gets us ready for every funder conversation.','## About the role

LVBT is a young organization with a goal that has to outlast any single campaign: becoming the durable, trusted voice for transit in the valley. That takes money — sponsors, foundations, and donors who keep the lights on between fights — and it takes someone running the groundwork that gets us in front of them. That''s this role. You''ll build and run the front end of LVBT''s fundraising pipeline: the research, prospecting, and outreach prep that would otherwise eat a senior person''s time.

When we walk into a conversation with a potential sponsor or funder, you''re the reason we''re prepared. It''s a strong fit for students interested in nonprofit finance, public affairs, or business who want to learn how fundraising actually works from the inside. You''ll work directly with the executive director — you do the groundwork, and the relationships get cultivated together.

## What you''ll do

- **Build the prospect list.** Research potential sponsors, foundations, and individual donors — who they fund, what they care about, and what a credible ask looks like to them.
- **Draft outreach.** Write the cold emails, sponsorship decks, and grant inquiry letters that actually get read. The executive director reviews before anything goes out.
- **Track the pipeline.** Maintain the CRM so we always know who we''ve contacted, where each conversation stands, and what the follow-up is.
- **Prep for meetings.** When a conversation with a potential funder is on the calendar, make sure we know who we''re talking to and exactly what we''re asking for.
- **Find grant opportunities.** Identify foundation and public funding sources relevant to transit advocacy.

## What we''re looking for

You don''t need fundraising experience. You do need:

- Curiosity and organization — you can find information that isn''t obvious and keep track of it somewhere useful
- Clear writing — your emails need to get responses
- Comfort doing work that isn''t flashy but matters, since pipeline research is the unglamorous part that makes everything else possible
- Roughly 3 to 5 hours per week, with more during active fundraising pushes

## What you''ll get

You''ll come away with a real understanding of how nonprofit fundraising works — the mechanics of a pipeline, how foundations evaluate applicants, and what makes a sponsorship pitch land. You''ll build a portfolio of research and written work, get direct exposure to the org''s strategy and finances, and leave with a recommendation from a named executive director who can speak specifically to what you did.

This is a volunteer position.',NULL,'3 to 5 hours a week','open','2026-06-10T19:00:00.000Z','2026-06-10T19:00:00.000Z','2026-06-10T19:00:00.000Z',4);

-- Someone accepted onto a project without a team has no team assignment, which the old check
-- refused. SQLite cannot change a check, so the table is copied.
DROP TRIGGER committee_applications_person_erasure;
CREATE TABLE committee_applications_next (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES person_keys(id),
  committee_id TEXT REFERENCES committees(id),
  role_slug TEXT CHECK(role_slug IS NULL OR (length(role_slug) BETWEEN 1 AND 100 AND role_slug NOT GLOB '*[^a-z0-9-]*')),
  role_title TEXT CHECK(role_title IS NULL OR length(role_title) BETWEEN 1 AND 200),
  note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=2000),
  -- Space-separated one-hour slots, like 'mon-18 sat-9'.
  available_hours TEXT NOT NULL DEFAULT '' CHECK(length(available_hours)<=1000),
  if_needed_hours TEXT NOT NULL DEFAULT '' CHECK(length(if_needed_hours)<=1000),
  availability TEXT NOT NULL DEFAULT '' CHECK(length(availability)<=500),
  state TEXT NOT NULL CHECK(state IN ('submitted','accepted','declined','withdrawn')),
  submitted_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by TEXT REFERENCES person_keys(id),
  decision_note TEXT NOT NULL DEFAULT '' CHECK(length(decision_note)<=2000),
  assignment_id TEXT,
  updated_at TEXT NOT NULL,
  closed_reason TEXT CHECK(closed_reason IS NULL OR (state='withdrawn' AND closed_reason IN ('withdrawn','left_lvbt'))),
  CHECK(committee_id IS NOT NULL OR role_slug IS NOT NULL),
  CHECK((role_slug IS NULL)=(role_title IS NULL)),
  CHECK((state='submitted')=(decided_at IS NULL)),
  CHECK((state IN ('accepted','declined'))=(decided_by IS NOT NULL)),
  CHECK(assignment_id IS NULL OR state='accepted'),
  CHECK(state<>'accepted' OR committee_id IS NULL OR assignment_id IS NOT NULL)
);
INSERT INTO committee_applications_next(id,person_id,committee_id,role_slug,role_title,note,available_hours,if_needed_hours,availability,state,submitted_at,decided_at,decided_by,decision_note,assignment_id,updated_at,closed_reason)
SELECT id,person_id,committee_id,role_slug,role_title,note,available_hours,if_needed_hours,availability,state,submitted_at,decided_at,decided_by,decision_note,assignment_id,updated_at,closed_reason FROM committee_applications;
DROP TABLE committee_applications;
ALTER TABLE committee_applications_next RENAME TO committee_applications;
CREATE INDEX committee_applications_person ON committee_applications(person_id,submitted_at);
CREATE INDEX committee_applications_open ON committee_applications(committee_id,submitted_at) WHERE state='submitted';
CREATE TRIGGER committee_applications_person_erasure AFTER UPDATE OF erased_at ON person_keys
WHEN OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL
BEGIN DELETE FROM committee_applications WHERE person_id=NEW.id; END;
CREATE TRIGGER committee_applications_erased_insert BEFORE INSERT ON committee_applications
WHEN EXISTS(SELECT 1 FROM person_keys WHERE id=NEW.person_id AND erased_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'committee applications cannot be saved after erasure'); END;
