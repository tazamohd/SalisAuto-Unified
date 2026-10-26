#!/usr/bin/env node
/** Sending-domain and delivery pre-flight (MVP-20).
 *
 *  For this deployment, "email works" means four separate things, and only the
 *  first is in this repository:
 *
 *   1. the transport is configured (`EMAIL_TRANSPORT=smtp`, host, sender, public
 *      origin) — checkable here, from the environment, with no network;
 *   2. every recovery and invite link is built on the deployment's **real**
 *      public origin — checkable here, by rendering the two URLs the server
 *      will render;
 *   3. the sending domain publishes SPF, DKIM and DMARC that authorise the
 *      relay — checkable here, from public DNS;
 *   4. a message actually arrives at a real mailbox in both languages, and a
 *      refusal is recorded rather than swallowed — **not** checkable here. It
 *      needs the authorised operator's mailbox, and the evidence table in
 *      `deploy/email/SENDING_DOMAIN.md` is where it is recorded.
 *
 *  WHAT IT NEVER DOES
 *
 *  It sends no mail, opens no SMTP connection, and never reads
 *  `SMTP_PASSWORD`. It prints the sending **domain**, never the mailbox: a
 *  local part is somebody's name, and this output is meant to be pasted into
 *  an evidence file. DNS records are public, so a mechanism and a policy are
 *  printed; a credential never is.
 *
 *  WHAT IT CHECKS
 *
 *  - `EMAIL_FROM` parses as one mailbox, on a domain that is not a placeholder
 *    or a free mailbox provider (a Gmail sender will be filed as spam by most
 *    recipients, and it cannot pass SPF alignment for this deployment).
 *  - `APP_PUBLIC_URL` is an absolute URL with no query or fragment (a query
 *    would be swallowed by the `?token=` the server appends), uses https in
 *    production, is not loopback or a single-label host, and — when
 *    `CORS_ORIGINS` is set — its origin is allowed, because the reset page
 *    also calls this API.
 *  - The two links the server builds (`/reset-password?token=…`,
 *    `/invite-acceptance?token=…`) are absolute, on that origin, and carry the
 *    path exactly once.
 *  - `SMTP_SECURE`/`SMTP_REQUIRE_TLS` do not allow a credential link in clear.
 *  - SPF: exactly one record, an `all` mechanism that is not `+all`, at least
 *    one authorising mechanism, and — when `--relay-spf-include` is given —
 *    that the relay's documented include is present. Over ten DNS-lookup
 *    mechanisms is a warning (RFC 7208 §4.6.4 permerror).
 *  - DMARC: a `v=DMARC1` record at `_dmarc.<domain>` (or at the organisational
 *    domain, which RFC 7489 §6.6.3 allows), a `p=` value, `p=none` flagged
 *    because it blocks nothing, `rua` recommended, `pct` under 100 flagged.
 *  - DKIM: when the operator supplies the selector (`--dkim-selector`), a
 *    `v=DKIM1` TXT record at `<selector>._domainkey.<domain>` — directly or
 *    through the CNAME some relays use — with a non-empty `p=`. Without a
 *    selector this check is SKIPped rather than guessed: the selector belongs
 *    to the relay.
 *
 *  Usage:
 *
 *    node --env-file=server/.env tools/email/sending-domain-check.mjs
 *    node tools/email/sending-domain-check.mjs --domain=salisauto.app \
 *         --dkim-selector=s1 --relay-spf-include=amazonses.com
 *    node tools/email/sending-domain-check.mjs --no-dns --json
 *
 *  Exit codes: 0 nothing failed, 1 a check failed, 2 bad usage. A warning
 *  never fails the command: `p=none` during a DMARC ramp is a decision, not a
 *  defect, and this tool does not make the owner's decisions.
 *
 *  No dependencies beyond Node's standard library.
 */
import { promises as dns } from 'node:dns'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/** How many DNS-lookup mechanisms SPF allows before a resolver answers
 *  permerror (RFC 7208 §4.6.4). */
export const SPF_LOOKUP_LIMIT = 10

