#!/usr/bin/env node
/** Staging configuration check (MVP-06, DEF-092).
 *
 *  The staging workflows read their database credentials from repository
 *  Actions secrets, which are write-only: an agent cannot read them, and a
 *  truncated value is only discovered when `psql` fails with something that
 *  names no cause. DEF-092 is exactly that failure — the stored
 *  `STAGING_DATABASE_ADMIN_URL` lost its `postgresql://<user>:<password>@`
 *  head, so libpq read the rest in keyword/value mode and took a fragment for
 *  a hostname.
 *
 *  This tool is the pre-flight the authorized operator runs before dispatching
 *  a staging workflow, and the guard the workflows run before `psql`:
 *
 *    node tools/staging/staging-config-check.mjs                # check the staging values in the environment
 *    node tools/staging/staging-config-check.mjs --urls-only    # the two connection strings only (db setup)
 *    node tools/staging/staging-config-check.mjs --uat-only      # the UAT password only
 *    node tools/staging/staging-config-check.mjs --inventory     # names the workflows read vs the inventory
 *    node tools/staging/staging-config-check.mjs --json          # machine-readable evidence
 *
 *  WHAT IT NEVER DOES
 *
 *  It never prints, echoes, slices, hashes or writes a secret value. Every
 *  message is static text plus booleans, so its output can go into a run log,
 *  an issue or the evidence file unchanged. It opens no socket: connectivity
 *  is proved by the workflows (`staging-db-setup.yml`, `staging-uat-tenant.yml`)
 *  against the real host, not by a local guess.
 *
 *  WHAT IT CHECKS
 *
 *  - Presence of the two connection strings and the UAT password.
 *  - Connection-string shape: the `postgresql://` (or `postgres://`) scheme,
 *    a user, a password, a host and a database name, all present; no
 *    placeholder characters; percent-encoding of reserved characters in the
 *    userinfo (a raw `@`, `/`, `?`, `#`, `[`, `]` or space in a password is
 *    what truncation looks like after a bad paste).
 *  - That the admin and app URLs name different roles — `scripts/migrate.ts`
 *    creates the app role from `DATABASE_URL` and the deploy migrator refuses
 *    an admin URL that is the app URL.
 *  - That the UAT password meets the application's own policy
 *    (`server/src/auth/password.ts`: 12–200 characters, not whitespace only),
 *    with no surrounding quotes or spaces.
 *  - That every secret/variable name a workflow reads is in the inventory
 *    below, and every inventory row is still read by a workflow. A name set in
 *    GitHub but read by nothing (DEF-092's stray `NEW`) cannot be found from
 *    here — the checklist's owner worksheet is where it is reviewed.
 *
 *  Exit codes: 0 when nothing failed, 1 when a check failed, 2 on bad usage.
 *  Warnings (for example an unset `STAGING_DEMO_PASSWORD`, which is the safe
 *  default) never fail the command.
 *
 *  No dependencies beyond Node's standard library.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = resolve(HERE, '..', '..')

/** Mirrors `server/src/auth/password.ts`; the test suite asserts they agree. */
export const MIN_UAT_PASSWORD_LENGTH = 12
export const MAX_UAT_PASSWORD_LENGTH = 200

/** Every secret and variable name a workflow in this repository reads.
 *
 *  `scope` is why the name matters, not who may read it: an operator reviewing
 *  Settings > Secrets and variables needs to know which names are staging's
 *  and which belong to another surface. `required` is what the workflow does
 *  when it is absent — `required` fails, `optional` is a documented default,
 *  `conditional` is required only when that surface is used. */
