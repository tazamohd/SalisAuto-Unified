/**
 *  The staging configuration pre-flight (tools/staging/staging-config-check.mjs).
 *
 *  Run: node --test tools/staging/  — plain node:test, no dependency.
 *
 *  Every value below is a synthetic fixture on `.invalid`; none is, or is
 *  shaped like, a real credential. The point of the suite is that the checker
 *  fails closed on the DEF-092 shape (a connection string with no scheme),
 *  refuses a role arrangement the migrator would refuse, and never lets a
 *  value reach its output.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  INVENTORY,
  MAX_UAT_PASSWORD_LENGTH,
  MIN_UAT_PASSWORD_LENGTH,
  REPO_ROOT,
  checkConfiguration,
  inspectConnectionUrl,
  inspectUatPassword,
  inventoryReport,
} from './staging-config-check.mjs'

const ADMIN = 'postgresql://fixture_owner:owner-Fixture-9x@db.fixture.invalid:5432/salis_fixture?sslmode=require'
const APP = 'postgresql://fixture_app:app-Fixture-9x@db.fixture.invalid:5432/salis_fixture?sslmode=require'
const UAT = 'fixture-Uat-Passphrase-9x'

const fixtures = {
  STAGING_DATABASE_ADMIN_URL: ADMIN,
  STAGING_DATABASE_URL: APP,
  STAGING_UAT_PASSWORD: UAT,
}

test('a complete connection string passes with every component present', () => {
  const result = inspectConnectionUrl('STAGING_DATABASE_ADMIN_URL', ADMIN)
  assert.equal(result.status, 'PASS', result.issues.join('; '))
  assert.deepEqual(result.facts, { scheme: true, user: true, password: true, host: true, database: true, encoded: true })
  assert.deepEqual(result.notes, [])
})

test('the DEF-092 shape — a string with no scheme — fails and names the cause', () => {
  const truncated = 'fixture_owner:owner-Fixture-9x@db.fixture.invalid:5432/salis_fixture'
  const result = inspectConnectionUrl('STAGING_DATABASE_ADMIN_URL', truncated)
  assert.equal(result.status, 'FAIL')
  assert.equal(result.facts.scheme, false)
  assert.ok(result.issues.some((issue) => issue.includes('DEF-092')), result.issues.join('; '))
  assert.ok(result.issues.some((issue) => issue.includes('postgresql://')), result.issues.join('; '))
})

test('the truncated head that starts with a bare colon fails', () => {
  const result = inspectConnectionUrl('STAGING_DATABASE_ADMIN_URL', ':88>@db.fixture.invalid:5432/postgres')
  assert.equal(result.status, 'FAIL')
  assert.equal(result.facts.scheme, false)
})

test('a value with a placeholder is refused rather than accepted as real', () => {
  const result = inspectConnectionUrl('STAGING_DATABASE_ADMIN_URL', 'postgresql://<user>:<password>@db.fixture.invalid:5432/salis_fixture')
  assert.equal(result.status, 'FAIL')
  assert.ok(result.issues.some((issue) => issue.includes('placeholder')), result.issues.join('; '))
})

test('a missing password, host or database is reported by component', () => {
  const noPassword = inspectConnectionUrl('STAGING_DATABASE_ADMIN_URL', 'postgresql://fixture_owner:@db.fixture.invalid:5432/salis_fixture')
  assert.equal(noPassword.status, 'FAIL')
  assert.equal(noPassword.facts.password, false)

  const noDatabase = inspectConnectionUrl('STAGING_DATABASE_ADMIN_URL', 'postgresql://fixture_owner:x@db.fixture.invalid:5432')
  assert.equal(noDatabase.status, 'FAIL')
  assert.equal(noDatabase.facts.database, false)

  const noHost = inspectConnectionUrl('STAGING_DATABASE_ADMIN_URL', 'postgresql://fixture_owner:x@/salis_fixture')
  assert.equal(noHost.status, 'FAIL')
  assert.equal(noHost.facts.host, false)
})

test('a raw reserved character in the userinfo fails; percent-encoding passes', () => {
  const raw = inspectConnectionUrl('STAGING_DATABASE_URL', 'postgresql://fixture_app:app@Fixture-9x@db.fixture.invalid:5432/salis_fixture')
  assert.equal(raw.status, 'FAIL')
  assert.equal(raw.facts.encoded, false)
  assert.ok(raw.issues.some((issue) => issue.includes('percent-encode')), raw.issues.join('; '))

  const encoded = inspectConnectionUrl('STAGING_DATABASE_URL', 'postgresql://fixture_app:app%40Fixture-9x@db.fixture.invalid:5432/salis_fixture')
  assert.equal(encoded.status, 'PASS', encoded.issues.join('; '))
  assert.equal(encoded.facts.encoded, true)
})

test('whitespace inside or around a value is refused', () => {
  const inside = inspectConnectionUrl('STAGING_DATABASE_URL', 'postgresql://fixture_app:app Fixture@db.fixture.invalid:5432/salis_fixture')
  assert.equal(inside.status, 'FAIL')
  assert.ok(inside.issues.some((issue) => issue.includes('whitespace')), inside.issues.join('; '))

  const around = inspectConnectionUrl('STAGING_DATABASE_URL', `${APP}\n`)
  assert.equal(around.status, 'FAIL')
  assert.ok(around.issues.some((issue) => issue.includes('whitespace')), around.issues.join('; '))
})

test('an empty or unset value is a failure, not an empty pass', () => {
  for (const value of [undefined, '', null]) {
    const result = inspectConnectionUrl('STAGING_DATABASE_URL', value)
    assert.equal(result.status, 'FAIL')
  }
})

test('the UAT password is held to the application policy, not a weaker one', () => {
  assert.equal(inspectUatPassword('x'.repeat(MIN_UAT_PASSWORD_LENGTH - 1)).status, 'FAIL')
  assert.equal(inspectUatPassword('x'.repeat(MIN_UAT_PASSWORD_LENGTH)).status, 'PASS')
  assert.equal(inspectUatPassword('x'.repeat(MAX_UAT_PASSWORD_LENGTH + 1)).status, 'FAIL')
  assert.equal(inspectUatPassword(' '.repeat(MIN_UAT_PASSWORD_LENGTH)).status, 'FAIL')
  assert.equal(inspectUatPassword(`'${'x'.repeat(MIN_UAT_PASSWORD_LENGTH)}'`).status, 'FAIL')
  assert.equal(inspectUatPassword(undefined).status, 'FAIL')
})

test('the password bounds in this tool are the server’s own', () => {
  const source = readFileSync(join(REPO_ROOT, 'server', 'src', 'auth', 'password.ts'), 'utf8')
  const min = source.match(/export const MIN_PASSWORD_LENGTH = (\d+)/)
  const max = source.match(/const MAX_PASSWORD_LENGTH = (\d+)/)
  assert.ok(min && max, 'password.ts no longer declares both bounds — update tools/staging/staging-config-check.mjs')
  assert.equal(MIN_UAT_PASSWORD_LENGTH, Number(min[1]))
  assert.equal(MAX_UAT_PASSWORD_LENGTH, Number(max[1]))
})

test('admin and app must be different roles, and the same value is refused', () => {
  const same = checkConfiguration({ ...fixtures, STAGING_DATABASE_ADMIN_URL: APP })
  const separation = same.results.find((result) => result.name === 'admin/app role separation')
  assert.equal(separation.status, 'FAIL')

  const sameUser = checkConfiguration({
    ...fixtures,
    STAGING_DATABASE_URL: 'postgresql://fixture_owner:app-Fixture-9x@db.fixture.invalid:5432/salis_fixture?sslmode=require',
  })
  assert.equal(sameUser.results.find((result) => result.name === 'admin/app role separation').status, 'FAIL')
})

test('a full valid environment passes, and nothing in the report carries a value', () => {
  const report = checkConfiguration(fixtures)
  assert.equal(report.ok, true)
  assert.equal(report.summary.failed, 0)
  assert.equal(report.summary.passed, 5)
  const serialised = JSON.stringify(report)
  for (const value of [ADMIN, APP, UAT]) assert.equal(serialised.includes(value), false, 'a value reached the report')
  assert.equal(serialised.includes('fixture_owner'), false)
  assert.equal(serialised.includes('owner-Fixture-9x'), false)
})

test('a missing environment fails closed', () => {
  const report = checkConfiguration({})
  assert.equal(report.ok, false)
  assert.ok(report.summary.failed >= 3)
})

test('an unset demo password is the safe default; a set one is a warning, never a failure', () => {
  const unset = checkConfiguration(fixtures).results.find((result) => result.name === 'STAGING_DEMO_PASSWORD')
  assert.equal(unset.status, 'PASS')
  assert.ok(unset.notes.some((note) => note.includes('safe default')), unset.notes.join('; '))

  const set = checkConfiguration({ ...fixtures, STAGING_DEMO_PASSWORD: 'fixture-Demo-Passphrase-9x' })
  const demo = set.results.find((result) => result.name === 'STAGING_DEMO_PASSWORD')
  assert.equal(demo.status, 'WARN')
  assert.equal(set.ok, true)

  const shared = checkConfiguration({ ...fixtures, STAGING_DEMO_PASSWORD: UAT })
  assert.ok(shared.results.find((result) => result.name === 'STAGING_DEMO_PASSWORD').notes.some((note) => note.includes('equals the UAT password')))
})

test('the two scoped modes check only what the workflow that runs them has', () => {
  const urls = checkConfiguration({ STAGING_DATABASE_ADMIN_URL: ADMIN, STAGING_DATABASE_URL: APP }, { urlsOnly: true })
  assert.deepEqual(urls.results.map((result) => result.name), ['STAGING_DATABASE_ADMIN_URL', 'STAGING_DATABASE_URL', 'admin/app role separation'])

  const uat = checkConfiguration({ STAGING_UAT_PASSWORD: UAT }, { uatOnly: true })
  assert.deepEqual(uat.results.map((result) => result.name), ['STAGING_UAT_PASSWORD'])
  assert.equal(uat.ok, true)
})

test('every secret and variable name a workflow reads is inventoried, and no row is obsolete', () => {
  const report = inventoryReport()
  assert.deepEqual(report.unknown, [])
  assert.deepEqual(report.unused, [])
  assert.equal(report.rows.length, INVENTORY.length)
})

test('the inventory names the staging roles and where they are read', () => {
  const report = inventoryReport()
  const admin = report.rows.find((row) => row.name === 'STAGING_DATABASE_ADMIN_URL')
  assert.deepEqual(admin.files, ['staging-backup-drill.yml', 'staging-db-setup.yml', 'staging-uat-tenant.yml'])
  assert.equal(admin.scope, 'staging-database')
  const uat = report.rows.find((row) => row.name === 'STAGING_UAT_PASSWORD')
  assert.deepEqual(uat.files, ['staging-uat-tenant.yml'])
})

test('every inventory row says what the workflow does when the name is absent', () => {
  const allowed = new Set(['required', 'optional', 'conditional', 'provided'])
  for (const row of INVENTORY) {
    assert.ok(allowed.has(row.required), `${row.name} has an unknown requiredness`)
    assert.ok(row.purpose.length > 20, `${row.name} has no purpose`)
  }
})