/** Domain suffixes that must never be a production sending domain: RFC 2606
 *  documentation/test names, and the labels people type while filling a form. */
const RESERVED_SUFFIXES = ['test', 'example', 'invalid', 'localhost', 'local']
const PLACEHOLDER_HOSTS = ['example.com', 'example.org', 'example.net']

/** Free mailbox providers. Not a defect in a message from a person; a defect
 *  in the From: of a transactional service, because the domain cannot carry
 *  the deployment's own SPF/DKIM/DMARC. */
const PUBLIC_MAILBOX_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'yahoo.com',
  'icloud.com',
  'me.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'gmx.com',
  'mail.ru',
]

/* ------------------------------------------------------------------ results */

function result(id, name, status, detail, notes = []) {
  return { id, name, status, detail, notes }
}

const pass = (id, name, detail, notes) => result(id, name, 'PASS', detail, notes)
const warn = (id, name, detail, notes) => result(id, name, 'WARN', detail, notes)
const fail = (id, name, detail, notes) => result(id, name, 'FAIL', detail, notes)
const skip = (id, name, detail, notes) => result(id, name, 'SKIP', detail, notes)

/* --------------------------------------------------------------- addresses */

/** A mailbox as `EMAIL_FROM` carries it: `addr@domain`, `Name <addr@domain>`
 *  or `"Name, Jr." <addr@domain>`. Returns the domain only — the local part is
 *  deliberately not returned, so no caller can print it by accident. */
export function parseSender(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return { ok: false, problem: 'is not set, so no message can be sent at all' }
  }
  const raw = value.trim()
  if (raw !== value) {
    return { ok: false, problem: 'starts or ends with whitespace — a copied newline becomes part of the header' }
  }
  const angled = /^(?:"[^"]*"|[^<>]*)<([^<>]+)>\s*$/.exec(raw)
  const address = (angled ? angled[1] : raw).trim()
  if (angled && angled[0].indexOf('"') !== -1) {
    const quotes = (angled[1].match(/"/g) ?? []).length
    if (quotes % 2 !== 0) return { ok: false, problem: 'has an unbalanced quote in the display name' }
  }
  if (address.includes(' ') || address.includes(',')) {
    return { ok: false, problem: 'is not a single mailbox — one From: address is required' }
  }
  const at = address.lastIndexOf('@')
  if (at <= 0 || at === address.length - 1) {
    return { ok: false, problem: 'does not carry an @ between a local part and a domain' }
  }
  if (address.indexOf('@') !== at) {
    return { ok: false, problem: 'carries more than one @ — quote the display name or use one address' }
  }
  const domain = address.slice(at + 1).toLowerCase()
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain)) {
    return { ok: false, problem: 'has a domain that is not a dotted host name' }
  }
  return { ok: true, domain }
}

/* -------------------------------------------------------------- public URLs */

/** Why a base URL cannot be used to build a link, or null when it can.
 *
 *  Mirrors `publicBaseUrlProblem` in `server/src/security/public-base-url.ts`:
 *  the boot check and this pre-flight must refuse the same shapes, and
 *  `sending-domain-check.test.mjs` reads that file to assert they still use
 *  the same refusal phrases. */