export const INVENTORY = Object.freeze([
  // Staging database (MVP-03, MVP-06, DEF-092).
  { name: 'STAGING_DATABASE_ADMIN_URL', kind: 'secret', scope: 'staging-database', required: 'required', purpose: 'Owner/admin connection string; migrations run as it and it creates the app role.' },
  { name: 'STAGING_DATABASE_URL', kind: 'secret', scope: 'staging-database', required: 'required', purpose: 'Application connection string (salis_app); row-level security applies to it.' },
  { name: 'STAGING_DEMO_PASSWORD', kind: 'secret', scope: 'staging-database', required: 'optional', purpose: 'Password for the seeded demo accounts; unset is the safe default (they keep no usable password).' },
  // Staging UAT (MVP-09, MVP-06).
  { name: 'STAGING_UAT_PASSWORD', kind: 'secret', scope: 'staging-uat', required: 'required', purpose: 'Shared password for every UAT login; the generator refuses a missing or weak one.' },
  // Staging API deploy (optional surface).
  { name: 'STAGING_SSH_HOST', kind: 'secret', scope: 'staging-deploy', required: 'conditional', purpose: 'VPS hostname or IP for the API deploy workflow.' },
  { name: 'STAGING_SSH_USER', kind: 'secret', scope: 'staging-deploy', required: 'conditional', purpose: 'VPS deploy user in the docker group.' },
  { name: 'STAGING_SSH_KEY', kind: 'secret', scope: 'staging-deploy', required: 'conditional', purpose: 'Private key of the deploy user.' },
  { name: 'STAGING_SSH_PORT', kind: 'secret', scope: 'staging-deploy', required: 'optional', purpose: 'SSH port; defaults to 22.' },
  { name: 'STAGING_SSH_KNOWN_HOSTS', kind: 'secret', scope: 'staging-deploy', required: 'optional', purpose: 'Pinned VPS host key; without it the deploy trusts the key it sees on first contact.' },
  { name: 'API_DOMAIN', kind: 'variable', scope: 'staging-deploy', required: 'conditional', purpose: 'Public API hostname Caddy serves; must equal API_DOMAIN in the VPS .env.' },
  { name: 'STAGING_AUTO_DEPLOY', kind: 'variable', scope: 'staging-deploy', required: 'optional', purpose: 'true deploys automatically after green CI on main.' },
  // API deploy per GitHub Environment (stage, delivery, production); set on each Environment.
  // Stage falls back to the STAGING_* secrets and API_DOMAIN above when these are absent.
  { name: 'DEPLOY_SSH_HOST', kind: 'secret', scope: 'environment-deploy', required: 'conditional', purpose: 'Host the API deploy workflow connects to for this Environment.' },
  { name: 'DEPLOY_SSH_USER', kind: 'secret', scope: 'environment-deploy', required: 'conditional', purpose: 'Deploy user on that host, in the docker group.' },
  { name: 'DEPLOY_SSH_KEY', kind: 'secret', scope: 'environment-deploy', required: 'conditional', purpose: 'Private key of the deploy user for this Environment.' },
  { name: 'DEPLOY_SSH_PORT', kind: 'secret', scope: 'environment-deploy', required: 'optional', purpose: 'SSH port for this Environment; defaults to 22.' },
  { name: 'DEPLOY_SSH_KNOWN_HOSTS', kind: 'secret', scope: 'environment-deploy', required: 'conditional', purpose: 'Pinned host key; production refuses to deploy without it, other Environments trust on first use.' },
  { name: 'DEPLOY_API_DOMAIN', kind: 'variable', scope: 'environment-deploy', required: 'conditional', purpose: 'Public API hostname for this Environment; must equal API_DOMAIN in that host .env.' },
  { name: 'PRODUCTION_REVIEW_REQUIRED', kind: 'variable', scope: 'environment-deploy', required: 'conditional', purpose: 'Set to true on the production Environment once a required reviewer is configured; production deploys refuse to run without it.' },
  // Hostinger (site deployment, not staging).
  { name: 'HOSTINGER_FTP_SERVER', kind: 'secret', scope: 'hostinger', required: 'conditional', purpose: 'FTPS/SFTP server for the site deploy.' },
  { name: 'HOSTINGER_FTP_USERNAME', kind: 'secret', scope: 'hostinger', required: 'conditional', purpose: 'FTPS/SFTP user name for the marketing-site upload.' },
  { name: 'HOSTINGER_FTP_PASSWORD', kind: 'secret', scope: 'hostinger', required: 'conditional', purpose: 'FTPS/SFTP password for the marketing-site upload.' },
  { name: 'HOSTINGER_FTP_PROTOCOL', kind: 'variable', scope: 'hostinger', required: 'optional', purpose: 'ftps (default) or sftp.' },
  { name: 'HOSTINGER_SITE_SERVER_DIR', kind: 'variable', scope: 'hostinger', required: 'optional', purpose: 'Remote directory of the marketing site.' },
  // Mobile builds (not staging).
  { name: 'ANDROID_KEYSTORE_BASE64', kind: 'secret', scope: 'mobile', required: 'conditional', purpose: 'Base64 keystore for a signed Android build.' },
  { name: 'ANDROID_KEYSTORE_PASSWORD', kind: 'secret', scope: 'mobile', required: 'conditional', purpose: 'Password of the Android keystore file.' },
  { name: 'ANDROID_KEY_ALIAS', kind: 'secret', scope: 'mobile', required: 'conditional', purpose: 'Alias of the Android signing key.' },
  { name: 'ANDROID_KEY_PASSWORD', kind: 'secret', scope: 'mobile', required: 'conditional', purpose: 'Password of the Android signing key.' },
  { name: 'ANDROID_GOOGLE_SERVICES_JSON_BASE64', kind: 'secret', scope: 'mobile', required: 'conditional', purpose: 'Base64 google-services.json (Firebase push); a signed Android build fails without it.' },
  { name: 'IOS_CERTIFICATE_P12_BASE64', kind: 'secret', scope: 'mobile', required: 'conditional', purpose: 'Base64 distribution certificate.' },
  { name: 'IOS_CERTIFICATE_PASSWORD', kind: 'secret', scope: 'mobile', required: 'conditional', purpose: 'Password of the iOS distribution certificate.' },
  { name: 'IOS_PROVISIONING_PROFILE_BASE64', kind: 'secret', scope: 'mobile', required: 'conditional', purpose: 'Base64 provisioning profile.' },
  { name: 'IOS_TEAM_ID', kind: 'secret', scope: 'mobile', required: 'conditional', purpose: 'Apple team identifier.' },
  { name: 'MOBILE_API_URL', kind: 'variable', scope: 'mobile', required: 'conditional', purpose: 'API address (https://<api-host>/api/v1) built into the live apps; a live build fails without it.' },
  // Provided by GitHub, listed so "every referenced name is inventoried" is true.
  { name: 'GITHUB_TOKEN', kind: 'secret', scope: 'builtin', required: 'provided', purpose: 'Supplied by Actions to the run that asks for it; never set by hand.' },
  // Nightly GLM coding job (.github/glm-nightly/README.md; not staging).
  { name: 'GLM_API_KEY', kind: 'secret', scope: 'glm-nightly', required: 'conditional', purpose: 'GLM Coding Plan key for the nightly job; the job stops at its first step without it.' },
  { name: 'GLM_NIGHTLY_ENABLED', kind: 'variable', scope: 'glm-nightly', required: 'optional', purpose: 'true lets the schedule run; unset leaves only a manual Run workflow.' },
  { name: 'GLM_MODEL', kind: 'variable', scope: 'glm-nightly', required: 'optional', purpose: 'Main GLM model for the nightly job; defaults to glm-5.3.' },
  { name: 'GLM_FAST_MODEL', kind: 'variable', scope: 'glm-nightly', required: 'optional', purpose: 'Small GLM model for quick sub-tasks; defaults to glm-5.3-flash.' },
])

