# Events pipeline

Contributors who add events or change event code use this page to understand how calendar entries
become website pages. You create events in Google Calendar. The site serves `/events` routes on
request from Cloudflare Pages Functions with a five-minute cache while keeping the page shell,
sitemap, and optional MDX body overrides in the static build.

Events on the site come from a public Google Calendar. Both build-time tooling and request handlers
parse the same public ICS feed via [`events-parse.ts`](../../apps/site/src/lib/events-parse.ts); the
calendar supplies both event details (title, time, location, join URL) and event body copy (the
rich-text description). Optional MDX body files (Markdown files that can embed interactive
components — see [glossary](../reference/glossary.md#mdx)) under
[`apps/site/src/content/event-bodies/`](../../apps/site/src/content/event-bodies/) replace
descriptions that need components or checked internal links. Most events need only Google Calendar
(GCal).

## The flow

The diagram below traces how an incoming request resolves `/events/`, `/events/<slug>/`,
`/events/<slug>.ics`, or `/events/id/<stableId>` through the edge caches, conditional calendar
fetch, and Cloudflare D1 fallback. An ICS feed is the standard file format calendars publish their
events in; a slug is the short, URL-friendly id at the end of a page's address (e.g.
`2026-05-28-general-meeting`).

```mermaid
flowchart TD
  Req["GET /events or /events/..."] -->|"No session cookie"| RespCache{"Edge response cache hit"}
  Req -->|"Has __Host-lvbt_session cookie"| ParsedCache{"Edge parsed-JSON cache hit"}
  RespCache -->|"Hit (200 or 301)"| EdgeOut["Return cached HTTP response"]
  RespCache -->|"Miss"| ParsedCache
  ParsedCache -->|"Hit"| Resolve["Resolve route, 301/410/404, MDX override, or .ics"]
  ParsedCache -->|"Miss"| D1Read["Read single D1 snapshot row"]
  D1Read -->|"Fetch ICS with If-None-Match"| GCal{"Google Calendar response"}
  GCal -->|"304 or SHA-256 matches snapshot"| ReuseSnap["Rehydrate parsed_json + warm cache (0 D1 writes)"]
  GCal -->|"Changed ICS"| ParseIcs["Parse with ical.js + hash SHA-256 + update D1"]
  GCal -->|"Error or timeout"| Outage{"Snapshot exists in D1"}
  Outage -->|"Yes"| ReuseSnap
  Outage -->|"No"| Cold503["HTTP 503 with Google Calendar fallback link"]
  ReuseSnap --> Resolve
  ParseIcs --> Resolve
```

## Authoring an event

**Always start in Google Calendar.** The site cannot create or modify events.

1. Open the LVBT calendar (the only one).
2. Create an event with these fields:

   | GCal field  | Becomes                                                                                                              | Notes                                                                                                 |
   | ----------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
   | Title       | `title`                                                                                                              | Trimmed; surfaces on cards and detail page.                                                           |
   | Date / time | `date`, `endDate`                                                                                                    | Always set an end time — the `.ics` builder needs one, and the "Live now" check needs the end window. |
   | Location    | `joinUrl` if URL, else `venue`                                                                                       | Put a meeting URL here for a virtual event, or a physical address for an in-person event.             |
   | Description | `summary` (first paragraph) + `body` (everything after, as HTML) + optional `joinUrl`, `rsvpUrl`, and admission link | See conventions below.                                                                                |

3. (Optional) Add long-form body copy under `apps/site/src/content/event-bodies/<slug>.mdx`. The
   slug is `<YYYY-MM-DD>-<slugified-title>` using the Pacific-time date.
   `pnpm -C apps/site event:new` walks through this.

### Description conventions

The description is two pieces of content in one field, separated by paragraph breaks:

- **First paragraph** → `summary`. Plain text, stripped of any inline formatting, used on event
  cards and as the opening summary on the detail page. One sentence is ideal. If you write nothing,
  the summary falls back to the title — that's ugly on cards.
- **Everything after** → `body`. Rendered as HTML below the event header on the detail page, with
  whatever rich formatting (lists, bold, links) you applied in Google Calendar's description editor.

Google Calendar's automatically added footer ("Join with Google Meet: …", phone numbers, "Learn more
about Meet at: …") is removed before the site creates the summary and body. You do not need to
remove it manually.

The build also recognizes these description conventions:

- **A Meet / Zoom / Teams / Webex / Whereby URL on its own line** is picked up as `joinUrl` if the
  Location field is a physical address. Use this for hybrid events.
- **A line starting with `RSVP:`** registers a sign-up link. Example:
  `RSVP: https://forms.gle/abc-def`.
- **A line starting with `ADMISSION:` or `TICKETS:`** registers the admission link. Use this only
  for a page where someone can get admission or a ticket, even when the event is free. Examples:
  `ADMISSION: https://lu.ma/abc-def` or `TICKETS: https://lu.ma/abc-def`.
- **A Google-style physical address** such as
  `7-Eleven, 4728 W Craig Rd, North Las Vegas, NV 89032, USA` is split into a Schema.org `Place`
  with a `PostalAddress`.

### Format inference

The loader sets `format` from the location and meeting link; you do not enter it separately:

| Join URL | Venue | Result                                         |
| -------- | ----- | ---------------------------------------------- |
| ✓        | —     | `virtual`                                      |
| —        | ✓     | `in-person`                                    |
| ✓        | ✓     | `hybrid`                                       |
| —        | —     | Event still builds; page shows details pending |

## Structured data

Each event detail page includes machine-readable event details using Schema.org's `Event` format and
JSON-LD, a structured text format that search engines can read. The site includes the event title,
summary, main page address, stable event identifier, start and end times, duration, attendance mode,
organizer, language, default image, accessibility/free-attendance flag, transit-related topics, and
location when the calendar provides one. `RSVP:` links publish as a registration action;
`ADMISSION:` and `TICKETS:` links publish as event offers.

Virtual and hybrid events use Schema.org `VirtualLocation`, which is valid structured data. Google's
Event rich-result feature is narrower: virtual-only events and events with no physical location are
reported by `pnpm -C apps/site check:structured-data` as non-fatal Google eligibility notes.
Physical events need a real postal address for Google eligibility.

## Slug

The slug used for the URL (`/events/<slug>`) and for matching body fragments is:

```text
<YYYY-MM-DD>-<slugified-title>
```

Both parts derived in **Pacific Time**. Example: a "General Meeting" at 6:30 PM PT on 2026-05-28 →
`2026-05-28-general-meeting`.

## Runtime caching, identity, and lifecycle

Request-time routing runs in [`apps/site/functions/events/`](../../apps/site/functions/events/) via
`run_worker_first` (`"/events"` and `"/events/*"`). Static builds still produce `/events/`,
`/events/shell/`, `/events/bodies/`, and `sitemap-0.xml` so the site layout, CSP headers, and
optional MDX fragments stay prebuilt and checked at build time.

`/events/` lists only the next event, up to six more in the next 60 days, and the ten most recent
past events (limits live in `src/lib/event-window.ts`). `/events/upcoming/` and `/events/past/` list
every event, grouped by month. Both are built as pages, and `functions/events/[slug].ts` fills their
`events-body` slot with the live calendar the same way `/events/` is filled. Event pages end with
the next three events.

- **Two-tier 5-minute edge caching**: Anonymous GETs (`200` and `301`) store rendered responses in
  Cloudflare's edge cache (`caches.default`) for `300` seconds. When a response misses or carries
  `__Host-lvbt_session` (`Cache-Control: private, no-store`), `loadLiveEvents` checks the shared
  pre-parsed JSON cache entry (`#parsed-v1`) so warm requests never run `ical.js` or touch D1.
- **Zero-write conditional refreshes and D1 scaling**: When the 5-minute parsed cache expires, the
  Worker reads the single row in `event_feed_snapshots` (`id = 1`) and sends `If-None-Match` with
  the stored `ETag`. If Google Calendar responds with `304`, or if the returned ICS SHA-256 matches
  `ics_sha256`, the Worker rehydrates `parsed_json` with zero `ical.js` parsing, zero D1 writes, and
  zero `event_slugs` scans. Only feed changes rewrite the snapshot and sync `WHERE is_current = 1`.
- **Stable IDs, renames (`301`), removals (`410`), and 404s**: Each occurrence derives a
  10-character lowercase base32 `stable_id` from `calendarOccurrenceId`. Renaming or rescheduling an
  event keeps historical slugs and `/events/id/<stable_id>` issuing `301` redirects to the current
  slug, disappeared events return HTTP `410` with `noindex`, and unknown slugs return `404`. Legacy
  rules from `public/_redirects` still issue `301` redirects ahead of dynamic lookups.
- **Protecting the Cloudflare Free request quota**: `Cache-Control: public, s-maxage=300` hints CDNs
  to cache anonymous `/events` responses, though Cloudflare's default CDN bypasses `text/html`
  unless a zone Cache Rule explicitly caches eligible `/events` and `/events/*` GETs when
  `__Host-lvbt_session` is absent. With weekly events, D1 writes occur only when the calendar
  actually changes, keeping the site inside the Cloudflare Free plan quotas.

## Rebuild cadence

`/events` and `/events/*` reflect Google Calendar changes within five minutes without waiting for a
build. Static pages that link to events (the `/go/` event carousel, homepage, and `sitemap-0.xml`)
still refresh on the scheduled
[`.github/workflows/cron-rebuild.yml`](../../.github/workflows/cron-rebuild.yml) cadence (twice
daily) and when promoted to production.

## Failure modes the build will surface

- **Empty calendar / no upcoming events** → the loader throws and the build fails. Populate at least
  one upcoming event in GCal.
- **Event with neither join URL nor venue** → the page still builds and shows "Location to be
  announced." The structured-data audit reports a non-fatal Google eligibility note until you add a
  meeting URL or physical address.
- **Physical venue missing its address** → the structured-data audit fails. Add the full street,
  city, state and ZIP to the calendar location. A small reviewed venue catalog in
  `apps/site/src/lib/event-venues.ts` supplies the official city address for the calendar's exact
  Huntridge Park location. Full calendar addresses take precedence; unknown venues are never
  assigned a guessed address. The catalog does not change calendar titles, dates or occurrence
  identities.
- **End time missing** → currently allowed (the schema's `endDate` is optional), but downstream some
  features no longer work as expected: `.ics` falls back to a 1-hour duration and "Live now" never
  fires correctly. Always set an end time.
- **ICS fetch fails (network / Google returns an unsuccessful response)** → loader throws with the
  status. Retry the deploy; if persistent, check the calendar's "Make available to public" setting
  in GCal share settings.

## What's deliberately NOT supported

- Editing events on the website. Calendar only.
- Two-way sync. One-way: calendar → site.
- Past events deeper than what Google exports in the public ICS window. If preserving deep history
  matters later, snapshot the feed periodically and merge.