export function publicBaseUrlProblem(raw, { requireHttps = false } = {}) {
  if (typeof raw !== 'string' || raw.trim().length === 0) return 'is empty'
  if (raw !== raw.trim()) return 'starts or ends with whitespace'
  let url
  try {
    url = new URL(raw)
  } catch {
    return 'is not an absolute URL — include the scheme, e.g. https://app.example.sa'
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'must use http or https'
  if (requireHttps && url.protocol !== 'https:') return 'must use https — a link carrying a token must not travel in clear'
  if (url.username || url.password) return 'must not carry credentials'
  if (url.search || url.hash) return 'must not carry a query string or fragment'
  if (!url.hostname) return 'has no host'
  /* Localhost and single-label hosts pass this shape check: development runs on
   * http://localhost:5173 and that is right. Whether the host is public is
   * decided in `inspectPublicOrigin`, which knows production from development. */
  return null
}

/** Joins a base and a path the way `server/src/integrations/otp-delivery.ts`
 *  does, so the URL printed here is the URL that will be mailed. */
export function linkFrom(base, path) {
  return `${String(base).replace(/\/+$/, '')}${path}`
}

/* ------------------------------------------------------------------ SPF */

function txtStrings(records) {
  return (records ?? []).map((chunks) => (Array.isArray(chunks) ? chunks.join('') : String(chunks)))
}

/** Parses an SPF record into the facts a human can act on. Nothing here is a
 *  guess: the `all` mechanism, the mechanisms that authorise a host and the
 *  mechanisms that cost a DNS lookup are all RFC 7208 terms. */
export function inspectSpfRecords(records, relayInclude) {
  const spf = txtStrings(records).filter((record) => /^v=spf1(\s|$)/i.test(record.trim()))
  if (spf.length === 0) {
    return fail('spf', 'SPF', 'no v=spf1 TXT record at the sending domain — receivers have no list of hosts allowed to send for it')
  }
  if (spf.length > 1) {
    return fail('spf', 'SPF', `${spf.length} v=spf1 records exist; RFC 7208 §4.5 makes more than one a permanent error, so every check fails`)
  }
  const terms = (spf[0].match(/\S+/g) ?? []).slice(1)
  const notes = []
  const lookupCosting = terms.filter((term) => /^[+\-~?]?(include:|a(:|$)|mx(:|$)|exists:|ptr(:|$)|redirect=)/i.test(term))
  const authorising = terms.filter((term) => /^[+\-~?]?(include:|ip4:|ip6:|a(:|$)|mx(:|$)|exists:)/i.test(term))
  const all = terms.filter((term) => /^[+\-~?]?all$/i.test(term)).pop()
  const qualifier = all ? (/^[+\-~?]/.test(all) ? all[0] : '+') : null
  const mechanisms = [...new Set(terms.map((term) => term.replace(/^[+\-~?]/, '').replace(/[:=].*$/, '')))]
  if (lookupCosting.length > SPF_LOOKUP_LIMIT) {
    notes.push(`${lookupCosting.length} mechanisms cost a DNS lookup; RFC 7208 §4.6.4 permits ${SPF_LOOKUP_LIMIT}, and a receiver over the limit answers permerror`)
  }
  if (terms.some((term) => /^[+\-~?]?ptr(:|$)/i.test(term))) {
    notes.push('uses ptr, which RFC 7208 §5.5 deprecates and many receivers ignore')
  }
  if (!all) {
    return fail('spf', 'SPF', `has no all mechanism, so it states no default for unlisted hosts (mechanisms: ${mechanisms.join(', ')})`, notes)
  }
  if (authorising.length === 0) {
    return fail('spf', 'SPF', `names no sending source, so it authorises nothing (only ${all})`, notes)
  }
  if (relayInclude) {
    const wanted = relayInclude.replace(/^include:/i, '').toLowerCase()
    const found = terms.some((term) => {
      const match = /^[+\-~?]?include:(\S+)/i.exec(term)
      return match ? match[1].toLowerCase() === wanted : false
    })
    if (!found) {
      return fail(
        'spf',
        'SPF',
        `does not include the relay's documented sender (${wanted}); the relay is not authorised to send for this domain (mechanisms: ${mechanisms.join(', ')})`,
        notes,
      )
    }
    notes.push(`includes the relay's documented sender (${wanted})`)
  }
  if (qualifier === '+') {
    return fail('spf', 'SPF', 'ends in +all, which authorises every host on the internet to send as this domain', notes)
  }
  if (qualifier === '?') {
    return warn('spf', 'SPF', 'ends in ?all (neutral), so unlisted hosts are neither authorised nor refused', notes)
  }
  if (qualifier === '~') {
    notes.push('ends in ~all (softfail); receivers usually quarantine rather than reject, which is the normal state during a ramp')
    return warn('spf', 'SPF', `is published with ~all (mechanisms: ${mechanisms.join(', ')})`, notes)
  }
  return pass('spf', 'SPF', `is published with -all (mechanisms: ${mechanisms.join(', ')})`, notes)
}

/* ---------------------------------------------------------------- DMARC */

function dmarcTags(record) {
  return record
    .trim()
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
}

/** Reads one DMARC record. `p=none` is reported as a warning, not a failure:
 *  during a ramp it is the correct setting, and whether this deployment has
 *  finished ramping is the owner's decision, not this tool's. */
export function inspectDmarcRecord(record) {
  if (!record) {
    return fail('dmarc', 'DMARC', 'no v=DMARC1 TXT record at _dmarc.<domain> or at the organisational domain — nothing tells receivers what to do when SPF and DKIM fail')
  }
  const tags = dmarcTags(record)
  const pairs = new Map()
  for (const tag of tags) {
    const index = tag.indexOf('=')
    if (index > 0) pairs.set(tag.slice(0, index).trim().toLowerCase(), tag.slice(index + 1).trim())
  }
  const notes = []
  if (!/^v=DMARC1/i.test(tags[0] ?? '')) {
    notes.push('v=DMARC1 is not the first tag; RFC 7489 §6.4 requires it first, and a receiver may ignore the record')
  }
  const policy = (pairs.get('p') ?? '').toLowerCase()
  if (!policy) return fail('dmarc', 'DMARC', 'has no p= tag, so it states no policy', notes)
  if (!['none', 'quarantine', 'reject'].includes(policy)) {
    return fail('dmarc', 'DMARC', `has p=${policy}, which is not none, quarantine or reject`, notes)
  }
  if (!pairs.has('rua')) {
    notes.push('has no rua= address, so aggregate reports about forgeries and misconfiguration are thrown away')
  }
  const pct = pairs.get('pct')
  if (pct !== undefined && Number(pct) < 100) {
    notes.push(`applies p=${policy} to ${pct}% of messages (pct=${pct}); the rest are not subject to the policy`)
  }
  if (!pairs.has('sp')) {
    notes.push('has no sp= tag, so subdomains inherit p= (including the one a reset link is sent from, if it is a subdomain)')
  }
  if (policy === 'none') {
    return warn('dmarc', 'DMARC', 'is p=none: it reports but blocks nothing, so a forged message is delivered exactly like ours', notes)
  }
  return pass('dmarc', 'DMARC', `is published with p=${policy}`, notes)
}

/* ----------------------------------------------------------------- DKIM */

function dkimRecordProblem(record) {
  const tags = dmarcTags(record)
  const pairs = new Map()
  for (const tag of tags) {
    const index = tag.indexOf('=')
    if (index > 0) pairs.set(tag.slice(0, index).trim().toLowerCase(), tag.slice(index + 1).trim())
  }
  if (!pairs.has('p')) return { problem: 'has no p= tag, so it carries no public key', notes: [] }
  if (!pairs.get('p')) return { problem: 'has an empty p= tag, which means the key was revoked', notes: [] }
  const notes = []
  if (!pairs.has('v')) notes.push('has no v=DKIM1 tag; it is optional, but publishing it makes a typo visible')
  const key = (pairs.get('k') ?? 'rsa').toLowerCase()
  if (key !== 'rsa' && key !== 'ed25519') notes.push(`names k=${key}, which is not a key type receivers commonly verify`)
  return { problem: null, notes }
}

/* ------------------------------------------------------------- environment */

function reservedTld(domain) {
  const tld = domain.split('.').pop() ?? ''
  return RESERVED_SUFFIXES.includes(tld)
}

/** A sender's own domain. Placeholder and free-mailbox domains are refused or
 *  flagged because neither can carry this deployment's own authentication. */
export function inspectSender(value) {
  const parsed = parseSender(value)
  if (!parsed.ok) return fail('sender', 'EMAIL_FROM', parsed.problem)
  const { domain } = parsed
  if (PLACEHOLDER_HOSTS.some((host) => domain === host || domain.endsWith(`.${host}`))) {
    return fail('sender', 'EMAIL_FROM', `is on ${domain}, a documentation placeholder — the real sending domain was not supplied`)
  }
  if (reservedTld(domain)) {
    return fail('sender', 'EMAIL_FROM', `is on .${domain.split('.').pop()}, a reserved test domain no receiver should accept from production`)
  }
  if (PUBLIC_MAILBOX_DOMAINS.includes(domain)) {
    return warn(
      'sender',
      'EMAIL_FROM',
      `is on ${domain}, a free mailbox provider: the message cannot align to this deployment's SPF/DKIM/DMARC, and many receivers file it as spam`,
    )
  }
  return pass('sender', 'EMAIL_FROM', `is one mailbox on ${domain}`)
}

/** Loopback, private-literal and single-label hosts: fine on a laptop, never
 *  a link a customer's phone can open. */
function localOnlyHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost')) return true
  if (!host.includes('.')) return true
  return /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || host === '::1'
}

