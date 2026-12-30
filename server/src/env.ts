/** Configuration, validated once at boot.
 *
 *  Every secret comes from the environment. There is no default literal for
 *  one: a missing `JWT_SECRET` stops the process here rather than letting the
 *  API run on a value an attacker can read in the repository. */
import { readFileSync } from 'node:fs'
import { isIP } from 'node:net'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { parseKeyring } from './security/field-crypto'
import { publicBaseUrlProblem, publicHostProblem } from './security/public-base-url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Reads `server/.env` into `process.env` without overwriting anything already
 *  set, so a real deployment's environment always wins over a developer's file.
 *  The file itself is git-ignored; only `.env.example` is committed. */
export function loadDotEnvFile(file = resolve(ROOT, '.env')): void {
  let contents: string
  try {
    contents = readFileSync(file, 'utf8')
  } catch {
    return
  }
  for (const line of contents.split('\n')) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
    if (!match?.[1]) continue
    if (process.env[match[1]] !== undefined) continue
    process.env[match[1]] = (match[2] ?? '').replace(/^["']|["']$/g, '')
  }
}

/** Where this process is running. `NODE_ENV` says *how* the code behaves
 *  (development conveniences, test shortcuts, production hardening) and keeps
 *  its three values; `APP_ENV` says *which environment* it is, which `NODE_ENV`
 *  cannot: stage, delivery and production all run with `NODE_ENV=production`
 *  and the same hardening, and differ only in their data, hosts and secrets.
 *
 *    local       a developer machine
 *    test        an automated test run
 *    stage       internal testing; deployed from every merge
 *    delivery    client acceptance; deployed from a release candidate
 *    production  real customers
 */
export const APP_ENVS = ['local', 'test', 'stage', 'delivery', 'production'] as const
export type AppEnv = (typeof APP_ENVS)[number]

/** The seed's primary demo organization (`scripts/seed.ts` `SEED.orgId`),
 *  named here rather than imported — `src/` never depends on the seed script.
 *  Development and test fall back to it for `PUBLIC_LEAD_ORG_ID`; production is
 *  refused if it is still set to it. */
const DEV_PUBLIC_LEAD_ORG_ID = '01JAAAAAAAAAAAAAAAAAAAAAA1'

/** Is this `PUBLIC_LEAD_ORG_ID` a placeholder rather than a real organization?
 *
 *  The demo org id above is one, but it is not the likely one: the first-deploy
 *  instructions (`deploy/stack/README.md`, `PRODUCTION_SETUP_CHECKLIST.md`)
 *  tell an operator to write `00000000000000000000000000` into `.env`, boot
 *  once, then replace it with a real id. Checking only the demo id let that
 *  placeholder through — 26 characters, so the schema accepted it — and the API
 *  booted clean while every public lead failed its foreign key at insert time.
 *  Nothing surfaced until a real visitor used the marketing form.
 *
 *  A single repeated character covers the zeros and anything else typed to fill
 *  the field (`AAA…`, `XXX…`). No real ULID looks like that: it ends in 80 bits
 *  of randomness, so the odds of one are not worth a narrower rule. */
function isPlaceholderOrgId(value: string): boolean {
  return value === DEV_PUBLIC_LEAD_ORG_ID || /^(.)\1*$/.test(value)
}

/** The `proxy-addr` presets Fastify's `trustProxy` accepts by name. */
const PROXY_PRESETS = new Set(['loopback', 'linklocal', 'uniquelocal'])

/** An IPv4/IPv6 address, optionally with a `/prefix` in range for its family,
 *  or one of the named presets. Anything else would be handed to `proxy-addr`,
 *  which throws on it at boot with a less useful message — or, worse, a typo
 *  that parsed as something unintended would trust the wrong peer. */
function isTrustedProxyEntry(entry: string): boolean {
  if (PROXY_PRESETS.has(entry)) return true
  const [address, prefix, ...rest] = entry.split('/')
  if (rest.length > 0 || !address) return false
  const family = isIP(address)
  if (family === 0) return false
  if (prefix === undefined) return true
  if (!/^\d{1,3}$/.test(prefix)) return false
  return Number(prefix) <= (family === 4 ? 32 : 128)
}

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** Which environment this is — see `APP_ENVS`. Optional: when unset it is
   *  derived from `NODE_ENV` in `loadEnv` (development → local, test → test,
   *  production → production), so nothing that runs today has to set it. */
  APP_ENV: z.preprocess((v) => (v === '' ? undefined : v), z.enum(APP_ENVS).optional()),
  /** Bearer token a scraper sends to `GET /metrics`. Empty (the default)
   *  leaves the endpoint answering 404. The production length rule lives with
   *  the plugin that enforces it (`observability/plugin.ts`). */
  METRICS_TOKEN: z.string().default(''),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_ADMIN_URL: z.string().optional(),
  /** Connections this process holds open. Raised from 10 to 25 (2026-11-14):
   *  ten connections at a ~120ms query is a ceiling of roughly 80 queries a
   *  second, and a page view costs several, so 100 concurrent users reached it.
   *  **This is half of a pair.** Alert A-16 watches instances x DATABASE_POOL_MAX
   *  against the server's `max_connections`; raising this without raising that
   *  trades a queue inside the pool for connection refusals at the database. */
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(25),

  JWT_SECRET: z.string().optional(),
  JWT_ISSUER: z.string().default('salis-auto'),
  JWT_AUDIENCE: z.string().default('salis-auto-api'),

  CORS_ORIGINS: z.string().default(''),
  /** Requests a minute per `orgId:ip` before 429. Raised from 300 to 1200
   *  (2026-11-14): the key pairs one org with one address, so a whole workshop
   *  behind a single NAT'd connection shares one bucket, and 25 staff at a
   *  normal 15-20 requests a minute each already exceeded 300 — legitimate use
   *  throttling itself, which reads as the app being broken.
   *  This is the general authenticated-traffic budget, NOT the credential
   *  defence: `AUTH_RATE_LIMIT_PER_MINUTE` (20) and `LOGIN_RATE_LIMIT_PER_MINUTE`
   *  (10) are separate, per-IP, and deliberately untouched.
   *  The real fix for the NAT case is keying on the authenticated user rather
   *  than the address; this is a bigger bucket, not that change. */
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(1200),
  /** Which peers may tell this process the client's address (S0-T10).
   *  `request.ip` keys the rate limiter, and is the IP written into the audit
   *  log, the session row and the request log. Trusting `X-Forwarded-For` from
   *  anyone — the old unconditional `trustProxy: true` — let every client name
   *  its own address: a fresh rate-limit bucket per request, and a forged IP in
   *  the audit trail. So the default is **false** in every environment:
   *  `request.ip` is the socket peer. A deployment behind a reverse proxy sets
   *  this to the proxy's address(es)/CIDR(s); `true` trusts every hop and is
   *  safe only when the API is unreachable except through the proxy.
   *
   *  **A hop count is refused, not accepted.** Fastify 5.12 deliberately fails
   *  closed on a numeric `trustProxy` — a hop count cannot validate the
   *  immediate peer, so a direct client could spoof by sending enough hops —
   *  and trusts nothing at all. Accepting `TRUST_PROXY=1` here would boot
   *  cleanly and then silently ignore it, so every client would share the
   *  proxy's IP. Better to fail boot and say what to write instead. (`0` is
   *  read as `false`, which is what it would mean.) Parsed to the
   *  `boolean | string[]` Fastify's `trustProxy` option takes. */
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((raw, ctx): boolean | string[] => {
      const value = (raw ?? '').trim()
      if (value === '' || value.toLowerCase() === 'false' || value === '0') return false
      if (value.toLowerCase() === 'true') return true
      if (/^\d+$/.test(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            'a hop count is not supported (Fastify ignores it and trusts nothing); ' +
            'set the proxy addresses/CIDRs, e.g. TRUST_PROXY=10.0.0.0/8, or true',
        })
        return z.NEVER
      }
      const entries = value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)
      const rejected = entries.filter((entry) => !isTrustedProxyEntry(entry))
      if (entries.length === 0 || rejected.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            'must be true, false, or a comma-separated list of IPs/CIDRs' +
            ` (rejected: ${rejected.join(', ')})`,
        })
        return z.NEVER
      }
      return entries
    }),

  /** The organization a public, unauthenticated marketing lead lands in
   *  (F-025). The caller never chooses an org; every public lead is written to
   *  exactly this one, so a public POST can never escalate into another
   *  tenant. Development and test fall back to the primary demo org so the
   *  endpoint works out of the box. **Production must name its own org, or the
   *  process refuses to start** (S0-T11, `loadEnv`): a public POST written to
   *  the demo id in production is either a foreign-key failure or a lead in the
   *  wrong tenant, and failing boot is louder than a route that quietly 404s.
   *  An empty value (`PUBLIC_LEAD_ORG_ID=` in `.env`) counts as unset. */
  PUBLIC_LEAD_ORG_ID: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().length(26, 'must be a 26-character organization id').optional(),
  ),
  /** Lets production boot with a placeholder `PUBLIC_LEAD_ORG_ID`, for the one
   *  deploy that has to happen before a real organization exists.
   *
   *  The first organization is made through public sign-up against the running
   *  API (`PRODUCTION_SETUP_CHECKLIST.md` step 6, `deploy/stack/README.md`
   *  §4), so the very first boot cannot name an org that does not exist yet.
   *  Without this escape hatch, refusing the placeholder would make the
   *  documented first deploy impossible. With it, the refusal is the default
   *  and skipping it is a deliberate, visible line in `.env` that the same
   *  runbook tells the operator to delete on the next deploy. */
  PUBLIC_LEAD_BOOTSTRAP: z
    .string()
    .optional()
    .transform((raw) => (raw ?? '').trim().toLowerCase() === 'true'),
  /** O1 (P0-1): the Odoo chart-of-accounts importer's REAL run. The importer
   *  matches account groups by code prefix and renames existing groups, which
   *  has silently renamed real groups (Equity → "Expenses"); until that
   *  matching is reworked, committing an import is refused outright. The dry
   *  run stays open — it writes nothing and is how the rework is being judged.
   *  Default off: absent, empty or any value other than `true` means off. */
  ODOO_IMPORT_ENABLED: z
    .string()
    .optional()
    .transform((raw) => (raw ?? '').trim().toLowerCase() === 'true'),
  /** Tight per-IP ceiling for the public lead form, independent of the
   *  authenticated API's budget. A contact form does not get 300 requests a
   *  minute from one address without being abuse. */
  PUBLIC_LEAD_RATE_LIMIT: z.coerce.number().int().min(1).default(5),

  /** When a commercial registration number becomes *held* — exclusive to one
   *  registration (`drizzle/0180`, `CR_CLAIM_POLICIES` in the contract).
   *  `verified_only` is the default: a submitted number holds nothing, and only
   *  a verified legal registration is exclusive. The other two are built and
   *  switched on by changing this value, not by a code change. */
  CR_CLAIM_POLICY: z.preprocess(
    /* `.env.example` lists the name with no value, and a copied file must boot:
     * an empty string means "not set", which is the default policy. */
    (value) => (value === '' ? undefined : value),
    z.enum(['first_claim', 'verified_only', 'dispute']).default('verified_only'),
  ),

  /** Where inspection-media files (`server/src/storage/media.ts`) are written.
   *  Relative paths resolve against the server package root. Not committed —
   *  `var/` is gitignored the same way `.env` is, and a real deployment points
   *  this at a persistent volume. */
  MEDIA_STORAGE_DIR: z.string().default('var/inspection-media'),

  /** The ZATCA VAT rate, in basis points, as the tax-return endpoint reports it
   *  (§A37). Configuration, not a literal in a handler: a Saudi rate change is a
   *  deployment setting, and the figure the return endpoint echoes always names
   *  the rate it was computed under. Defaults to the contract's standard rate
   *  (1500 bps = 15%), the same constant `computeInvoiceTotals` charges at. */
  VAT_RATE_BPS: z.coerce.number().int().min(0).max(10_000).default(1500),

  // ── BLK-013 wave 2 · pack AH2 ──
  /** Where uploaded documents (`server/src/storage/documents.ts`) are written.
   *  Same rules as `MEDIA_STORAGE_DIR`: relative to the server package root,
   *  gitignored under `var/`, a persistent volume in a real deployment. */
  DOCUMENT_STORAGE_DIR: z.string().default('var/documents'),
  /** Where approval links point. The route appends `?token=…` to this base so
   *  a deployment behind a different origin (or a feature-flagged rewrite)
   *  does not have to recompile. Defaults to a sensible dev-time target on the
   *  customer-portal route. */
  APPROVAL_LINK_URL_BASE: z
    .string()
    .url()
    .superRefine((value, context) => {
      /* Appending `?token=…` to a base that already carries a query or a
       * fragment produces a link the approval screen cannot read. Refused in
       * every environment: it is always broken, not just in production. */
      const problem = publicBaseUrlProblem(value)
      if (problem) context.addIssue({ code: z.ZodIssueCode.custom, message: problem })
    })
    .default('http://localhost:5173/estimate-approval'),

  /** Where vehicle-history share links point — the page a buyer lands on.
   *  Same contract as `APPROVAL_LINK_URL_BASE`: the create route appends
   *  `?token=…`. Defaults to the dev-time public route,
   *  `/shared-vehicle-history` (app `screens/public/SharedVehicleHistory`).
   *  Not `/vehicle-history`: that is the staff timeline behind sign-in, and a
   *  buyer sent there only ever sees the login screen. */
  VEHICLE_HISTORY_URL_BASE: z
    .string()
    .url()
    .default('http://localhost:5173/shared-vehicle-history'),

  /** Tight per-IP ceiling on the unauthenticated history-read route. The token
   *  in the URL is the only credential, so the route's budget must not be the
   *  authenticated API's: a forwarded link that keeps being opened is one
   *  thing, a probed endpoint is another, and this is what makes the latter
   *  expensive. */
  PUBLIC_HISTORY_RATE_LIMIT: z.coerce.number().int().min(1).default(30),

  // ── OC-02 · field-level encryption ──
  /** Master keys for the sealed identifier columns
   *  (`security/encrypted-fields.ts`), as `<version>:<key>` pairs:
   *  `FIELD_ENCRYPTION_KEYS=1:<32 bytes base64>,2:<32 bytes base64>`.
   *
   *  **Every version that still appears in a stored value must be listed**, not
   *  just the current one, or reads of rows written under a dropped key fail —
   *  which is the correct behaviour (the data is unrecoverable without it) but
   *  is not something to discover at read time. `scripts/reencrypt-fields.ts`
   *  is what retires a version safely.
   *
   *  Deliberately separate from `AUTH_ENCRYPTION_KEY`: that key seals auth
   *  material and rotates on its own schedule, and an operator debugging SSO
   *  should not thereby hold every identifier in the tenant.
   *
   *  Required in production. Outside production, an absent value makes
   *  `fieldCrypto()` mint a random key for the lifetime of the process — see
   *  that function for why that is safe for a test run and loud in a dev one.
   *  There is no default literal, here or anywhere: a committed key is not a
   *  key. */
  FIELD_ENCRYPTION_KEYS: z.string().default(''),
  /** Which version of `FIELD_ENCRYPTION_KEYS` new values are sealed under.
   *  Older versions stay readable; rotation is "add the new key, point this at
   *  it, run `reencrypt-fields`, then drop the old key". */
  FIELD_ENCRYPTION_KEY_VERSION: z.coerce.number().int().min(1).default(1),
})

