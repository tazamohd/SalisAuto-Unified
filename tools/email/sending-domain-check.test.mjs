/** The sending-domain pre-flight (MVP-20), tested without a network.
 *
 *  DNS is injected, so every branch of the SPF/DMARC/DKIM reading is exercised
 *  against literal records rather than whatever a live zone happens to hold
 *  today. What the suite pins:
 *
 *   - the refusals that matter — `+all`, two SPF records, a DMARC policy of
 *     `none` reported as a warning rather than a pass, a revoked DKIM key, a
 *     missing relay include;
 *   - the link the operator will actually mail: a base path survives, a
 *     trailing slash does not become a double slash, and a query string is
 *     refused rather than swallowed by the `?token=` the server appends;
 *   - that the report is safe to paste into evidence: the mailbox's local part
 *     and the SMTP password never appear in it;
 *   - that this tool and the server's boot check still refuse the same URL
 *     shapes — they are two copies of one rule, and a test is what keeps them
 *     one rule.
 *
 *  Run: node --test tools/email/sending-domain-check.test.mjs
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

import {
  checkSendingDomain,
  formatReport,
  inspectDmarcRecord,
  inspectPublicOrigin,
  inspectSender,
  inspectSpfRecords,
  inspectTransport,
  linkFrom,
  parseSender,
  publicBaseUrlProblem,
} from './sending-domain-check.mjs'

/* -------------------------------------------------------------- helpers */

/** A DNS zone as a map, behind the two resolver functions the tool takes.
 *  A name absent from the map answers ENODATA, the way a real resolver does
 *  for a name that exists with no record of that type. */
function zone(records = {}, aliases = {}) {
  const noData = () => {
    const error = new Error('no data')
    error.code = 'ENODATA'
    return error
  }
  return {
    resolveTxt: async (name) => {
      const value = records[name.toLowerCase()]
      if (value === undefined) throw noData()
      return value
    },
    resolveCname: async (name) => {
      const value = aliases[name.toLowerCase()]
      if (value === undefined) throw noData()
      return [value]
    },
  }
}

const GOOD_ENV = {
  NODE_ENV: 'production',
  EMAIL_TRANSPORT: 'smtp',
  SMTP_HOST: 'smtp.relay.example.sa',
  SMTP_PORT: '587',
  SMTP_SECURE: 'false',
  SMTP_REQUIRE_TLS: 'true',
  SMTP_USER: 'mailer',
  SMTP_PASSWORD: 'not-a-real-password',
  EMAIL_FROM: '"SALIS AUTO" <no-reply@salisauto.app>',
  APP_PUBLIC_URL: 'https://app.salisauto.app',
  CORS_ORIGINS: 'https://app.salisauto.app',
}

const GOOD_ZONE = {
  'salisauto.app': [['v=spf1 include:amazonses.com -all']],
  '_dmarc.salisauto.app': [['v=DMARC1; p=reject; rua=mailto:dmarc@salisauto.app']],
  's1._domainkey.salisauto.app': [['v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GN']],
}

function statusOf(results, id) {
  return results.find((entry) => entry.id === id)?.status
}

/* --------------------------------------------------------------- sender */

test('a sender address is read, and only its domain is returned', () => {
  assert.deepEqual(parseSender('no-reply@salisauto.app'), { ok: true, domain: 'salisauto.app' })
  assert.deepEqual(parseSender('"SALIS AUTO" <no-reply@salisauto.app>'), { ok: true, domain: 'salisauto.app' })
  assert.deepEqual(parseSender('SALIS AUTO <No-Reply@Salisauto.App>'), { ok: true, domain: 'salisauto.app' })
  const parsed = parseSender('Finance <finance@salisauto.app>')
  assert.equal(JSON.stringify(parsed).includes('finance@'), false, 'the local part is not returned')
})

test('a sender that cannot be one mailbox is refused by name', () => {
  for (const value of ['', '   ', 'no-reply', 'no-reply@', '@salisauto.app', 'a@b@c.sa', 'a b@salisauto.app', ' no-reply@salisauto.app']) {
    assert.equal(parseSender(value).ok, false, value)
  }
  assert.match(parseSender('').problem, /not set/)
  assert.match(parseSender(' no-reply@salisauto.app').problem, /whitespace/)
  assert.match(parseSender('a@b@c.sa').problem, /more than one @/)
})