/** The origin every link is built from, and the two links themselves. */
export function inspectPublicOrigin(env) {
  const production = String(env.NODE_ENV ?? '').toLowerCase() === 'production'
  const base = typeof env.APP_PUBLIC_URL === 'string' ? env.APP_PUBLIC_URL : ''
  const smtp = String(env.EMAIL_TRANSPORT ?? '').toLowerCase() === 'smtp'
  if (base.trim().length === 0) {
    return smtp
      ? fail('public_origin', 'APP_PUBLIC_URL', 'is empty while EMAIL_TRANSPORT=smtp, so a reset or invite link would be sent as a bare path no mail client can open')
      : skip('public_origin', 'APP_PUBLIC_URL', 'is empty and email is not configured, so no link is built')
  }
  const problem = publicBaseUrlProblem(base, { requireHttps: production })
  if (problem) return fail('public_origin', 'APP_PUBLIC_URL', problem)
  const url = new URL(base)
  const notes = []
  if (localOnlyHost(url.hostname)) {
    if (production) {
      return fail('public_origin', 'APP_PUBLIC_URL', `points at ${url.hostname}, which no customer can reach — production must name the public web origin`)
    }
    notes.push(`points at ${url.hostname}, correct for development and wrong for production`)
  }
  if (reservedTld(url.hostname) || PLACEHOLDER_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) {
    if (production) {
      return fail('public_origin', 'APP_PUBLIC_URL', `points at ${url.hostname}, a test or placeholder host — a customer cannot open that link`)
    }
    notes.push(`points at ${url.hostname}, a test host; correct for development and wrong for production`)
  }
  if (url.protocol === 'http:' && !production) {
    notes.push('uses http; acceptable on a local machine, never for a link a customer receives')
  }
  if (url.pathname !== '/') {
    notes.push(`carries the base path ${url.pathname}; the links above are built on it, so the app must be served there`)
  }
  const reset = linkFrom(base, '/reset-password?token=TOKEN')
  const invite = linkFrom(base, '/invite-acceptance?token=TOKEN')
  const origins = String(env.CORS_ORIGINS ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
  if (origins.length > 0) {
    const allowed = origins.some((entry) => {
      try {
        return new URL(entry).origin === url.origin
      } catch {
        return entry === url.origin
      }
    })
    if (!allowed) {
      return fail(
        'public_origin',
        'APP_PUBLIC_URL',
        `is ${url.origin}, which CORS_ORIGINS does not allow — the reset page would load and then be refused when it calls the API`,
        [`reset link: ${reset}`, `invite link: ${invite}`, ...notes],
      )
    }
    notes.push(`${url.origin} is allowed by CORS_ORIGINS`)
  } else {
    notes.push('CORS_ORIGINS is empty; the browser check was skipped (it is required in a real deployment)')
  }
  return pass('public_origin', 'APP_PUBLIC_URL', `is ${url.origin}${url.pathname === '/' ? '' : url.pathname}`, [
    `reset link: ${reset}`,
    `invite link: ${invite}`,
    ...notes,
  ])
}

/** The relay settings that decide whether a reset token travels in clear. */
export function inspectTransport(env) {
  const transport = String(env.EMAIL_TRANSPORT ?? '').toLowerCase()
  if (transport !== 'smtp') {
    return skip('transport', 'SMTP transport', `EMAIL_TRANSPORT is '${transport || 'unset'}'; no message leaves this deployment, so there is nothing to authenticate`)
  }
  const notes = []
  const host = String(env.SMTP_HOST ?? '').trim()
  if (!host) return fail('transport', 'SMTP transport', 'EMAIL_TRANSPORT=smtp but SMTP_HOST is empty')
  if (/^https?:\/\//i.test(host) || host.includes('/')) {
    return fail('transport', 'SMTP transport', 'SMTP_HOST is a URL; the relay host is a bare host name (the port is SMTP_PORT)')
  }
  const port = Number(env.SMTP_PORT ?? 587)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return fail('transport', 'SMTP transport', 'SMTP_PORT is not a port number')
  }
  if ([25, 2525].includes(port)) {
    notes.push(`port ${port} is commonly blocked by hosting providers and by the recipient's network; 587 (STARTTLS) or 465 (implicit TLS) is the submission port`)
  }
  const secure = String(env.SMTP_SECURE ?? 'false').toLowerCase() === 'true'
  const requireTls = String(env.SMTP_REQUIRE_TLS ?? 'true').toLowerCase() === 'true'
  if (!secure && !requireTls) {
    return fail(
      'transport',
      'SMTP transport',
      'sets neither SMTP_SECURE=true nor SMTP_REQUIRE_TLS=true, so a password-reset token could cross the network in clear text',
      notes,
    )
  }
  notes.push(secure ? `implicit TLS on port ${port}` : `STARTTLS required on port ${port}`)
  const user = String(env.SMTP_USER ?? '')
  const password = String(env.SMTP_PASSWORD ?? '')
  if (Boolean(user) !== Boolean(password)) {
    return fail('transport', 'SMTP transport', `names ${user ? 'SMTP_USER without SMTP_PASSWORD' : 'SMTP_PASSWORD without SMTP_USER'}; the relay will refuse the login`, notes)
  }
  notes.push(user ? 'authenticates to the relay' : 'no relay credentials (correct only for a relay that accepts this host by IP)')
  return pass('transport', 'SMTP transport', `sends through ${host}:${port} with TLS`, notes)
}