/** `PUBLIC_LEAD_ORG_ID` is optional in the schema but always resolved by
 *  `loadEnv`, so consumers see a string. */
export type Env = Omit<z.infer<typeof schema>, 'PUBLIC_LEAD_ORG_ID' | 'APP_ENV'> & {
  PUBLIC_LEAD_ORG_ID: string
  /** Always resolved by `loadEnv`: the value given, or the one `NODE_ENV` implies. */
  APP_ENV: AppEnv
  corsOrigins: string[]
}

let cached: Env | null = null

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  if (source === process.env) loadDotEnvFile()
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Invalid environment: ${detail}`)
  }
  const value = parsed.data
  const appEnv: AppEnv =
    value.APP_ENV ?? (value.NODE_ENV === 'production' ? 'production' : value.NODE_ENV === 'test' ? 'test' : 'local')
  /* A deployed environment without production hardening is the mistake this
   * pairing exists to stop: stage and delivery hold real client-facing hosts
   * and must refuse weak secrets exactly as production does. */
  if (appEnv !== 'local' && appEnv !== 'test' && value.NODE_ENV !== 'production') {
    throw new Error(`APP_ENV=${appEnv} requires NODE_ENV=production (got ${value.NODE_ENV})`)
  }
  if (value.NODE_ENV === 'production' && !value.JWT_SECRET) {
    throw new Error('JWT_SECRET is required outside development')
  }
  /* HS256 with a short key is brute-forceable offline from any one token, and a
   * forged token is every role in every tenant. Bytes, not characters, because
   * the key is the UTF-8 encoding. Non-production is left alone so CI's
   * `ci-test-secret` keeps working. */
  if (value.NODE_ENV === 'production' && Buffer.byteLength(value.JWT_SECRET ?? '', 'utf8') < 32) {
    throw new Error(
      'JWT_SECRET must be at least 32 bytes in production (HS256 key strength); ' +
        'generate one with `openssl rand -base64 48`',
    )
  }
  if (value.NODE_ENV === 'production') {
    if (!value.PUBLIC_LEAD_ORG_ID) {
      throw new Error(
        'PUBLIC_LEAD_ORG_ID is required in production: name the organization public ' +
          'marketing leads are written to. Outside production it defaults to the demo org.',
      )
    }
    /* The bootstrap flag excuses the fill-in placeholder, which is what the
     * first deploy actually needs, and never the demo org: that one is
     * left-over development config, not a step in standing production up. */
    const isDemo = value.PUBLIC_LEAD_ORG_ID === DEV_PUBLIC_LEAD_ORG_ID
    const excused = value.PUBLIC_LEAD_BOOTSTRAP && !isDemo
    if (isPlaceholderOrgId(value.PUBLIC_LEAD_ORG_ID) && !excused) {
      const which = isDemo ? 'the demo organization' : 'a placeholder, not an organization id'
      throw new Error(
        `PUBLIC_LEAD_ORG_ID is still ${which}; production must name its own. ` +
          'Register the organization, then put its 26-character id here: a public lead ' +
          'written to an org that does not exist fails its foreign key at insert time, ' +
          'and nothing would surface until a visitor used the marketing form. ' +
          'On the first deploy, before any organization exists, set ' +
          'PUBLIC_LEAD_BOOTSTRAP=true and remove it once the real id is in place.',
      )
    }
    /* Production will not run without the field keys. The alternative — boot,
     * then mint an ephemeral key like development does — would write rows no
     * later process could read, and would do it quietly. */
    if (!value.FIELD_ENCRYPTION_KEYS.trim()) {
      throw new Error(
        'FIELD_ENCRYPTION_KEYS is required in production: the sealed identifier columns ' +
          '(drivers.iqama_number, drivers.licence_number, ' +
          'vehicle_driver_documents.reference_number) cannot be read or written without it. ' +
          'Generate one with `openssl rand -base64 32` and set FIELD_ENCRYPTION_KEYS=1:<key>.',
      )
    }
  }
  /* The approval link is texted to a customer, so in production it must be a
   * host their phone can reach over https. Left at the development default it
   * would send every customer a `http://localhost:5173` link — a message that
   * went out, looks sent, and cannot be opened. */
  if (value.NODE_ENV === 'production') {
    const approvalProblem =
      publicHostProblem(value.APPROVAL_LINK_URL_BASE) ??
      publicBaseUrlProblem(value.APPROVAL_LINK_URL_BASE, { requireHttps: true })
    if (approvalProblem) {
      throw new Error(
        `APPROVAL_LINK_URL_BASE ${approvalProblem}. The estimate approval link is sent to ` +
          'customers, so production must name the public URL of the approval screen ' +
          '(for example https://app.example.sa/estimate-approval).',
      )
    }
  }
  /* A malformed keyring fails boot rather than the first driver write, in
   * every environment. `parseKeyring`'s messages name the offending version
   * and never echo key material. */
  if (value.FIELD_ENCRYPTION_KEYS.trim()) {
    parseKeyring(value.FIELD_ENCRYPTION_KEYS, String(value.FIELD_ENCRYPTION_KEY_VERSION))
  }
  /* The approval link carries a single-use token in its query string, so its
   * base must be an absolute URL a customer can reach and must not carry a
   * query or a fragment of its own — the route appends `?token=…` to it. The
   * structural rules hold in every environment; the public-host and https
   * rules are production's, because a development machine is `http://localhost`. */
  const approvalBase = value.APPROVAL_LINK_URL_BASE
  const baseProblem = publicBaseUrlProblem(approvalBase)
  if (baseProblem) {
    throw new Error(
      `APPROVAL_LINK_URL_BASE ${baseProblem}. It is the base a reset or invite link is built from, ` +
        'and a token in that link is a credential.',
    )
  }
  if (value.NODE_ENV === 'production') {
    const hostProblem = publicHostProblem(approvalBase)
    if (hostProblem) {
      throw new Error(
        `APPROVAL_LINK_URL_BASE ${hostProblem}. A production link must reach a customer, not this machine.`,
      )
    }
    const schemeProblem = publicBaseUrlProblem(approvalBase, { requireHttps: true })
    if (schemeProblem) {
      throw new Error(`APPROVAL_LINK_URL_BASE ${schemeProblem}.`)
    }
  }
  /* The vehicle-history share link carries a single-use token in its query
   * string just as the approval link does, so the same rules hold: structural
   * in every environment, public host and https in production. */
  const historyBase = value.VEHICLE_HISTORY_URL_BASE
  const historyBaseProblem = publicBaseUrlProblem(historyBase)
  if (historyBaseProblem) {
    throw new Error(
      `VEHICLE_HISTORY_URL_BASE ${historyBaseProblem}. It is the base a vehicle-history share link is built from, ` +
        'and a token in that link is a credential.',
    )
  }
  if (value.NODE_ENV === 'production') {
    const historyHostProblem = publicHostProblem(historyBase)
    if (historyHostProblem) {
      throw new Error(
        `VEHICLE_HISTORY_URL_BASE ${historyHostProblem}. A production share link must reach a buyer, not this machine.`,
      )
    }
    const historySchemeProblem = publicBaseUrlProblem(historyBase, { requireHttps: true })
    if (historySchemeProblem) {
      throw new Error(`VEHICLE_HISTORY_URL_BASE ${historySchemeProblem}.`)
    }
  }
  return {
    ...value,
    PUBLIC_LEAD_ORG_ID: value.PUBLIC_LEAD_ORG_ID ?? DEV_PUBLIC_LEAD_ORG_ID,
    APP_ENV: appEnv,
    corsOrigins: value.CORS_ORIGINS.split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  }
}

export function env(): Env {
  cached ??= loadEnv()
  return cached
}

/** Test helper — lets a suite build an app against an ephemeral database. */
export function setEnv(value: Env): void {
  cached = value
}