test('a placeholder or test domain is a failure, a free mailbox is a warning', () => {
  assert.equal(inspectSender('no-reply@example.com').status, 'FAIL')
  assert.equal(inspectSender('no-reply@salisauto.test').status, 'FAIL')
  assert.equal(inspectSender('salisauto@gmail.com').status, 'WARN')
  assert.equal(inspectSender('"SALIS AUTO" <no-reply@salisauto.app>').status, 'PASS')
})

/* ---------------------------------------------------------- public origin */

test('a base URL must be absolute, scheme-carrying and free of a query', () => {
  assert.equal(publicBaseUrlProblem('https://app.salisauto.app'), null)
  assert.equal(publicBaseUrlProblem('https://app.salisauto.app/portal/'), null)
  assert.match(publicBaseUrlProblem('app.salisauto.app'), /absolute URL/)
  assert.match(publicBaseUrlProblem('ftp://app.salisauto.app'), /http or https/)
  assert.match(publicBaseUrlProblem('https://user:pass@app.salisauto.app'), /credentials/)
  assert.match(publicBaseUrlProblem('https://app.salisauto.app/?next=1'), /query string or fragment/)
  assert.match(publicBaseUrlProblem('https://app.salisauto.app/#/login'), /query string or fragment/)
  /* Loopback and single-label hosts are shapes the pre-flight accepts: they are
   * judged by `inspectPublicOrigin`, which knows whether this is production. */
  assert.equal(publicBaseUrlProblem('http://localhost:5173'), null)
  assert.equal(publicBaseUrlProblem('https://intranet'), null)
  assert.match(publicBaseUrlProblem('http://app.salisauto.app', { requireHttps: true }), /must use https/)
  assert.equal(publicBaseUrlProblem('', {}), 'is empty')
})

test('the links are built on the origin, with the base path, exactly once', () => {
  assert.equal(linkFrom('https://app.salisauto.app/', '/reset-password?token=T'), 'https://app.salisauto.app/reset-password?token=T')
  assert.equal(linkFrom('https://app.salisauto.app/portal/', '/invite-acceptance?token=T'), 'https://app.salisauto.app/portal/invite-acceptance?token=T')
  assert.equal(linkFrom('https://app.salisauto.app/portal', '/reset-password?token=T'), 'https://app.salisauto.app/portal/reset-password?token=T')
})

test('an empty origin is refused while email is on, and skipped while it is off', () => {
  const on = inspectPublicOrigin({ ...GOOD_ENV, APP_PUBLIC_URL: '' })
  assert.equal(on.status, 'FAIL')
  assert.match(on.detail, /bare path/)
  const off = inspectPublicOrigin({ ...GOOD_ENV, APP_PUBLIC_URL: '', EMAIL_TRANSPORT: 'unconfigured' })
  assert.equal(off.status, 'SKIP')
})

test('the origin report carries both links the server will mail', () => {
  const result = inspectPublicOrigin({ ...GOOD_ENV, APP_PUBLIC_URL: 'https://app.salisauto.app/portal/' })
  assert.equal(result.status, 'PASS')
  assert.ok(result.notes.includes('reset link: https://app.salisauto.app/portal/reset-password?token=TOKEN'))
  assert.ok(result.notes.includes('invite link: https://app.salisauto.app/portal/invite-acceptance?token=TOKEN'))
  assert.ok(result.notes.some((note) => note.includes('base path /portal/')))
})

test('http is refused in production and only noted elsewhere', () => {
  const production = inspectPublicOrigin({ ...GOOD_ENV, APP_PUBLIC_URL: 'http://app.salisauto.app' })
  assert.equal(production.status, 'FAIL')
  assert.match(production.detail, /must use https/)
  const development = inspectPublicOrigin({
    ...GOOD_ENV,
    NODE_ENV: 'development',
    APP_PUBLIC_URL: 'http://localhost:5173',
    CORS_ORIGINS: 'http://localhost:5173',
  })
  assert.equal(development.status, 'PASS')
  assert.ok(development.notes.some((note) => note.includes('correct for development')))
})