const REQUIRED_SCHEME = /^postgres(ql)?:\/\//i
const PLACEHOLDER = /(<|>|\bYOUR_[A-Z_]+\b|\bCHANGEME\b|\bPLACEHOLDER\b|\bexample\.com\b)/i
const RESERVED_IN_USERINFO = /[@/?#[\]\s]/

/** What a connection string must carry to be complete. Booleans only. */
function blankFacts() {
  return { scheme: false, user: false, password: false, host: false, database: false, encoded: false }
}

/** Splits the raw userinfo without decoding anything — the point is to see
 *  characters the operator pasted raw, which `new URL()` silently encodes. */
function rawUserinfo(value) {
  const schemeEnd = value.indexOf('://')
  if (schemeEnd === -1) return { user: '', password: '', hostPart: '' }
  const afterScheme = value.slice(schemeEnd + 3)
  const lastAt = afterScheme.lastIndexOf('@')
  if (lastAt === -1) return { user: '', password: '', hostPart: afterScheme }
  const userinfo = afterScheme.slice(0, lastAt)
  const hostPart = afterScheme.slice(lastAt + 1)
  const firstColon = userinfo.indexOf(':')
  return {
    user: firstColon === -1 ? userinfo : userinfo.slice(0, firstColon),
    password: firstColon === -1 ? '' : userinfo.slice(firstColon + 1),
    hostPart,
  }
}

/** Inspects one connection string. The returned object never holds the value. */
export function inspectConnectionUrl(name, value) {
  const facts = blankFacts()
  const issues = []
  const notes = []

  if (typeof value !== 'string' || value.length === 0) {
    return { name, status: 'FAIL', facts, issues: ['not set — the workflow refuses before it connects'], notes }
  }

  if (value !== value.trim()) {
    issues.push('starts or ends with whitespace — a copied newline is part of the secret and breaks the URL')
  }
  const trimmed = value.trim()
  if (/\s/.test(trimmed)) {
    issues.push('contains whitespace inside the value — a URL cannot carry it; re-copy the string or percent-encode the character')
  }
  if (PLACEHOLDER.test(trimmed)) {
    issues.push('contains a placeholder (<, >, YOUR_, CHANGEME, PLACEHOLDER or example.com) — the real value was not supplied')
  }

  facts.scheme = REQUIRED_SCHEME.test(trimmed)
  if (!facts.scheme) {
    issues.push(
      'does not start with postgresql:// or postgres:// — libpq reads such a value in keyword/value mode and takes a fragment for a hostname, which is the DEF-092 failure; copy the complete connection string from the provider',
    )
    return { name, status: 'FAIL', facts, issues, notes }
  }

  const raw = rawUserinfo(trimmed)
  facts.user = raw.user.length > 0
  facts.password = raw.password.length > 0
  facts.encoded = raw.password.length > 0 && !RESERVED_IN_USERINFO.test(raw.password) && !RESERVED_IN_USERINFO.test(raw.user)
  if (!facts.user) issues.push('has no user name before the password')
  if (!facts.password) issues.push('has no password (an empty password section)')
  if (facts.user && !facts.encoded) {
    issues.push('contains a reserved character (@, /, ?, #, [, ] or whitespace) raw in the user or password — percent-encode it; a raw @ is what a truncated paste looks like')
  }

  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    issues.push('is not a parseable URL — re-copy the complete string')
    return { name, status: 'FAIL', facts, issues, notes }
  }

  facts.host = parsed.hostname.length > 0
  if (!facts.host) issues.push('has no host name')
  const database = parsed.pathname.startsWith('/') ? parsed.pathname.slice(1) : parsed.pathname
  facts.database = database.length > 0 && !database.includes('/')
  if (!facts.database) issues.push('names no database (the path after the host is empty)')

  const localHost = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)
  if (facts.host && !localHost && !(parsed.searchParams.has('sslmode') || parsed.searchParams.has('ssl'))) {
    notes.push('no sslmode parameter — a managed Postgres usually needs ?sslmode=require (deploy/stack/README.md §2)')
  }

  return { name, status: issues.length === 0 ? 'PASS' : 'FAIL', facts, issues, notes }
}

