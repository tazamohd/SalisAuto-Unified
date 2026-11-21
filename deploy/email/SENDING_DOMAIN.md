# Sending domain and transactional delivery — operator checklist (MVP-20)

**What this is.** The sequence an authorised operator follows to put transactional email into service for a real
domain, and the evidence to capture while doing it. It covers the five things a deployment needs before the first
invite, password reset or approval link can be trusted:

1. a sending domain the relay is authorised to send for;
2. SPF, DKIM and DMARC published for that domain;
3. a configured SMTP transport with TLS;
4. the public origin every link is built on, and an approval-link URL;
5. proof that each flow reaches a real mailbox, and that a refusal is recorded rather than swallowed.

**What this is not.** It is not a claim that any of it has been done. No agent may verify a real domain, publish a
DNS record, approve a relay account or read a mailbox. This file is the procedure; the tables at the end are the
record, and they stay blank until the operator fills them.

**Status of the code in this repository.** The transport, the bilingual templates, the ledger and the boot guards
are built and tested against a local SMTP mock (`server/tests/provider-mocks.ts`). The pre-flight is
`tools/email/sending-domain-check.mjs`. What remains is entirely outside the repository: a domain, a relay account,
DNS control and a mailbox.

---

## 0. Before you start

| You need | Why | What to do if you do not have it |
| --- | --- | --- |
| Write access to the DNS zone of the sending domain | SPF, DKIM and DMARC are TXT records | Stop here. Nothing works without it; do not use a free mailbox domain as `EMAIL_FROM` |
| A transactional relay account (any SMTP relay) | The server speaks SMTP, not a provider API | Choose one. The code is provider-neutral, so this is a commercial decision [D] |
| The relay's **own** documentation for this domain: its SPF `include:` and its DKIM selector | Guessing either one produces a record that looks right and fails authentication | Read them in the relay's dashboard, for the domain you are about to verify |
| A mailbox you can open, on a domain you control | Delivery evidence | Use a shared ops mailbox, not a personal one |
| The deployment's public web origin | Reset and invite links point at it | [D] the owner names it; it is the app the customer signs in to |

Two origins are involved and they are different values:

- `APP_PUBLIC_URL` — the web app. Links become `<APP_PUBLIC_URL>/reset-password?token=…` and
  `<APP_PUBLIC_URL>/invite-acceptance?token=…`. A base path is allowed (`https://app.example.sa/portal/`); a query
  string or a fragment is refused at boot, because the `?token=` the server appends would be swallowed.
- `APPROVAL_LINK_URL_BASE` — the full public URL of the estimate approval screen. The server appends `?token=…`
  directly, so this value already includes the screen's path
  (`https://app.example.sa/estimate-approval`).

Both are validated at boot. In production, `APP_PUBLIC_URL` must be `https:` on a public host and
`APPROVAL_LINK_URL_BASE` must not be the development `http://localhost:5173/…` default. That is deliberate: a
customer link is a credential, and a deployment that boots with the wrong one mails every customer a dead or
plaintext link and looks healthy.

---

## 1. Choose the sending domain

Recommended, and a decision for the owner [D]: send from a subdomain dedicated to transactional mail — for example
`mail.<domain>` — rather than the apex. Reasons, none of them invented here:

- the DMARC policy for the subdomain can be tightened without affecting the domain's human mail;
- a relay's reputation problem cannot take the apex's mail with it;
- the SPF record for human mail stays untouched.

Keep the domain in `EMAIL_FROM` identical to the domain the DNS records are published for. `no-reply@mail.example.sa`
needs its records at `mail.example.sa`; a record at `example.sa` only covers the subdomain through DMARC inheritance,
not through SPF.

---

## 2. Provision the relay for that domain

In the relay's dashboard:

1. Add and verify the sending domain. Verification is the relay's own challenge (a TXT record, a click, or a DKIM
   record it generates). Do not invent one.
2. Copy out, for this domain:
   - the **SPF include** the relay documents (for some relays it is a hostname such as `amazonses.com`, for others
     an IP range — copy exactly what the dashboard says);
   - the **DKIM selector** and the TXT record it wants published at `<selector>._domainkey.<domain>`.
3. Create the SMTP credentials. Put them in the deployment's secret store; never in this repository, an issue, a
   chat message or the evidence file.

> The repository does not call a relay API and does not automate this step. It speaks SMTP to whatever host
> `SMTP_HOST` names.

---

## 3. Publish the DNS records

All three are TXT records in the sending domain's zone. TTL 300 s while you are verifying, raised afterwards.

| Record | Name | Value | Notes |
| --- | --- | --- | --- |
| SPF | `<domain>` | `v=spf1 include:<relay include> -all` | **Exactly one** `v=spf1` record. Two is a permanent error (RFC 7208 §4.5) and every receiver fails the check. Never end in `+all`. During a ramp `~all` is acceptable and is reported as a warning by the pre-flight |
| DKIM | `<selector>._domainkey.<domain>` | The record the relay generated (`v=DKIM1; k=rsa; p=…`) | Some relays give a CNAME instead of a TXT record; the pre-flight follows one CNAME hop |
| DMARC | `_dmarc.<domain>` | `v=DMARC1; p=none; rua=mailto:<report mailbox>; pct=100` to start | `v=DMARC1` must be the first tag. `p=none` reports but blocks nothing — start there for two weeks, read the reports, then move to `p=quarantine`, then `p=reject` [D the owner decides when] |