/* ------------------------------------------------------------------- DNS */

/** Looks up TXT records through the injected resolver, treating "no record"
 *  as an empty list rather than an exception a caller must know about. */
async function txtAt(resolveTxt, name) {
  try {
    return txtStrings(await resolveTxt(name))
  } catch (error) {
    const code = error?.code
    if (code === 'ENODATA' || code === 'ENOTFOUND' || code === 'ENOTIMP' || code === 'ESERVFAIL') return []
    throw error
  }
}

async function cnameAt(resolveCname, name) {
  if (!resolveCname) return []
  try {
    const value = await resolveCname(name)
    return Array.isArray(value) ? value : [String(value)]
  } catch (error) {
    const code = error?.code
    if (code === 'ENODATA' || code === 'ENOTFOUND' || code === 'ENOTIMP' || code === 'ESERVFAIL') return []
    throw error
  }
}

/** SPF, DMARC and DKIM for the sending domain. */
export async function checkDnsPolicy({ domain, selector, relayInclude, resolveTxt, resolveCname }) {
  const results = []
  results.push(inspectSpfRecords(await txtAt(resolveTxt, domain), relayInclude))

  const exact = await txtAt(resolveTxt, `_dmarc.${domain}`)
  const dmarc = exact.find((record) => /^v=DMARC1/i.test(record.trim())) ?? null
  if (dmarc) {
    results.push(inspectDmarcRecord(dmarc))
  } else {
    const labels = domain.split('.')
    const parent = labels.length > 2 ? labels.slice(1).join('.') : null
    const inherited = parent
      ? (await txtAt(resolveTxt, `_dmarc.${parent}`)).find((record) => /^v=DMARC1/i.test(record.trim())) ?? null
      : null
    if (inherited) {
      /* Read at the organisational domain: RFC 7489 §6.6.3 says a receiver
       * looks there when the exact name has none, so this is the policy in
       * force — but say so, because it means every subdomain shares it. */
      const evaluated = inspectDmarcRecord(inherited)
      results.push({
        ...evaluated,
        notes: [
          ...evaluated.notes,
          `no record at _dmarc.${domain}; read at the organisational domain _dmarc.${parent}, which RFC 7489 §6.6.3 makes the policy for this subdomain`,
        ],
      })
    } else {
      results.push(inspectDmarcRecord(null))
    }
  }

  if (!selector) {
    results.push(
      skip('dkim', 'DKIM', 'no --dkim-selector was given, so this was not checked — the selector belongs to the relay and is not guessable'),
    )
  } else {
    const name = `${selector}._domainkey.${domain}`
    let records = await txtAt(resolveTxt, name)
    let via = null
    if (records.length === 0) {
      const targets = await cnameAt(resolveCname, name)
      if (targets.length > 0) {
        via = targets[0]
        records = await txtAt(resolveTxt, via)
      }
    }
    if (records.length === 0) {
      results.push(fail('dkim', 'DKIM', `has no TXT record at ${name}${via ? ` or at its CNAME target` : ''} — the relay's signature cannot be verified`))
    } else {
      const record = records.find((entry) => /(^|;)\s*p=/i.test(entry)) ?? records[0]
      const verdict = dkimRecordProblem(record)
      if (verdict.problem) {
        results.push(fail('dkim', 'DKIM', `at ${name} ${verdict.problem}`))
      } else {
        results.push(
          pass('dkim', 'DKIM', `has a public key at ${name}${via ? ` (through a CNAME to ${via})` : ''}`, verdict.notes),
        )
      }
    }
  }
  return results
}