/** Inspects the UAT password against the application's own policy. */
export function inspectUatPassword(value) {
  const issues = []
  const notes = []
  if (typeof value !== 'string' || value.length === 0) {
    return { name: 'STAGING_UAT_PASSWORD', status: 'FAIL', issues: ['not set — the UAT tenant workflow refuses before it writes anything'], notes }
  }
  if (value !== value.trim()) issues.push('starts or ends with whitespace — the generator would hash a value nobody can type')
  if (/^["'].*["']$/s.test(value)) issues.push('is wrapped in quotes — paste the password without them')
  if (value.trim().length === 0) issues.push('is whitespace only')
  if (value.length < MIN_UAT_PASSWORD_LENGTH) issues.push(`is shorter than the application's minimum of ${MIN_UAT_PASSWORD_LENGTH} characters`)
  if (value.length > MAX_UAT_PASSWORD_LENGTH) issues.push(`is longer than the application's maximum of ${MAX_UAT_PASSWORD_LENGTH} characters`)
  return { name: 'STAGING_UAT_PASSWORD', status: issues.length === 0 ? 'PASS' : 'FAIL', issues, notes }
}

/** Compares the two roles. Values are decoded only to compare, never returned. */
function inspectRoleSeparation(adminValue, appValue) {
  const name = 'admin/app role separation'
  const issues = []
  const comparable = (value) =>
    typeof value === 'string' && REQUIRED_SCHEME.test(value.trim()) && (() => {
      try {
        return new URL(value.trim()).hostname.length > 0
      } catch {
        return false
      }
    })()
  if (!comparable(adminValue) || !comparable(appValue)) {
    return { name, status: 'SKIP', issues: [], notes: ['cannot compare the roles until both connection strings pass the shape check'] }
  }
  if (adminValue === appValue) {
    return { name, status: 'FAIL', issues: ['the admin and app secrets hold the same value — the migrator refuses an admin URL that is the app URL, and RLS would not apply'], notes: [] }
  }
  const userOf = (value) => {
    try {
      return decodeURIComponent(new URL(value.trim()).username)
    } catch {
      return ''
    }
  }
  const adminUser = userOf(adminValue)
  const appUser = userOf(appValue)
  if (adminUser && appUser && adminUser === appUser) {
    issues.push('both URLs name the same database role — the app role must be a different, non-superuser role than the owner/admin role')
  }
  const databaseOf = (value) => {
    try {
      return decodeURIComponent(new URL(value.trim()).pathname.replace(/^\//, ''))
    } catch {
      return ''
    }
  }
  const notes = []
  const adminDb = databaseOf(adminValue)
  const appDb = databaseOf(appValue)
  if (adminDb && appDb && adminDb !== appDb) {
    notes.push('the two URLs name different databases — the app role is created in the admin URL\'s database')
  }
  return { name, status: issues.length === 0 ? 'PASS' : 'FAIL', issues, notes }
}

/** The whole pre-flight over an environment-like object. */
export function checkConfiguration(env = {}, { urlsOnly = false, uatOnly = false } = {}) {
  const results = []
  if (!uatOnly) {
    results.push(inspectConnectionUrl('STAGING_DATABASE_ADMIN_URL', env.STAGING_DATABASE_ADMIN_URL))
    results.push(inspectConnectionUrl('STAGING_DATABASE_URL', env.STAGING_DATABASE_URL))
    results.push(inspectRoleSeparation(env.STAGING_DATABASE_ADMIN_URL, env.STAGING_DATABASE_URL))
  }
  if (!urlsOnly) {
    results.push(inspectUatPassword(env.STAGING_UAT_PASSWORD))
  }
  if (!urlsOnly && !uatOnly) {
    if (env.STAGING_DEMO_PASSWORD) {
      const same = typeof env.STAGING_UAT_PASSWORD === 'string' && env.STAGING_UAT_PASSWORD === env.STAGING_DEMO_PASSWORD
      results.push({
        name: 'STAGING_DEMO_PASSWORD',
        status: 'WARN',
        issues: [],
        notes: [
          same
            ? 'is set and equals the UAT password — the seeded demo accounts would share the pilot admin password; use a different value or unset it'
            : 'is set — the seeded demo accounts will accept a shared password; intentional for a supervised pilot, otherwise unset it',
        ],
      })
    } else {
      results.push({
        name: 'STAGING_DEMO_PASSWORD',
        status: 'PASS',
        issues: [],
        notes: ['not set — seeded demo accounts keep no usable password, which is the intended safe default'],
      })
    }
  }
  if (!urlsOnly && !uatOnly) {
    const deploy = ['STAGING_SSH_HOST', 'STAGING_SSH_USER', 'STAGING_SSH_KEY', 'API_DOMAIN']
    const present = deploy.filter((key) => Boolean(env[key]))
    if (present.length === 0) {
      results.push({ name: 'staging deploy credentials', status: 'SKIP', issues: [], notes: ['not configured — the VPS deploy workflow will refuse until they are; this does not affect the database or UAT checks'] })
    } else if (present.length < deploy.length) {
      results.push({ name: 'staging deploy credentials', status: 'WARN', issues: [], notes: ['partially configured — the VPS deploy workflow requires all of STAGING_SSH_HOST, STAGING_SSH_USER, STAGING_SSH_KEY and API_DOMAIN'] })
    } else {
      results.push({ name: 'staging deploy credentials', status: 'PASS', issues: [], notes: [] })
    }
  }
  const summary = {
    passed: results.filter((r) => r.status === 'PASS').length,
    failed: results.filter((r) => r.status === 'FAIL').length,
    warnings: results.filter((r) => r.status === 'WARN').length,
    skipped: results.filter((r) => r.status === 'SKIP').length,
  }
  return { results, summary, ok: summary.failed === 0 }
}

/** Reads every `secrets.X` / `vars.X` reference out of the workflow files. */
export function workflowReferences(workflowsDir = join(REPO_ROOT, '.github', 'workflows')) {
  const references = new Map()
  const files = readdirSync(workflowsDir)
    .filter((file) => file.endsWith('.yml') || file.endsWith('.yaml'))
    .sort()
  for (const file of files) {
    const text = readFileSync(join(workflowsDir, file), 'utf8')
    const pattern = /\b(secrets|vars)\.([A-Za-z0-9_]+)/g
    for (const match of text.matchAll(pattern)) {
      const kind = match[1] === 'secrets' ? 'secret' : 'variable'
      const name = match[2]
      const entry = references.get(name) ?? { name, kind, files: new Set() }
      entry.files.add(file)
      references.set(name, entry)
    }
  }
  return references
}

/** The inventory reconciled against the workflows. Names only. */
export function inventoryReport(workflowsDir) {
  const references = workflowReferences(workflowsDir)
  const known = new Map(INVENTORY.map((row) => [row.name, row]))
  const unknown = [...references.values()]
    .filter((ref) => !known.has(ref.name))
    .map((ref) => ({ name: ref.name, kind: ref.kind, files: [...ref.files] }))
  const unused = INVENTORY.filter((row) => !references.has(row.name)).map((row) => row.name)
  const rows = [...references.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((ref) => ({ name: ref.name, kind: ref.kind, scope: known.get(ref.name)?.scope ?? 'unknown', files: [...ref.files].sort() }))
  return { rows, unknown, unused, ok: unknown.length === 0 && unused.length === 0 }
}

function formatResult(result) {
  const head = `  ${result.status.padEnd(4)}  ${result.name.padEnd(30)}`
  const facts = result.facts
  const detail = facts && result.status === 'PASS'
    ? `  complete URL: ${['scheme', 'user', 'password', 'host', 'database'].filter((key) => facts[key]).join(', ')}`
    : ''
  const lines = [`${head}${detail}`]
  for (const issue of result.issues) lines.push(`        - ${issue}`)
  for (const note of result.notes) lines.push(`        · ${note}`)
  return lines.map((line) => line.trimEnd()).join('\n')
}

function printCheck(report, mode) {
  console.log(`staging configuration pre-flight (${mode}) — names only; no value is printed`)
  console.log('')
  for (const result of report.results) console.log(formatResult(result))
  const { passed, failed, warnings, skipped } = report.summary
  console.log('')
  console.log(`${passed} passed, ${failed} failed, ${warnings} warning(s), ${skipped} skipped`)
  if (failed > 0) {
    console.log('')
    console.log('Fix the failed value where it is stored (Settings > Secrets and variables > Actions, or the VPS .env), then run this again.')
    console.log('See deploy/stack/CONFIGURATION_CHECKLIST.md for the full sequence.')
  }
}

function printInventory(report) {
  console.log('secret and variable names read by .github/workflows (names only; no value is printed)')
  console.log('')
  for (const row of report.rows) {
    console.log(`  ${row.kind.padEnd(8)}  ${row.name.padEnd(32)}  ${row.scope.padEnd(17)}  ${row.files.join(', ')}`)
  }
  console.log('')
  console.log(`${report.rows.length} name(s) referenced by a workflow, ${INVENTORY.length} in the inventory`)
  if (report.unknown.length > 0) {
    console.log('')
    console.log('Referenced by a workflow but absent from the inventory — add it or remove the reference:')
    for (const row of report.unknown) console.log(`  - ${row.name} (${row.files.join(', ')})`)
  }
  if (report.unused.length > 0) {
    console.log('')
    console.log('In the inventory but read by no workflow — obsolete; remove it from the inventory:')
    for (const name of report.unused) console.log(`  - ${name}`)
  }
  if (report.ok) {
    console.log('')
    console.log('Every name a workflow reads is inventoried, and every inventory row is still read.')
    console.log('Compare this list with Settings > Secrets and variables > Actions: a name there that is absent here is')
    console.log('not read by any workflow and is a candidate for removal — the owner decides, see the checklist worksheet.')
  }
}

function parseArgs(argv) {
  const options = { urlsOnly: false, uatOnly: false, inventory: false, json: false, workflows: undefined }
  for (const arg of argv) {
    if (arg === '--urls-only') options.urlsOnly = true
    else if (arg === '--uat-only') options.uatOnly = true
    else if (arg === '--inventory') options.inventory = true
    else if (arg === '--json') options.json = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else if (arg.startsWith('--workflows=')) options.workflows = arg.slice('--workflows='.length)
    else return { error: `unknown argument: ${arg}` }
  }
  if (options.urlsOnly && options.uatOnly) return { error: '--urls-only and --uat-only are mutually exclusive; run without a scope to check everything' }
  return options
}

const HELP = `Usage: node tools/staging/staging-config-check.mjs [--urls-only | --uat-only] [--inventory] [--json]

  (no scope)      check the two connection strings, the UAT password and the optional demo password
  --urls-only     check only STAGING_DATABASE_ADMIN_URL and STAGING_DATABASE_URL (staging-db-setup.yml)
  --uat-only      check only STAGING_UAT_PASSWORD
  --inventory     list every secret/variable name the workflows read and reconcile it with the inventory
  --json          print one JSON object instead of the report (contains no values)
  --workflows=DIR read workflow files from DIR instead of .github/workflows (tests)

Values are read from the environment under their Actions secret names:
  STAGING_DATABASE_ADMIN_URL STAGING_DATABASE_URL STAGING_UAT_PASSWORD STAGING_DEMO_PASSWORD

Exit codes: 0 nothing failed, 1 a check failed, 2 bad usage.`

function isEntryPoint() {
  if (!process.argv[1]) return false
  try {
    return import.meta.url === pathToFileURL(resolve(process.argv[1])).href
  } catch {
    return false
  }
}

function main(argv) {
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
  if (options.inventory) {
    const report = inventoryReport(options.workflows)
    if (options.json) console.log(JSON.stringify({ tool: 'tools/staging/staging-config-check.mjs', generatedAt: new Date().toISOString(), mode: 'inventory', ...report }, null, 2))
    else printInventory(report)
    return report.ok ? 0 : 1
  }
  const mode = options.urlsOnly ? 'connection strings only' : options.uatOnly ? 'UAT password only' : 'full'
  const report = checkConfiguration(process.env, options)
  if (options.json) {
    console.log(JSON.stringify({ tool: 'tools/staging/staging-config-check.mjs', generatedAt: new Date().toISOString(), mode, ...report }, null, 2))
  } else {
    printCheck(report, mode)
  }
  return report.ok ? 0 : 1
}

if (isEntryPoint()) {
  // exitCode rather than process.exit(): redirected stdout on Windows is
  // asynchronous, and exiting immediately can truncate the report.
  process.exitCode = main(process.argv.slice(2))
}