If the sending domain is a subdomain and you publish DMARC only at the organisational domain, receivers will find it
there (RFC 7489 §6.6.3) — but the policy then covers every subdomain, including ones you did not mean to change.

Two records deliberately **not** in the table, because they are decisions rather than requirements: `MTA-STS` (an
HTTPS policy for inbound mail to this domain — it is about receiving, not sending) and `TLS-RPT` (reporting for
inbound TLS). Neither affects outbound delivery; see §8.

---

## 4. Configure the deployment

Values only. Every name below is documented with no value in `server/.env.example`; the two secrets belong in the
secret store.

| Variable | Value | Notes |
| --- | --- | --- |
| `EMAIL_TRANSPORT` | `smtp` | `unconfigured` (default) refuses every send with 503; `mock` sends nothing |
| `SMTP_HOST` | The relay's SMTP host | A host name, not a URL |
| `SMTP_PORT` | `587` (STARTTLS) or `465` (implicit TLS) | Port 25 is refused by most hosting providers and is reported as a warning |
| `SMTP_SECURE` | `true` for 465, otherwise `false` | |
| `SMTP_REQUIRE_TLS` | `true` | With both TLS settings off, the pre-flight fails: a reset token would cross the network in clear |
| `SMTP_USER`, `SMTP_PASSWORD` | The relay credentials | Secret store only. `SMTP_USER` without `SMTP_PASSWORD` (or the reverse) is refused |
| `EMAIL_FROM` | `"SALIS AUTO" <no-reply@mail.example.sa>` | One mailbox, on the domain verified in §2 |
| `APP_PUBLIC_URL` | `https://app.example.sa` (plus a base path if the app is served under one) | No query, no fragment; https in production |
| `APPROVAL_LINK_URL_BASE` | `https://app.example.sa/estimate-approval` | The server appends `?token=…` |
| `CORS_ORIGINS` | Must include the `APP_PUBLIC_URL` origin | The reset page loads from that origin and then calls this API; a mismatch means the page loads and the submit is refused |
| `OTP_TRANSPORT` | `live` | Without it, codes and links go to the log and nowhere else |

Restart the API, then open `GET /api/v1/diagnostics/integrations`: the `email` entry must read
`live: SMTP via <host>:<port>, TLS required` and `configured: true`. If it reads `unconfigured`, it names the missing
variable.

---

## 5. Run the pre-flight

```bash
# From the repository root. --env-file reads the server's own file without printing it.
node --env-file=server/.env tools/email/sending-domain-check.mjs \
  --dkim-selector=<the relay's selector> \
  --relay-spf-include=<the relay's include domain>
```

It prints one line per check (`PASS`, `FAIL`, `WARN`, `SKIP`), never the mailbox's local part, never the password and
never a token. `--json` prints the same facts as one object for the evidence file. `--no-dns` runs the environment
half only, which is useful before DNS is published.

| Result | What it means | What to fix |
| --- | --- | --- |
| `SPF FAIL: no v=spf1 TXT record` | Nothing authorises the relay | Publish the record in §3 |
| `SPF FAIL: N v=spf1 records exist` | A permanent error at every receiver | Merge into one record |
| `SPF FAIL: does not include the relay's documented sender` | The record authorises someone else | Add the include the relay documents |
| `SPF FAIL: ends in +all` | Every host on the internet may send as this domain | Replace with `~all` (ramp) or `-all` |
| `SPF WARN: is published with ~all` | Softfail: receivers usually quarantine rather than reject | Expected during a ramp |
| `DMARC FAIL: no v=DMARC1 TXT record` | No policy at all | Publish in §3 |
| `DMARC WARN: is p=none` | Reports arrive; forgeries are still delivered | Read the reports, then tighten |
| `DKIM FAIL: has no TXT record at …` | The relay's signature cannot be verified | Publish the selector record, or re-copy the selector |
| `DKIM SKIP` | No `--dkim-selector` was given | Re-run with the selector; it is not guessed |
| `APP_PUBLIC_URL FAIL: … CORS_ORIGINS does not allow` | The reset page will load and its submit will be refused | Add the origin to `CORS_ORIGINS` |
| `SMTP transport FAIL: … in clear` | TLS is off | Set `SMTP_REQUIRE_TLS=true` or `SMTP_SECURE=true` |

The tool's own suite is `node --test tools/email/sending-domain-check.test.mjs`; CI runs it.

---

## 6. Capture delivery evidence

Run each flow twice — Arabic and English — from a mailbox you control. Record one row per attempt in §7.1.