test('a loopback or single-label origin is refused in production', () => {
  for (const value of ['https://localhost:5173', 'https://intranet', 'https://127.0.0.1:8443', 'https://10.0.0.5']) {
    const result = inspectPublicOrigin({ ...GOOD_ENV, APP_PUBLIC_URL: value })
    assert.equal(result.status, 'FAIL', value)
    assert.match(result.detail, /no customer can reach/)
  }
})

test('a test host is refused in production rather than mailed to a customer', () => {
  const result = inspectPublicOrigin({ ...GOOD_ENV, APP_PUBLIC_URL: 'https://app.salisauto.test' })
  assert.equal(result.status, 'FAIL')
  assert.match(result.detail, /test or placeholder host/)
})

test('an origin the API does not allow is a failure, because the reset page calls it', () => {
  const blocked = inspectPublicOrigin({ ...GOOD_ENV, CORS_ORIGINS: 'https://admin.salisauto.app' })
  assert.equal(blocked.status, 'FAIL')
  assert.match(blocked.detail, /CORS_ORIGINS does not allow/)
  const allowed = inspectPublicOrigin({ ...GOOD_ENV, CORS_ORIGINS: 'https://admin.salisauto.app, https://app.salisauto.app' })
  assert.equal(allowed.status, 'PASS')
})

/* ------------------------------------------------------------- transport */

test('the transport refuses a configuration that would send a token in clear', () => {
  assert.equal(inspectTransport({ ...GOOD_ENV, EMAIL_TRANSPORT: 'unconfigured' }).status, 'SKIP')
  assert.equal(inspectTransport({ ...GOOD_ENV, SMTP_HOST: '' }).status, 'FAIL')
  assert.equal(inspectTransport({ ...GOOD_ENV, SMTP_HOST: 'https://relay.example.sa' }).status, 'FAIL')
  const clear = inspectTransport({ ...GOOD_ENV, SMTP_SECURE: 'false', SMTP_REQUIRE_TLS: 'false' })
  assert.equal(clear.status, 'FAIL')
  assert.match(clear.detail, /in clear/)
  assert.equal(inspectTransport({ ...GOOD_ENV, SMTP_PASSWORD: '' }).status, 'FAIL')
  assert.equal(inspectTransport({ ...GOOD_ENV, SMTP_SECURE: 'true', SMTP_REQUIRE_TLS: 'false' }).status, 'PASS')
  assert.ok(inspectTransport({ ...GOOD_ENV, SMTP_PORT: '25' }).notes.some((note) => note.includes('commonly blocked')))
})

/* ------------------------------------------------------------------- SPF */

test('SPF must exist, exactly once, with a default that is not +all', () => {
  assert.equal(inspectSpfRecords([], null).status, 'FAIL')
  assert.equal(inspectSpfRecords([['v=spf1 a -all'], ['v=spf1 mx -all']], null).status, 'FAIL')
  const plusAll = inspectSpfRecords([['v=spf1 include:amazonses.com +all']], null)
  assert.equal(plusAll.status, 'FAIL')
  assert.match(plusAll.detail, /every host on the internet/)
  assert.equal(inspectSpfRecords([['v=spf1 include:amazonses.com']], null).status, 'FAIL')
  assert.equal(inspectSpfRecords([['v=spf1 all']], null).status, 'FAIL')
})

test('SPF softfail is a warning and hardfail is a pass, with mechanisms named', () => {
  const soft = inspectSpfRecords([['v=spf1 include:amazonses.com ~all']], null)
  assert.equal(soft.status, 'WARN')
  assert.match(soft.detail, /include/)
  const hard = inspectSpfRecords([['v=spf1 ip4:203.0.113.9 include:_spf.relay.sa -all']], null)
  assert.equal(hard.status, 'PASS')
  assert.match(hard.detail, /ip4/)
  assert.match(hard.detail, /-all/)
})