/* ---------------------------------------------------------------- report */

/** Every check, over an environment object and an injected resolver.
 *  `dns: false` keeps it fully offline. `domain` overrides the domain read
 *  from `EMAIL_FROM`, which is what `--domain` does on the command line. */
export async function checkSendingDomain({ env = {}, domain: namedDomain, resolveTxt, resolveCname, dns: useDns = true } = {}) {
  const results = []
  const sender = inspectSender(env.EMAIL_FROM)
  results.push(sender)
  results.push(inspectPublicOrigin(env))
  results.push(inspectTransport(env))

  const parsed = parseSender(env.EMAIL_FROM)
  const domain = namedDomain ? namedDomain.trim().toLowerCase() : parsed.ok ? parsed.domain : null
  const selector = env.DKIM_SELECTOR ?? ''
  const relayInclude = env.RELAY_SPF_INCLUDE ?? ''

  if (!useDns) {
    results.push(skip('dns', 'Public DNS', 'DNS checks were switched off (--no-dns), so SPF, DMARC and DKIM were not read'))
  } else if (!domain) {
    results.push(skip('dns', 'Public DNS', 'no sending domain could be read from EMAIL_FROM, so there was nothing to look up'))
  } else if (typeof resolveTxt !== 'function') {
    throw new Error('checkSendingDomain needs a resolveTxt function when DNS checks are on')
  } else {
    results.push(
      ...(await checkDnsPolicy({
        domain,
        selector,
        relayInclude,
        resolveTxt,
        resolveCname,
      })),
    )
  }

  const summary = {
    passed: results.filter((entry) => entry.status === 'PASS').length,
    failed: results.filter((entry) => entry.status === 'FAIL').length,
    warnings: results.filter((entry) => entry.status === 'WARN').length,
    skipped: results.filter((entry) => entry.status === 'SKIP').length,
  }
  return { domain, selector: selector || null, results, summary, ok: summary.failed === 0 }
}