| # | Flow | How to trigger it | What "pass" means |
| --- | --- | --- | --- |
| 1 | Password reset | `POST /api/v1/auth/forgot-password {"email":"<your account>"}` | 202; the message arrives; the link's host **and path** equal `APP_PUBLIC_URL`; the link opens the reset screen; the reset succeeds; signing in with the new password works |
| 2 | Reset in Arabic | Same call, with an account whose locale is Arabic | The subject and body are Arabic and the HTML carries `dir="rtl"` |
| 3 | Staff invite | Create a staff user with `"mode":"invite"` (an admin token) | 201; the message arrives; the preview shows the invited address; accepting sets the password; signing in works |
| 4 | Invite in Arabic | Same, against an Arabic-speaking mailbox | Arabic copy, RTL |
| 5 | Approval link | `POST /api/v1/estimates/<id>/issue-approval-link` (an advisor, manager or owner token) | 201; the returned `url` begins with `APPROVAL_LINK_URL_BASE` and not with `localhost`; the URL opens the approval screen on a phone |
| 6 | Deliberate bounce | Send to a mailbox you know does not exist at a domain you control (for example `no-such-user-<timestamp>@<your test domain>`), then read `message_deliveries` | The API answers 503 `external_dependency_unavailable`; the new ledger row is `failed` with the relay's reply code in `error`; **no row says `sent`** |
| 7 | Retry after a bounce | Repeat flow 6's send once the relay accepts the address (for example by creating the mailbox) | A second ledger row is `sent`; the message arrives; the first row is still `failed` |
| 8 | Wrong origin refused | Start the API with `APP_PUBLIC_URL=https://app.example.sa/?x=1` | It refuses to boot, naming `APP_PUBLIC_URL` and the query string |
| 9 | Production approval base | Start with `NODE_ENV=production` and no `APPROVAL_LINK_URL_BASE` | It refuses to boot, naming the localhost default |

Flows 8 and 9 are the guards; if the API starts anyway, the build is not the one this document describes.

Send the request yourself; there is no test-only endpoint. A bounce is produced by the **recipient** the relay
refuses, not by an environment variable — nothing in this repository simulates a bounce outside the test suite.

---

## 7. Evidence record

Fill this in while you work, then copy it into the task's evidence file. Mask what is personal and never record a
secret or a token.

### 7.1 Delivery attempts

| # | Flow | Locale | Sent to (masked) | UTC time | Provider message id | Ledger id | Link opened (Y/N) | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |
| 4 | | | | | | | | |
| 5 | | | | | | | | |
| 6 | | | | | | | | |
| 7 | | | | | | | | |

### 7.2 Pre-flight output

Paste the `--json` object from §5. It contains the sending **domain**, the mechanisms and the policy — never a
mailbox, a password or a token. If you ran it with `--no-dns`, say so; a skipped check is not a passed check.

### 7.3 DNS state

| Record | Published? | Verified by (tool output line) | Date |
| --- | --- | --- | --- |
| SPF | | | |
| DKIM | | | |
| DMARC | | | |

### 7.4 Guards

| Check | Command | Output (first line) |
| --- | --- | --- |
| Boot refuses a query in `APP_PUBLIC_URL` | §6 flow 8 | |
| Boot refuses the localhost approval base in production | §6 flow 9 | |

---

## 8. Open questions, and what the code deliberately does not do

1. **Asynchronous bounces (DSN) are not ingested.** The ledger records what the relay answered when the message was
   submitted — a refusal at that moment is `failed`. A bounce that arrives later as an email to the envelope sender
   is not read by this code. Doing so needs the relay's own report format or webhook, which is not guessed here.
   Until it exists, a message the relay accepted and later failed looks `sent`. The question for the operator: does
   the chosen relay offer a signed report we can consume, and in what format?
2. **A bounced staff invite cannot be reissued.** `POST /admin/staff` commits the `pending` user before sending, and
   there is no route that mints a fresh invite for an existing pending account; a second attempt with the same
   address answers 409. Found while writing this checklist and pinned in
   `server/tests/email-delivery-boundary.test.ts`. The fix is a route plus a screen action; it is a follow-up task,
   not something an operator should work around in the database.
3. **No automatic retry of a failed send.** A refusal is recorded and surfaced as 503; the caller retries. That is
   deliberate (a silent retry loop hides a misconfigured relay), and it is why flow 7 exists.
4. **DMARC ramp timing** is the owner's decision: how long at `p=none`, whether to go to `quarantine` before
   `reject`, and which mailbox receives the aggregate reports.
5. **Relay choice, and complaint handling** (which relay, what its acceptable-use policy says about cold outreach)
   is commercial and legal, not technical.
6. **MTA-STS and TLS-RPT** are about inbound mail to the domain and are out of scope here.
7. **Subdomain versus apex** for the sending domain (§1) is a [D] decision; until the owner makes it and the
   evidence in §7 exists, nothing public may claim a verified sending domain — the wording rules for public claims
   are enforced by `app/scripts/check-verified-claims.mjs`, and this checklist feeds them, not the other way round.
