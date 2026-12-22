# Platform secrets

Maintainers use this page to find, install or replace server-side secrets. It lists every secret the
website and the Organizing Platform use, what each one is for, and where to get it. Read it when you
set up a new deployment, rotate a key, or see a `503 service_unavailable` that names a missing
secret.

A secret is a value, such as an API key, that lets the site act on LVBT's behalf in another service.
Secrets are never committed. Runtime integration secrets are stored on the production Cloudflare
Worker and read at request time. GitHub stores only the credentials used by trusted release steps
(see the [glossary](./glossary.md#env-var)).

Choose the section for your task:

- [Set them with bootstrap](#set-them-with-bootstrap) checks and fills missing website settings.
- [Save new credentials](#save-new-credentials-before-closing-the-provider-dialog) explains how to
  preserve values shown only once.
- [Replace a secret](#replace-a-secret-on-purpose) explains rotation and which links or codes it
  invalidates.
- [Where each secret lives](#where-each-secret-lives) separates website, staff, jobs and release
  credentials.
- [The secrets](#the-secrets) lists exact names.
- [Set up each service](#set-up-each-service-from-scratch) gives service-specific steps.

Before you start, you need authorized access to the selected LVBT service and the team's approved
secret store. Match the environment and destination Worker before installing a value. IDs and public
keys identify resources; API keys and client secrets authorize actions. Keep the latter private.

## Set them with bootstrap

The website's production requirements and value-finding steps live in
[`apps/site/platform.json`](../../apps/site/platform.json). A maintainer first reads readiness:

```sh
pnpm preflight --production
```

Then, when ready to configure missing values:

```sh
pnpm bootstrap --production
```

Local `pnpm bootstrap` never configures production. A maintainer may run production bootstrap or
authorize an agent to configure or rotate named credentials on their behalf. Ordinary preview
promotion uses the already installed GitHub credentials and needs no local Cloudflare sign-in. The
production report separates live features, future features, and requirements that are only listed
because no code consumes them yet.

Website bootstrap does not install credentials on staff or jobs. Use
[the first staff production setup](staff-release-operations.md#prepare-the-first-production-baseline)
for those Workers, including the dedicated staff Google client and sending key documented below.

Credentials are entered through hidden input and never printed. IDs, domains and public keys are
visible so they can be checked. Cloudflare and GitHub cannot reveal stored credentials; setup
preserves values that already exist. A missing provider permission is reported as unknown, not as an
empty target. A shared signing key can be generated only when every target is known to be empty.
Keep an existing shared value when filling a missing target; if that value is unavailable, perform
an explicitly authorized rotation instead of creating divergent copies. Staff can use its own
signing key; it does not need the website's value.

## Save new credentials before closing the provider dialog

Before creating a credential, confirm the LVBT account, permissions, environment and every approved
destination. Have the team's approved secret store available. Providers may show a new secret only
once, and Cloudflare Workers cannot reveal an encrypted value after it is installed.

1. Save the new value directly from its creation dialog to the approved secret store. Label it with
   the service, environment and intended Workers so another authorized maintainer can find it. Keep
   the value out of source control, chat, screenshots, task descriptions and build records.
2. Install it on every approved destination while the value is available. A staff-only credential
   goes only to `lvbt-staff`; shared preview credentials go only to their approved preview Workers.
   Never expand the destinations just because another Worker uses the same setting name.
3. Inspect each Worker's saved setting names and types, then verify the sign-in or sending
   operation. Metadata confirms that a setting exists, not that its value works. Record only the
   outcome in the private operational record and remove any temporary local copy after transfer.

If a destination is missing a value, first look in the approved secret store. Do not reset a working
credential merely to copy it: resetting can break the Workers already using it. If the value was
lost, either create a separately approved credential for the missing application or authorize a
coordinated rotation across all existing consumers. Preserve working consumers until the replacement
is installed and verified.

## Replace a secret on purpose

A maintainer names the value to replace with `--rotate`:

```sh
pnpm bootstrap --production --rotate LVBT_RESEND_API_KEY
pnpm bootstrap --production --rotate LVBT_SIGN_IN_SECRET,LVBT_LINK_SIGNING_SECRET
```

Rotation replaces the named value on its declared targets. Existing sign-in codes stop working after
rotating `LVBT_SIGN_IN_SECRET`; existing email links stop working after rotating
`LVBT_LINK_SIGNING_SECRET`. When rotating `LVBT_TRANSIT_NEWS_INTAKE_SECRET`, the maintainer must
also set the same value in the Notion webhook's `Authorization: Bearer` header. Keep that external
consumer aligned before accepting a rotation as complete.

## Where each secret lives

| Target                                | What it serves                                            |
| ------------------------------------- | --------------------------------------------------------- |
| Worker `lvbt-website`                 | Production site and candidate versions                    |
| Worker `lvbt-staff`                   | Production staff sign-in and membership confirmation      |
| GitHub environment `worker-candidate` | Production Worker deployment and D1 migration credentials |
| GitHub environment `worker-preview`   | Staging upload and protected-preview verification         |
| Worker `lvbt-jobs`                    | Scheduled Discord, newsletter and volunteer email work    |

Runtime integration credentials are forbidden in the GitHub release environments. Website
credentials stay on `lvbt-website`; dedicated staff credentials stay on `lvbt-staff`; the Discord
role bot token belongs only on `lvbt-jobs`. Version uploads preserve Worker secrets without sending
their values through CI. Each environment has its own per-Worker `CLOUDFLARE_WORKERS_API_TOKEN` and
a separate `CLOUDFLARE_MIGRATIONS_API_TOKEN` for the SQL saved with the reviewed release. D1 write
access may be account-wide, so it is not added to the Worker deployment token. Only `worker-preview`
needs the Access service pair. Both environments accept only the selected branch `main`; bootstrap
detects drift and preserves existing reviewer and timer protections when applying this restriction.

Public build values remain GitHub Actions variables. The manifest checks their presence and the
release environments' account IDs against the declared Cloudflare account. It never overwrites an
existing public setting automatically. The optional Google Form fallback may remain empty because
membership uses `/join/member` by default. Retained historical candidate and production feature
flags have no current workflow consumers and are not readiness gates.

Production uses the Worker. Pages remains an emergency rollback destination and is not a mandatory
secret target for routine Worker readiness or setup. A deliberate Pages rollback must check and
configure that fallback independently; see
[the deployment pipeline](./deployment-pipeline.md#rollback).

Pull request previews run on the separate `lvbt-website-preview` Worker with separately authorized
preview credentials. Unconfigured preview API integrations answer `503` by design. Follow
[staff preview setup](../guides/set-up-staff-preview.md) for shared preview sign-in and email
credentials; the production bootstrap does not install them. Values in `apps/site/.env.local` and
`.dev.vars` stay local and are never copied to production by bootstrap.

## The secrets

The website bootstrap's source of truth is `apps/site/platform.json`. The table below mirrors its
secrets. The Discord bot token is listed separately because it belongs to the jobs Worker, not the
website.

| Secret                                     | Used for                                      | Credential | Needed       | Start here                                                                                             |
| ------------------------------------------ | --------------------------------------------- | ---------- | ------------ | ------------------------------------------------------------------------------------------------------ |
| `LVBT_RESEND_API_KEY`                      | Member sign-in, event reminders               | Yes        | Now          | <https://resend.com/domains>                                                                           |
| `LVBT_BEEHIIV_API_KEY`                     | Joining, newsletter signup, mailing list sync | Yes        | Now          | <https://www.beehiiv.com/support/article/13091918395799-how-to-access-your-publication-id-or-api-keys> |
| `LVBT_BEEHIIV_PUBLICATION_ID`              | Joining, newsletter signup, mailing list sync | No         | Now          | <https://www.beehiiv.com/support/article/13091918395799-how-to-access-your-publication-id-or-api-keys> |
| `LVBT_MEMBERSHIP_INTAKE_SECRET`            | The Google Form fallback                      | Yes        | Now          | <https://script.google.com/home>                                                                       |
| `LVBT_NOTION_API_KEY`                      | Transit news intake, press page               | Yes        | Now          | <https://www.notion.so/profile/integrations>                                                           |
| `LVBT_PRESS_DATA_SOURCE_ID`                | LVBT in the press page                        | No         | Now          | <https://www.notion.so/>                                                                               |
| `LVBT_TRANSIT_NEWS_INTAKE_SECRET`          | Transit news intake                           | Yes        | Now          | Generated by bootstrap                                                                                 |
| `LVBT_SIGN_IN_SECRET`                      | Member sign-in                                | Yes        | Now          | Generated by bootstrap                                                                                 |
| `LVBT_LINK_SIGNING_SECRET`                 | Joining (removal link), member sign-in links  | Yes        | Now          | Generated by bootstrap                                                                                 |
| `LVBT_GOOGLE_OAUTH_CLIENT_ID`              | Staff and volunteer sign-in                   | No         | Later        | <https://console.cloud.google.com/auth/clients>                                                        |
| `LVBT_GOOGLE_OAUTH_CLIENT_SECRET`          | Staff and volunteer sign-in                   | Yes        | Later        | <https://console.cloud.google.com/auth/clients>                                                        |
| `LVBT_ACCESS_TEAM_DOMAIN`                  | Staff console                                 | No         | Later        | <https://one.dash.cloudflare.com/>                                                                     |
| `LVBT_ACCESS_AUD`                          | Staff console                                 | No         | Later        | <https://one.dash.cloudflare.com/>                                                                     |
| `LVBT_INITIAL_STAFF_ADMIN_WORKSPACE_EMAIL` | One-time first staff administrator setup      | No         | During setup | Set to the president's existing Workspace email; remove after the audited bootstrap.                   |
| `LVBT_DISCORD_APPLICATION_ID`              | Discord linking and roles                     | No         | Later        | <https://discord.com/developers/teams>                                                                 |
| `LVBT_DISCORD_PUBLIC_KEY`                  | Discord link command                          | No         | Later        | <https://discord.com/developers/applications>                                                          |
| `LVBT_DISCORD_CLIENT_SECRET`               | Discord linking                               | Yes        | Later        | <https://discord.com/developers/applications>                                                          |
| `LVBT_DISCORD_GUILD_ID`                    | Discord roles                                 | No         | Later        | <https://discord.com/channels/@me>                                                                     |
| `LVBT_GOOGLE_SERVICE_ACCOUNT_KEY`          | Volunteer management                          | Yes        | Not asked    | Leave empty; see [Google service account](#google-service-account)                                     |
| `LVBT_GOOGLE_ADMIN_SUBJECT`                | Volunteer management                          | No         | Not asked    | Leave empty; see [Google service account](#google-service-account)                                     |
| `LVBT_GIVEBUTTER_API_KEY`                  | Donor support                                 | Yes        | Later        | <https://givebutter.com/dashboard>                                                                     |

**Jobs-only Discord secret.** `LVBT_DISCORD_BOT_TOKEN` lets `lvbt-jobs` update LVBT-managed roles.
It is not part of website bootstrap and must never be stored on `lvbt-website` or in a GitHub
environment. Install the approved token on the jobs Worker before its protected release, following
the
[staff and jobs setup procedure](staff-release-operations.md#prepare-the-first-production-baseline).
Keep synchronization disabled until the matching release and live provider acceptance permit it. The
`/link` registrar uses the token already installed on jobs after approved Discord synchronization
activation; it does not need a copy on the website or in a local process.

"Now", "Later" and "Not asked" are the manifest's setup categories. "Now" means production preflight
requires the value. "Later" means bootstrap can ask for it on another run. "Not asked" means
bootstrap lists it without requesting it. These labels do not prove which release is live or which
staff/jobs features passed acceptance.

The manifest still lists website Beehiiv credentials under joining. In this checkout, the join
handler saves membership and queues delivery without calling Beehiiv. Scheduled delivery needs its
own approved jobs credentials below. Do not copy production keys into a local checkout merely to try
the join form, or treat website bootstrap as setup for the jobs Worker.

Bootstrap shows the value-finding steps and offers to open the service in your browser. Review the
selected service, environment and destination before installing a value.

The sending domain `notify.lasvegasfortransit.org` uses Resend's Forge DNS layout: DNS-only CNAME
`rsend.notify` → `rsend.forge.rmta.net`, CNAME `send.notify` → `send.forge.rmta.net`, and the
provider's DKIM TXT record. The manifest follows these existing records; the former SES MX/SPF setup
instructions are obsolete for this domain.

## Set up each service from scratch

The sections below say how to create each value when the service has never been set up for LVBT.
Bootstrap shows the same steps when it asks. Where something already exists, use it: the steps say
what to look for first, so you never make a second copy. Whenever a step has you copy something,
paste it where it goes (the bootstrap prompt, a dashboard field or your browser) before you copy
anything else.

Everything LVBT owns in another service belongs to an LVBT organization, team or group, never to a
personal account, so the next maintainer can reach it. The name is "Las Vegans for Better Transit"
everywhere: the Cloudflare account (the LVBT account), the Resend and Discord teams, and the
Cloudflare One team name. Everything on Google Cloud lives in one project, **LVBT Core** (ID
`lvbt-core`), under the lasvegasfortransit.org organization; create a project with that name only if
it does not exist. Where a service offers an icon, use the square LVBT logo from the "Marketing &
Communications" shared drive in Google Drive.

Check the Cloudflare account's own name the first time you open its dashboard: press ⌘K (or Ctrl+K),
search "Account Name", and open it. If it still shows an older name (such as "Las Vegas for Better…"
— misspelled), correct it to "Las Vegans for Better Transit" and save. This is a display label only;
it changes no ID, token or URL, so fixing it never breaks anything already configured.

### Resend: sending email

`LVBT_RESEND_API_KEY` lets the site send email, such as sign-in codes and reminders, from
`notify.lasvegasfortransit.org`. It starts with `re_`.

1. Sign in at <https://resend.com/login> with your @lasvegasfortransit.org address. If you are new,
   ask a maintainer to invite you to the LVBT team. Only if LVBT has no Resend team at all, sign up
   at <https://resend.com/signup> with your @lasvegasfortransit.org address.
2. On the [Domains page](https://resend.com/domains), look for `notify.lasvegasfortransit.org`. If
   it says "Verified", skip to step 7.
3. Otherwise click **Add Domain**, type `notify.lasvegasfortransit.org`, choose the region **North
   Virginia (us-east-1)**, and click **Add**.
4. Resend lists the DNS records the domain needs (see [glossary](./glossary.md#dns)). The easiest
   way to add them is **Sign in to Cloudflare** on that page: choose the LVBT account ("Las Vegans
   for Better Transit") and approve.
5. To add them by hand, open the Cloudflare dashboard → `lasvegasfortransit.org` → DNS → Records,
   and add one record at a time: click **Add record**, choose the type, copy the record's name from
   Resend and paste it into the Name box, then copy its content (or mail server) and paste it into
   the matching box, set TTL "Auto" and Proxy status "DNS only", and click **Save** before starting
   the next record. Use each name exactly as Resend shows it; Cloudflare adds
   `.lasvegasfortransit.org` by itself. For this domain's Forge setup, use the DNS-only CNAME
   records `rsend.notify` → `rsend.forge.rmta.net` and `send.notify` → `send.forge.rmta.net`, plus
   the provider's DKIM TXT value. Confirm the records against the existing domain and
   `apps/site/platform.json`. Do not add the older Amazon SES MX/SPF records to this setup. See
   [email authentication](./glossary.md#email-auth) for what these records do.
6. Resend also recommends a DMARC record, a TXT record with `v=DMARC1; p=none;`. If Cloudflare
   already lists a TXT record named `_dmarc`, keep it and skip this one: it covers the `notify`
   subdomain too. Otherwise add it with the name Resend shows. Then click **Verify DNS Records** and
   wait for "Verified". That usually takes minutes; DNS can take up to 72 hours, and you can skip
   the key and come back.
7. For the website, open <https://resend.com/api-keys>, select **Create API Key**, name it
   `LVBT website`, choose **Sending access** and the domain `notify.lasvegasfortransit.org`, and
   select **Add**.
   [Save the new credential](#save-new-credentials-before-closing-the-provider-dialog) and supply it
   at the website bootstrap prompt; Resend shows it only once.

#### Staff email key

The production staff portal uses its own sending key. Before creating one, obtain authorization for
the LVBT Resend organization, the sending domain and installation only on `lvbt-staff`. The domain
must already be verified using the steps above.

1. Open <https://resend.com/api-keys> in the **Las Vegans for Better Transit** organization. Check
   whether the approved `LVBT staff production` key already exists and is available in the secret
   store. Reuse it when available; a masked key in the dashboard cannot be copied back out.
2. If a new key is authorized, select **Create API Key**. In **Add API Key**, enter the name
   `LVBT staff production`, choose **Sending access**, and select only
   `notify.lasvegasfortransit.org` under **Domain**. Review these choices before selecting **Add**.
3. [Save the revealed key](#save-new-credentials-before-closing-the-provider-dialog), then install
   it as `LVBT_RESEND_API_KEY` only on `lvbt-staff`, following
   [production staff setup](staff-release-operations.md#prepare-the-first-production-baseline).
4. Confirm the setting is encrypted on staff and complete an approved real staff confirmation-code
   delivery. If delivery fails, check the selected Resend organization, key permission, verified
   sending domain and installed destination before considering replacement. A successful save alone
   does not prove delivery.

#### Jobs email key

`lvbt-jobs` uses the key to try failed volunteer emails again and to send leads their late-reply
summary. The rest of the jobs Worker runs without it. Once its installation is authorized, install
the approved `LVBT staff production` key as `LVBT_RESEND_API_KEY` on `lvbt-jobs`, following the same
[production setup](staff-release-operations.md#prepare-the-first-production-baseline). Confirm it
with a real late-reply summary or a retried email. Do not install it on `lvbt-jobs-preview`.

### Beehiiv, Apps Script and Notion

These already exist for LVBT, so you copy values rather than create anything.

- `LVBT_BEEHIIV_API_KEY` and `LVBT_BEEHIIV_PUBLICATION_ID` come from the Beehiiv workspace's API
  page. Create a key named `LVBT website`; the publication ID starts with `pub_`.
- `LVBT_MEMBERSHIP_INTAKE_SECRET` must be the value the Google Form's Apps Script already uses (see
  [glossary](./glossary.md#apps-script)). Copy it from the script's Project Settings → Script
  Properties. Never make up a new one or copy the random value in your own `apps/site/.env.local`;
  the form would stop working.
- `LVBT_NOTION_API_KEY` is the existing shared token for press and transit-news integrations.
  Membership intake does not use it or `LVBT_NOTION_DATA_SOURCE_ID`. The latter may remain available
  privately for an authorized historical source export; production bootstrap no longer requests it.
  Do not revoke the shared key when retiring membership intake. Follow the
  [retirement procedure](./membership-intake.md#staff-follow-up-in-notion) to preserve other
  consumers.

#### Scheduled newsletter credentials

The jobs Worker needs its own approved Beehiiv configuration. Website bootstrap does not install
these credentials on jobs. Production uses `lvbt-jobs` and LVBT Updates. Hosted preview uses
`lvbt-jobs-preview` with no live Beehiiv key and a blank selected publication; ordinary tests use
isolated local fixtures. Follow
[Scheduled newsletter processing](staff-newsletter-operations.md#scheduled-newsletter-processing)
for setup, callback reachability, verification, and recovery before enabling synchronization.

| Jobs setting                             | Storage         | Purpose                                                    |
| ---------------------------------------- | --------------- | ---------------------------------------------------------- |
| `LVBT_BEEHIIV_API_KEY`                   | Secret          | Read and update the selected publication's subscriptions.  |
| `LVBT_BEEHIIV_WEBHOOK_SECRET`            | Optional secret | Authenticate signed callbacks; not required on Free.       |
| `LVBT_NEWSLETTER_INTENT_KEY`             | Secret          | Encrypt queued addresses and recover interrupted creation. |
| `LVBT_BEEHIIV_PUBLICATION_ID`            | Source variable | Select this environment's publication.                     |
| `LVBT_BEEHIIV_PRODUCTION_PUBLICATION_ID` | Source variable | Prevent preview from using production.                     |
| `LVBT_BEEHIIV_SYNC_ENABLED`              | Source variable | Explicitly enable scheduled processing and signed intake.  |

The webhook and intent keys belong only on jobs. The website forwards signed callback bytes through
its environment's private jobs binding. Keep all credential values out of GitHub release
environments, build logs, and task descriptions. Retain the intent key until pending encrypted work
is consumed or explicitly resolved; changing it does not re-encrypt stored work. A missing or
malformed webhook secret closes signed intake. API polling, outgoing requests, and processing of
already authenticated saved events remain available with the required API and encryption settings.
Keep newsletter work disabled until the Free-plan status handling, staff review and provider
acceptance requirements pass; an API credential alone does not establish launch readiness.

### Random signing keys

`LVBT_TRANSIT_NEWS_INTAKE_SECRET`, `LVBT_SIGN_IN_SECRET` and `LVBT_LINK_SIGNING_SECRET` are random
values website bootstrap makes for you the first time, when no declared target has them yet. If a
shared target is missing a value, retrieve the existing approved value from the secret store.
Cloudflare and GitHub cannot reveal it. If it is unavailable, authorize a coordinated rotation
before running `pnpm bootstrap --production --rotate <NAME>` for the website's declared targets. For
the transit news secret, bootstrap offers to show the new value once so you can save it and set the
Notion automation's `Authorization: Bearer` header. A new sign-in secret means anyone waiting for a
code asks for a new one; a new link-signing secret means links already sent by email stop working.

Staff sessions and confirmation cookies are scoped to the staff hostname. Provision an independent
`LVBT_SIGN_IN_SECRET` on `lvbt-staff` when it has no approved value; preserve the website's working
key and member sessions. Website bootstrap does not provision this staff key. Follow
[production staff setup](staff-release-operations.md#prepare-the-first-production-baseline).

### Google sign-in for the website

`LVBT_GOOGLE_OAUTH_CLIENT_ID` and `LVBT_GOOGLE_OAUTH_CLIENT_SECRET` are for the website's own "Sign
in with Google" button. The button is hidden until both values are configured. Production sign-in
still needs provider verification.

1. Open <https://console.cloud.google.com/?project=lvbt-core> signed in with an LVBT Workspace admin
   account, and check that the project picker at the top says **LVBT Core**. Only if that project
   does not exist, click **New project**, name it `LVBT Core`, keep the organization
   lasvegasfortransit.org, and click **Create**. Dismiss any "Start your Free Trial" banner: none of
   this needs billing.
2. Open <https://console.cloud.google.com/auth/overview?project=lvbt-core>. If the Clients page says
   "Google Auth Platform not configured yet", click **Get started** and complete the four steps:
   **App Information** — App name `Las Vegans for Better Transit`, User support email
   `tech@lasvegasfortransit.org` (a shared LVBT address, never a person's), then **Next**;
   **Audience** — **Internal**, then **Next**; **Contact Information** —
   `tech@lasvegasfortransit.org`, then **Next**; **Finish** — tick the box agreeing to the Google
   API Services: User Data Policy, click **Continue**, then **Create**. Optional: under
   **Branding**, upload the square LVBT logo from the "Marketing & Communications" shared drive as
   the App logo. Then open **Clients** again. "Internal" means only lasvegasfortransit.org accounts
   can sign in — every Google sign-in in this project is for the team, members sign in with emailed
   codes instead — so Google needs no verification of the app, and personal Gmail addresses are
   blocked. It can change later under Audience → "Make external" if members ever get Google sign-in.
3. Open <https://console.cloud.google.com/auth/branding?project=lvbt-core>. If **App logo** is
   empty, upload the square LVBT logo (a square image under 1 MB; 120 by 120 pixels shows best). Set
   **Application home page** to `https://lasvegasfortransit.org`. Leave the privacy policy and terms
   of service links empty; Google requires them only for public apps. Under **Authorized domains**,
   click **Add domain** and enter `lasvegasfortransit.org` if it is not listed, because Google
   accepts sign-in addresses only on these domains. Click **Save**.
4. Skip the **Audience** and **Data Access** pages. Signing in uses only the basic email, profile
   and openid permissions, which need no setup.
5. Open <https://console.cloud.google.com/auth/clients?project=lvbt-core>. Select the approved
   website client for the environment. Preserve the production website's existing client and
   callback, `https://lasvegasfortransit.org/sign-in/google/callback`. Production staff uses a
   [dedicated client](#google-sign-in-for-the-staff-portal); do not add its callback to the website
   client as a setup shortcut. For preview, use the approved shared preview client with
   `https://preview.lasvegasfortransit.org/sign-in/google/callback` and
   `https://staff-preview.lasvegasfortransit.org/sign-in/google/callback`. Create a missing client
   only with authorization: choose **Web application** and name it for that environment. Leave
   **Authorized JavaScript origins** empty; sign-in runs on the server. Save and inspect the exact
   callback list before installing credentials. Do not remove existing working callbacks as part of
   an inventory check or add temporary preview addresses.
6. Copy the Client ID (it ends with `.apps.googleusercontent.com`) and paste it at the
   `LVBT_GOOGLE_OAUTH_CLIENT_ID` prompt.
7. At the next prompt, `LVBT_GOOGLE_OAUTH_CLIENT_SECRET`, use the existing client secret from the
   approved secret store or transfer the newly authorized secret directly from its creation dialog.
   [Save a newly created value](#save-new-credentials-before-closing-the-provider-dialog) before
   closing the dialog. A missing visible secret is not permission to add or reset one. If a shared
   preview replacement is authorized, install it on both approved preview Workers before retiring
   the old value. Preview installation uses the staff preview guide; production website installation
   uses the authorized website bootstrap.

### Google sign-in for the staff portal

Only staff deployments selecting `LVBT_STAFF_AUTH_MODE=google` use these OAuth credentials. The
current Access-mode deployments reuse their gateway identity and do not require this client for
staff sign-in. See [Configure staff authentication](../guides/configure-staff-authentication.md)
before provisioning or changing a mode.

The direct Google staff path has a dedicated client so its credentials and callback can be managed
independently of the website. Before starting, you need an authorized LVBT Workspace administrator,
access to **LVBT Core** (`lvbt-core`), the approved secret store and permission to create
credentials for `lvbt-staff`. The existing project's audience must be **Internal**. Use only the
basic `openid`, `email` and `profile` permissions; Google Directory administration is separate.

1. Open <https://console.cloud.google.com/auth/clients?project=lvbt-core> and confirm **LVBT Core**
   in the project picker. Inspect the approved **LVBT staff production** Web application first. If
   it exists and its secret is available in the secret store, reuse it. Do not change the website,
   preview or Cloudflare Access clients. Complete an account-owner passkey check if Google asks.
2. If the staff client is missing and creation is authorized, select **Create client**. Set
   **Application type** to **Web application** and **Name** to `LVBT staff production`.
3. Leave **Authorized JavaScript origins** empty. Under **Authorized redirect URIs**, select **Add
   URI** and enter only `https://staff.lasvegasfortransit.org/sign-in/google/callback`. Review the
   name, application type and sole redirect, then select **Create**.
4. [Save the new credentials](#save-new-credentials-before-closing-the-provider-dialog) while the
   dialog is open. Install the Client ID as `LVBT_GOOGLE_OAUTH_CLIENT_ID` and the matching client
   secret as `LVBT_GOOGLE_OAUTH_CLIENT_SECRET` only on `lvbt-staff`, following
   [production staff setup](staff-release-operations.md#prepare-the-first-production-baseline).
   Website bootstrap does not install either value on staff.
5. Reopen the saved client and confirm its sole redirect exactly matches the address above. Inspect
   the encrypted staff setting names, then complete real Google sign-in, membership confirmation and
   staff access through the protected hostname. Keep the website and preview credentials unchanged.

If Google reports `redirect_uri_mismatch`, compare the staff client's saved redirect with the exact
staff hostname and callback path; do not add arbitrary callbacks. If the client secret was lost,
check the approved secret store before requesting a replacement. A stored Worker secret cannot be
exported, and replacing another application's working client will not recover the missing value.

### Cloudflare One: the Access team domain

`LVBT_ACCESS_TEAM_DOMAIN` is the address Cloudflare Access signs people in at (see
[glossary](./glossary.md#cloudflare-access)). For LVBT it is `lvbt.cloudflareaccess.com`. Cloudflare
One (formerly Zero Trust) is already set up for the LVBT account, so you only copy it: open
<https://one.dash.cloudflare.com/>, choose the LVBT account ("Las Vegans for Better Transit"), and
on **Overview → Account details** copy **Team domain**. Next to it, **Team name** ("Las Vegans for
Better Transit") is only a label and is not this value.

Do not change the team domain. Changing it breaks Access sign-in and the Google sign-in for Access
until every copy of this value and the Google OAuth client's origin and redirect address are updated
to match.

Only if Cloudflare ever asks you to set up Cloudflare One from scratch: type `lvbt` as the team
domain, type `Las Vegans for Better Transit` if it asks for a team name, and choose the Zero Trust
Free plan. It asks for payment details but does not charge for the Free plan.

### The staff console: Google Group, Google sign-in and the Access application

`LVBT_ACCESS_AUD` tells the staff console which Cloudflare Access application guards it, so it
accepts only that application's sign-ins. The manifest classifies this website setting as a later
requirement. That classification does not establish the staff deployment's current state. Staff has
its own required Access audience; check the selected staff environment before changing it. The value
only exists once the Access application in part 4 is created. That takes about 20 minutes and needs
a Google Workspace super admin. Do the parts in order; each needs the one before it. After showing
these steps, bootstrap asks once whether part 1 is done and remembers a "yes".

The manifest still contains older bootstrap prompt text naming `staff@lasvegasfortransit.org`. That
prompt does not replace the dedicated `console-users@lasvegasfortransit.org` group required by the
staff setup and configuration checks. Use the exact group below for the staff portal. Correcting
that manifest text requires a separate configuration change; this reference does not authorize a
broader Access policy.

**Part 1, the Console users Google Group.** Cloudflare Access uses the dedicated
`console-users@lasvegasfortransit.org` group for approved portal users. Each person must already be
an LVBT member with an LVBT Workspace account. This group grants entry, not administrator rights.

1. At <https://admin.google.com>, go to Directory → Groups and open **Console users**.
2. Check it before relying on it: Members should be the LVBT team only, all @lasvegasfortransit.org,
   nobody who should not see member data. Under **Access settings**, **Who can join the group**
   should be **Only invited users**, and **Allow members outside your organization** should be off.
   Add yourself if you are not already a member, so **Test** can show the group later.
3. If the group does not exist: click **Create group**. Group name `Console users`, Group email
   `console-users`, Description `Approved LVBT staff portal users`. Create it, then add members the
   same way.

To add someone later, come back to the group's **Members** page and click **Add members**. To remove
someone, point to them in the list and click **Remove**, or tick them and click **Remove members**.

**Part 2, let Google trust LVBT's own sign-in apps.** Still in <https://admin.google.com>, go to
Security → Access and data control → API controls. Under **Settings**, tick **Trust internal apps**
and click **Save**. Without it, Google can refuse the Cloudflare sign-in.

**Part 3, a Google sign-in client for Cloudflare.**

1. Open <https://console.cloud.google.com/apis/library/admin.googleapis.com?project=lvbt-core> and
   click **Enable** if it does not already say "API Enabled". Cloudflare uses this Admin SDK API to
   read group membership.
2. In another tab, open Cloudflare One → Integrations → Identity providers — not **Cloud & SaaS**
   just above it: that is a different feature that asks for a service account, so leave it alone.
   (Press ⌘K or Ctrl+K and search "Identity providers" if the sidebar hides it.) If "Google
   Workspace" is already listed, skip to step 5. Otherwise click **Add new identity provider**, then
   **Google Workspace**. Name: `Google Workspace`. Keep this tab open; it shows the callback URL the
   Google client uses next.
3. In the Google Cloud tab, open <https://console.cloud.google.com/auth/clients?project=lvbt-core>
   and click **Create client**. Application type **Web application**, Name `Cloudflare Access`.
   Under **Authorized JavaScript origins**, click **Add URI** and enter
   `https://lvbt.cloudflareaccess.com`. Under **Authorized redirect URIs**, click **Add URI** and
   enter `https://lvbt.cloudflareaccess.com/cdn-cgi/access/callback`. Click **Create**. Leave the
   dialog showing the Client ID and Client secret open.
4. Back on the Cloudflare tab, copy the Client ID from the Google dialog and paste it into **Client
   ID** (an older Cloudflare UI calls this **App ID**). Then copy the Client secret and paste it
   into **Client secret**. Google Workspace domain: `lasvegasfortransit.org`. Leave **Proof Key for
   Code Exchange (PKCE)** on. Leave **Enable SCIM** off, along with **Enable user deprovisioning**
   and **Remove user seat on deprovision**, and leave the SCIM identity update behavior as "No
   action" — Google Workspace only sends SCIM to a handful of apps in its own catalog, and
   Cloudflare does not document SCIM support for Google Workspace at all; Access re-checks group
   membership every sign-in instead. Leave the email claim and OIDC Claims fields empty. Click
   **Save** (allow the Google prompt with your LVBT admin account if it asks).
5. Click **Test** next to Google Workspace. It should show your LVBT address and list
   `console-users@lasvegasfortransit.org` among your groups. If the group is missing, re-check part
   1 and the Admin SDK API in step 1.

**Part 4, the application.**

Choose the environment before editing an application:

| Environment | Application name     | Exact public hostname                  | Subdomain       |
| ----------- | -------------------- | -------------------------------------- | --------------- |
| Production  | `LVBT staff console` | `staff.lasvegasfortransit.org`         | `staff`         |
| Preview     | `LVBT staff preview` | `staff-preview.lasvegasfortransit.org` | `staff-preview` |

Each application has its own audience identifier. Preview setup edits only the preview application.

1. In Cloudflare One, open Access controls → Applications. Find the selected application by both
   name and exact hostname. If it exists, open **Configure** and review every setting below before
   saving; do not create a duplicate. Never select the production application to configure preview.
2. Otherwise click **Create new application** at the top right. An account with no applications yet
   shows only a prerequisites list, which parts 1 to 3 have now done. In the dialog, choose
   **Self-hosted and private**, then the **Public DNS** tab (not "Private destinations"), then
   **Continue with Self-hosted and private**.
3. Under **Destinations**, the Subdomain box starts empty — leave it empty and the application puts
   all of lasvegasfortransit.org behind Google sign-in, not just the staff console. Fill in one
   public hostname: the selected subdomain from the table, domain `lasvegasfortransit.org`, path
   empty, and add no other destination (**Add private hostname**, **Add private IP** and **Add
   Workers** all stay unused). If lasvegasfortransit.org is not in the domain list, you are in the
   wrong Cloudflare account; switch to the LVBT account and start part 4 again. Leave **Allow access
   through browser-based RDP, SSH, or VNC sessions** off.
4. Under **Access policies**, click **Create new policy**. Policy Name `LVBT staff` (any clear name
   is fine), Action **Allow**, Policy session duration **Same as application session duration**.
   Include: **Google Groups** = `console-users@lasvegasfortransit.org`. Click **+ Add require
   (AND)** and add **Emails ending in** = `@lasvegasfortransit.org`, as a second check. Leave
   **Override global multi-factor authentication settings (MFA)** and **Just-in-time access** off —
   2-Step Verification belongs in Google (part 1's group), not here. Save the policy. If **Google
   Groups** is not offered, part 3 is not finished.
5. Skip **Policy tester**.
6. Under **Authentication** (Identity tab), turn off **Accept all available identity providers**,
   choose **Google Workspace** in **Choose available identity providers**, and turn on **Apply
   instant authentication**. Leave **Authenticate with Cloudflare One Client** off.
7. Skip **Preview**. Under **Details**, use the selected application name and set Session Duration
   to **12 hours**. Click **Create**, or **Save** when editing an existing application.
8. Open the application's **Configure** page, then **Additional settings** → **Cookie settings**,
   and turn on **Enable Binding Cookie**. Leave **HTTP Only** on and **SameSite** set to **Lax**.
9. Still under **Additional settings**, copy **Application Audience (AUD) Tag**, a long string of
   letters and numbers, and paste it at the bootstrap prompt. It is not secret — every Access token
   carries it — which is why bootstrap shows it back.

Enforce MFA in Google, not Cloudflare: in the Google Admin console, go to Security → Authentication
→ 2-step verification, tick **Allow users to turn on 2-Step Verification**, and set **Enforcement**
to **On** (the whole organization, or at least Staff), with a short enrollment period. Passkeys or
security keys are the strongest option. Do not add a Cloudflare "Authentication method" MFA rule to
the policy above: Google does not reliably send that signal, and it can lock everyone out.

To remove someone's access, remove them from Staff or suspend their account; that takes effect by
their next sign-in, at most 12 hours. To cut them off immediately, also go to Cloudflare One → Team
& Resources → Users and revoke their session.

### Discord

Member account linking uses `LVBT_DISCORD_APPLICATION_ID` and `LVBT_DISCORD_CLIENT_SECRET`. Leaving
either unset keeps Discord joining unavailable. The website also requires its `LVBT_DISCORD_JOBS`
service binding (a private connection to the jobs Worker): `lvbt-jobs` in production and
`lvbt-jobs-preview` in preview. Both apps must use the same database within their environment.
Members authorize `identify guilds.join`, so the platform can verify their account and add them to
LVBT's server. Access and refresh tokens are never stored or logged. Register both
`https://lasvegasfortransit.org/account/discord/callback` and
`https://preview.lasvegasfortransit.org/account/discord/callback` before testing the respective
deployment. Production secrets are configured by a maintainer through bootstrap.

Discord joining is optional, but the website encourages it everywhere a new member lands. The join
confirmation page, the welcome email, the account page and the server's `/link` command all send
members to `/account/discord/`. That page says, before anyone connects, that LVBT adds the Member
role and committee channels automatically and keeps them current. A bare server invite joins the
server without roles, so none of these places link to one. Role assignment needs no member-facing
setup. After a successful connection the member lands on `/account/discord/connected/`. It shows the
verified Discord account, the access LVBT keeps in sync (the Member role and each committee with a
configured Discord role), and a button that opens the server. The page does not repeat Discord's own
server onboarding; it says Discord walks first-time visitors through it. The server button uses the
site's `LVBT_DISCORD_GUILD_ID` and falls back to `PUBLIC_LVBT_DISCORD` when that is unset.

Other pages can send a member to connect and get them back afterwards with
`/account/discord/?next=<same-site path>`. The path is kept for 15 minutes in a host-only cookie,
and the confirmation page then offers **Return to where you left off**. Paths outside this site and
account pages are ignored.

If the server requires its rules to be accepted, the page asks the member to open Discord and accept
them. A failed join offers another attempt and preserves the verified account link. Joining sends no
role list to Discord; the jobs runner applies the member role and every current committee role
afterward, leaving unrelated roles alone. A linked account alone does not prove those roles were
granted.

The bot token, server ID and public key remain separate setup for role synchronization and commands.
The `/link` interaction endpoint and guild-only registration command now exist in the site code.
They still need the Discord app setup, a deployed endpoint, and live server acceptance. The
scheduled role runner also needs deployment and live acceptance. The app is called **LVBT Bot**, and
it must belong to the LVBT team: an app on a "Personal" team belongs to one account, and nobody else
can manage it after that person leaves.

#### Register the `/link` command

After the approved jobs release enables Discord synchronization, the scheduled worker registers
`/link` using its existing jobs-only bot token. It lists the configured guild's commands, creates or
updates only the `link` chat-input command, and reads the stored definition before marking it
complete. The command text remains “Confirm your LVBT membership on the website.” Other commands and
other guilds are preserved.

Completion is saved for the application, guild and command definition, so normal scheduled runs and
Worker restarts do not repeat registration. Failed or interrupted attempts wait at least 30 minutes;
a longer Discord rate limit is honored across restarts. Registration failure does not stop other
membership work. The `discord_commands` scheduled log reports `complete`, `idle`, `paused` or
`failed`; `idle` can mean completed, waiting to retry, or another attempt holds the lease. It is not
provider acceptance.

For an explicitly authorized manual registration or repair, the one-time CLI remains available. If
the application ID, guild ID and bot token are already supplied to that process from the approved
secret store, run from the repository root:

```sh
pnpm --dir apps/site discord:register-link
```

The script lists commands for the configured LVBT server, then creates `/link` there or updates that
one command if it already exists, then confirms it with a read. An already matching definition needs
no write. It does not touch commands in other servers or replace the guild's other commands. Keep
the bot token out of committed files and shell command text.

In the Developer Portal, set **Interactions Endpoint URL** to
`https://lasvegasfortransit.org/platform/discord/interactions` after the site release containing the
endpoint is deployed. Test both a linked and an unlinked member in the LVBT server before
considering the command ready for staff or members.

#### Scheduled Discord configuration

The jobs Worker (`lvbt-jobs`) updates roles, while the staff Worker (`lvbt-staff`) matches actual
provider observations to show confirmations. Each has a separate preview environment. Their public
vars are documented in `DISCORD_RUNTIME_CONFIG` in
`packages/platform-integrations/src/worker-runtime-config.ts`:

| Variable                           | Purpose and value                                                                                                       |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `LVBT_DEPLOYMENT_ENV`              | `production` or `preview`, matching the deployed environment.                                                           |
| `LVBT_DISCORD_SYNC_ENABLED`        | Defaults to `false`. Enable isolated preview after maintainer setup; production follows live acceptance.                |
| `LVBT_DISCORD_APPLICATION_ID`      | The existing LVBT application ID from General Information in the Developer Portal.                                      |
| `LVBT_DISCORD_GUILD_ID`            | The server this deployment may update; copy its server ID in Discord Developer Mode.                                    |
| `LVBT_DISCORD_PRODUCTION_GUILD_ID` | The real LVBT server ID in both environments. Preview rejects this server as its active target.                         |
| `LVBT_DISCORD_MEMBER_ROLE_ID`      | The intended server's Member role ID, copied in Developer Mode; it must be below the bot role and cannot be `everyone`. |

Only jobs receives `LVBT_DISCORD_BOT_TOKEN`. Staff receives these public values and no bot token.
The existing website bootstrap does not provision jobs or staff, so its readiness report cannot
prove these Workers are ready. Follow the
[staff portal operations guide](staff-portal-operations.md) for setup prerequisites and the
protected release procedure. The `release.previewOnly` hold blocks production changes until a
separately reviewed launch change and acceptance. An empty or mismatched configuration performs no
scheduled role changes and renders no confirmed staff role status. Never point preview at the
production server or membership database.

**The team.**

1. Open <https://discord.com/developers/teams> (the **Teams** link at the top right of the Developer
   Portal). Discord requires two-factor authentication on your account to create or join a team.
2. If **Las Vegans for Better Transit** is under "My Teams", you are in the team. If it exists but
   you are not in it, ask its owner or an admin to invite you from the team's page. If there is no
   team at all, click **New Team**, name it `Las Vegans for Better Transit`, and click **Create**.
3. Give the team the LVBT logo if its page offers an icon: the square LVBT logo from the "Marketing
   & Communications" shared drive, a PNG at least 512 by 512 pixels.
4. Every member of a team has admin rights over the team's apps, so add only trusted maintainers.
   Discord's team roles are Admin, Developer and Read-only; invite fellow maintainers as **Admin**.
   Only the team's one owner can delete the team or its apps.

**The app.**

1. Open <https://discord.com/developers/applications>. If an **LVBT Bot** app is listed under the
   team, open it and skip to step 4.
2. If LVBT's app sits on someone's Personal team, move it instead of making a second one: that
   person opens it and clicks **Transfer App to Team** at the bottom of **General Information**.
   This cannot be undone.
3. Otherwise click **+ Create** at the top, then **Create blank app** (ignore the game and bot
   templates). Name `LVBT Bot`; Team **Las Vegans for Better Transit**, not "Personal"; tick the box
   agreeing to the Discord Developer Terms of Service and Developer Policy; click **Create**.
4. On **General Information**, under **App Icon**, upload the square LVBT logo and click **Save
   Changes**. Discord shows this icon on the bot and on the "Connect Discord" screen. Copy the
   **Application ID** and paste it at the `LVBT_DISCORD_APPLICATION_ID` prompt. At the next prompt,
   copy the **Public Key** from the same page and paste it. Neither is secret; bootstrap stores them
   with the others.
5. Open **OAuth2**. Leave **Public Client** off: it is for apps without a server, such as phone
   apps, that cannot keep a secret. Under **Redirects**, click **Add Redirect**, enter
   `https://lasvegasfortransit.org/account/discord/callback`, and click **Save Changes**. Also
   register `https://preview.lasvegasfortransit.org/account/discord/callback` for the isolated
   preview. Use the existing **Client Secret** from the team's approved secret store at the
   `LVBT_DISCORD_CLIENT_SECRET` prompt. Do not reset a working client. A necessary replacement must
   be coordinated by a maintainer across every affected deployment.

**The bot.**

1. Open **Bot**. Icon: the square LVBT logo (1024 by 1024, PNG). Banner is optional: the 680 by 240
   LVBT banner if the drive has one. Username: `LVBT Bot`.
2. Under **Authorization Flow**, turn **Public Bot** off, so only the team can add the bot to a
   server. Leave **Requires OAuth2 Code Grant** and **Private Channel Obfuscation** off.
3. Enable **Server Members Intent**. The roster scan lists server members to flag unlinked accounts
   for staff review. It leaves their roles alone. This intent is required for Discord's List Guild
   Members endpoint even when the bot has no persistent Gateway connection. See Discord's
   [guild API reference](https://docs.discord.com/developers/resources/guild#list-guild-members).
4. The **Bot Permissions** box further down is only a calculator; leave it. **App Verification** on
   the left only matters once a bot is in 100 or more servers; ignore it.
5. Open **Installation**. Under installation contexts, keep only **Guild Install**. Under its
   default install settings, add the scopes `bot` and `applications.commands` and the permission
   **Manage Roles** and **Create Invite**, and save. Discord requires Create Invite to add a member
   using their authorization; Manage Roles lets the jobs runner apply LVBT's managed roles.
6. Copy the install link on that page and paste it into your browser's address bar, choose the LVBT
   server, and click **Authorize**. You need the "Manage Server" permission in that server.
7. In Discord, open the LVBT server's **Server Settings → Roles** and drag the **LVBT Bot** role
   above every role the website gives out. A bot can only give roles below its own.
8. Reuse the existing bot token from the approved team secret store. Do not reset a working token. A
   maintainer must coordinate any necessary replacement across affected deployments. The scheduled
   jobs Worker requires this credential through its release setup, which the website bootstrap does
   not yet provide.

**The server ID.** In the Discord app, open User Settings (the gear by your name) → Advanced and
turn on **Developer Mode**. Right-click the LVBT server icon, click **Copy Server ID**, and paste it
at the `LVBT_DISCORD_GUILD_ID` prompt.

The client secret and the bot token are the two real secrets here. Resetting either later makes the
old one stop working. Store a replacement client secret with
`pnpm bootstrap --production --rotate LVBT_DISCORD_CLIENT_SECRET`. The bot token belongs only to
`lvbt-jobs`; never rotate or store it through the website bootstrap.

### Google service account

`LVBT_GOOGLE_SERVICE_ACCOUNT_KEY` and `LVBT_GOOGLE_ADMIN_SUBJECT` were reserved for volunteer
management. Local Google Group reconciliation now exists, but its hosted runner and token source are
not wired; nothing reads these two values, so leave both empty. Bootstrap lists them under "Not
asked for" and never asks for them.

Do not create a service account key for them, and do not turn off the "Disable service account key
creation" organization policy (`iam.disableServiceAccountKeyCreation`) to make one. Google turns
that policy on by default for new organizations, because a key file works like a password that never
expires: anyone who gets a copy could manage all of LVBT's Workspace users and groups.

The historical GitHub Actions federation route in the
[platform decision record](../explanation/decisions/organizing-platform.md#8-secrets-live-in-cloudflare-and-are-never-committed)
does not establish a deployable identity for the private jobs Worker. Hosted dispatch and the token
source remain unwired. The existing `lvbt-website-admin@lvbt-core.iam.gserviceaccount.com` ("LVBT
Website Admin") in project `lvbt-core` does not by itself establish jobs signing authority or
Workspace delegation. Continue approved manual account and group administration at
<https://admin.google.com> until the runtime and provider checks are complete.

`LVBT_GOOGLE_ADMIN_SUBJECT` is a deprecated configuration placeholder, not a functioning runner
setting; leave it empty. Any setup must separately authorize the exact matching private jobs
principal, environment and audience, permission for Google to sign short-lived tokens, dedicated
delegated Workspace administrator and scope set. Historical delegated-account choices are not that
approval. The adapter needs Directory user-read, group-read and group-membership scopes for its data
operations; those API requirements are not an approved delegation grant. A dedicated organization
account does not itself restrict access to mail or files: the granted scopes and administrator
privileges define that boundary.

Follow
[the read-only Google setup inspection](staff-account-integrations.md#inspect-google-setup-without-granting-access)
to check the existing service account, identity trust, and Workspace delegation without granting
permissions. Google sign-in succeeding does not prove group automation is configured.

### Givebutter

`LVBT_GIVEBUTTER_API_KEY` lets the site read donations so staff can see giving next to everything
else. Donor support is not built yet, so it is fine to skip. Sign in to Givebutter as an Admin of
the LVBT account, go to Settings → Integrations → API Keys, click **Create New API Key**, name it
`LVBT website`, then copy the key and paste it at the prompt. It is shown only once.