export function formatReport(report) {
  const lines = [
    'sending-domain pre-flight — the sending domain and public origin only; no mailbox, password or token is printed',
    '',
  ]
  for (const entry of report.results) {
    lines.push(`  ${entry.status.padEnd(4)}  ${entry.name.padEnd(20)}${entry.detail}`)
    for (const note of entry.notes) lines.push(`        · ${note}`)
  }
  const { passed, failed, warnings, skipped } = report.summary
  lines.push('', `${passed} passed, ${failed} failed, ${warnings} warning(s), ${skipped} skipped`)
  if (failed > 0) {
    lines.push('', 'Fix the failed item at its source (DNS zone, relay dashboard, or the deployment environment), then run this again.')
  }
  if (report.summary.failed === 0) {
    lines.push('', 'This proves the configuration, not the delivery. A message to a real mailbox, in both languages, with its refusal recorded, is the operator step in deploy/email/SENDING_DOMAIN.md.')
  }
  return lines.join('\n')
}

function parseArgs(argv) {
  const options = { dns: true, json: false, help: false }
  for (const arg of argv) {
    if (arg === '--no-dns') options.dns = false
    else if (arg === '--json') options.json = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else if (arg.startsWith('--domain=')) options.domain = arg.slice('--domain='.length)
    else if (arg.startsWith('--dkim-selector=')) options.selector = arg.slice('--dkim-selector='.length)
    else if (arg.startsWith('--relay-spf-include=')) options.relayInclude = arg.slice('--relay-spf-include='.length)
    else return { error: `unknown argument: ${arg}` }
  }
  return options
}