test('the relay’s documented include must be present when the operator names it', () => {
  assert.equal(inspectSpfRecords([['v=spf1 include:amazonses.com -all']], 'amazonses.com').status, 'PASS')
  const missing = inspectSpfRecords([['v=spf1 include:mailgun.org -all']], 'amazonses.com')
  assert.equal(missing.status, 'FAIL')
  assert.match(missing.detail, /does not include the relay's documented sender/)
})

test('a record that costs more than ten lookups is flagged before a receiver is', () => {
  const many = Array.from({ length: 11 }, (_, index) => `include:relay${index}.example.sa`).join(' ')
  const result = inspectSpfRecords([[`v=spf1 ${many} -all`]], null)
  assert.equal(result.status, 'PASS')
  assert.ok(result.notes.some((note) => note.includes('10')))
})

test('SPF chunks split across strings are read as one record', () => {
  const result = inspectSpfRecords([['v=spf1 include:amazon', 'ses.com -all']], null)
  assert.equal(result.status, 'PASS')
})

/* ----------------------------------------------------------------- DMARC */

test('a missing DMARC record is a failure; none is a warning; quarantine and reject pass', () => {
  assert.equal(inspectDmarcRecord(null).status, 'FAIL')
  assert.equal(inspectDmarcRecord('v=DMARC1; p=none; rua=mailto:d@example.sa').status, 'WARN')
  assert.match(inspectDmarcRecord('v=DMARC1; p=none').detail, /blocks nothing/)
  assert.equal(inspectDmarcRecord('v=DMARC1; p=quarantine; rua=mailto:d@example.sa').status, 'PASS')
  assert.equal(inspectDmarcRecord('v=DMARC1; p=reject; rua=mailto:d@example.sa').status, 'PASS')
})

test('DMARC needs a policy and says what to fix when it has none', () => {
  assert.equal(inspectDmarcRecord('v=DMARC1; rua=mailto:d@example.sa').status, 'FAIL')
  assert.equal(inspectDmarcRecord('v=DMARC1; p=blocked').status, 'FAIL')
  const noReports = inspectDmarcRecord('v=DMARC1; p=reject')
  assert.equal(noReports.status, 'PASS')
  assert.ok(noReports.notes.some((note) => note.includes('rua')))
  assert.ok(inspectDmarcRecord('v=DMARC1; p=reject; pct=50').notes.some((note) => note.includes('pct=50')))
  const misordered = inspectDmarcRecord('p=reject; v=DMARC1')
  assert.ok(misordered.notes.some((note) => note.includes('first tag')))
})

/* ------------------------------------------------------------------ DKIM */

test('DKIM is skipped rather than guessed when no selector is supplied', async () => {
  const report = await checkSendingDomain({ env: GOOD_ENV, ...zone(GOOD_ZONE) })
  assert.equal(statusOf(report.results, 'dkim'), 'SKIP')
  assert.match(report.results.find((entry) => entry.id === 'dkim').detail, /not guessable/)
})

test('a DKIM key is read directly, through a CNAME, and a revoked key is refused', async () => {
  const direct = await checkSendingDomain({ env: { ...GOOD_ENV, DKIM_SELECTOR: 's1' }, ...zone(GOOD_ZONE) })
  assert.equal(statusOf(direct.results, 'dkim'), 'PASS')

  const viaAlias = await checkSendingDomain({
    env: { ...GOOD_ENV, DKIM_SELECTOR: 's2' },
    ...zone(
      { ...GOOD_ZONE, 's2.dkim.relay.sa': [['v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GN']] },
      { 's2._domainkey.salisauto.app': 's2.dkim.relay.sa' },
    ),
  })
  assert.equal(statusOf(viaAlias.results, 'dkim'), 'PASS')
  assert.match(viaAlias.results.find((entry) => entry.id === 'dkim').detail, /CNAME/)

  const revoked = await checkSendingDomain({
    env: { ...GOOD_ENV, DKIM_SELECTOR: 's1' },
    ...zone({ ...GOOD_ZONE, 's1._domainkey.salisauto.app': [['v=DKIM1; p=']] }),
  })
  assert.equal(statusOf(revoked.results, 'dkim'), 'FAIL')
  assert.match(revoked.results.find((entry) => entry.id === 'dkim').detail, /revoked/)

  const absent = await checkSendingDomain({ env: { ...GOOD_ENV, DKIM_SELECTOR: 's3' }, ...zone(GOOD_ZONE) })
  assert.equal(statusOf(absent.results, 'dkim'), 'FAIL')
})

/* ------------------------------------------------------------- whole run */

test('a fully published domain passes every check', async () => {
  const report = await checkSendingDomain({ env: { ...GOOD_ENV, DKIM_SELECTOR: 's1' }, ...zone(GOOD_ZONE) })
  assert.equal(report.ok, true, JSON.stringify(report.results, null, 2))
  assert.equal(report.domain, 'salisauto.app')
  assert.equal(report.summary.failed, 0)
})

test('DMARC published at the organisational domain is read there, and said so', async () => {
  const report = await checkSendingDomain({
    env: { ...GOOD_ENV, EMAIL_FROM: 'no-reply@mail.salisauto.app', DKIM_SELECTOR: 's1' },
    ...zone({
      'mail.salisauto.app': [['v=spf1 include:amazonses.com -all']],
      '_dmarc.salisauto.app': [['v=DMARC1; p=reject; rua=mailto:dmarc@salisauto.app']],
      's1._domainkey.mail.salisauto.app': [['v=DKIM1; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GN']],
    }),
  })
  const dmarc = report.results.find((entry) => entry.id === 'dmarc')
  assert.equal(dmarc.status, 'PASS')
  assert.ok(dmarc.notes.some((note) => note.includes('organisational domain _dmarc.salisauto.app')))
})

test('--no-dns checks the environment and admits it looked at no DNS', async () => {
  const report = await checkSendingDomain({ env: GOOD_ENV, dns: false })
  assert.equal(statusOf(report.results, 'dns'), 'SKIP')
  assert.equal(report.results.some((entry) => entry.id === 'spf'), false)
})

test('a named domain overrides the one in EMAIL_FROM', async () => {
  const report = await checkSendingDomain({ env: GOOD_ENV, domain: 'salisauto.app', ...zone(GOOD_ZONE) })
  assert.equal(report.domain, 'salisauto.app')
  assert.equal(statusOf(report.results, 'spf'), 'PASS')
})

/* ------------------------------------------------------------- evidence */

test('the report never carries the password, the mailbox or a token', async () => {
  const env = {
    ...GOOD_ENV,
    EMAIL_FROM: '"SALIS AUTO" <finance.department@salisauto.app>',
    APP_PUBLIC_URL: 'https://app.salisauto.app/portal/',
    SMTP_PASSWORD: 'super-secret-relay-password',
    DKIM_SELECTOR: 's1',
  }
  const report = await checkSendingDomain({ env, ...zone(GOOD_ZONE) })
  const text = `${formatReport(report)}\n${JSON.stringify(report)}`
  assert.equal(text.includes('super-secret-relay-password'), false)
  assert.equal(text.includes('finance.department'), false)
  assert.equal(text.includes('salisauto.app'), true, 'the domain itself is the useful fact')
})

test('the boot check and this pre-flight still refuse the same URL shapes', async () => {
  /* Two copies of one rule — one TypeScript at boot, one JavaScript for the
   * operator. Reading the server file is what stops them drifting: a message
   * changed in one place and not the other fails here. */
  const source = await readFile(new URL('../../server/src/security/public-base-url.ts', import.meta.url), 'utf8')
  for (const phrase of ['must use https', 'must not carry a query string or fragment', 'must not carry credentials', 'single-label host']) {
    assert.ok(source.includes(phrase), `server/src/security/public-base-url.ts no longer says: ${phrase}`)
  }
  assert.equal(publicBaseUrlProblem('https://app.salisauto.app'), null)
  const shapes = [
    ['https://user:pass@app.salisauto.app', /credentials/],
    ['https://app.salisauto.app/?a=1', /query string or fragment/],
  ]
  for (const [value, expected] of shapes) {
    assert.match(publicBaseUrlProblem(value), expected)
  }
})