const HELP = `Usage: node tools/email/sending-domain-check.mjs [--domain=DOMAIN] [--dkim-selector=SELECTOR]
                                                   [--relay-spf-include=DOMAIN] [--no-dns] [--json]

  (no options)              check EMAIL_FROM, APP_PUBLIC_URL, the SMTP TLS settings and public DNS
  --domain=DOMAIN           the sending domain; defaults to the domain in EMAIL_FROM
  --dkim-selector=SELECTOR  the relay's DKIM selector; without it DKIM is skipped, never guessed
  --relay-spf-include=DOM   the include: the relay documents for this domain; the SPF record must carry it
  --no-dns                  skip every DNS lookup (offline: the environment checks only)
  --json                    one JSON object instead of the report (no mailbox, password or token)

Reads EMAIL_TRANSPORT, SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_REQUIRE_TLS, SMTP_USER,
SMTP_PASSWORD, EMAIL_FROM, APP_PUBLIC_URL, CORS_ORIGINS, NODE_ENV, and optionally
DKIM_SELECTOR and RELAY_SPF_INCLUDE, from the environment. To read them from the server's
file:  node --env-file=server/.env tools/email/sending-domain-check.mjs

Exit codes: 0 nothing failed, 1 a check failed, 2 bad usage.`

function isEntryPoint() {
  if (!process.argv[1]) return false
  try {
    return import.meta.url === pathToFileURL(resolve(process.argv[1])).href
  } catch {
    return false
  }
}

async function main(argv) {
  const options = parseArgs(argv)
  if (options.error) {
    console.error(options.error)
    console.error('')
    console.error(HELP)
    return 2
  }
  if (options.help) {
    console.log(HELP)
    return 0
  }
  const env = { ...process.env }
  if (options.selector) env.DKIM_SELECTOR = options.selector
  if (options.relayInclude) env.RELAY_SPF_INCLUDE = options.relayInclude

  const report = await checkSendingDomain({
    env,
    domain: options.domain,
    dns: options.dns,
    resolveTxt: options.dns ? dns.resolveTxt : undefined,
    resolveCname: options.dns ? dns.resolveCname : undefined,
  })
  if (options.json) {
    console.log(
      JSON.stringify(
        { tool: 'tools/email/sending-domain-check.mjs', generatedAt: new Date().toISOString(), ...report },
        null,
        2,
      ),
    )
  } else {
    console.log(formatReport(report))
  }
  return report.ok ? 0 : 1
}

if (isEntryPoint()) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    })
}
