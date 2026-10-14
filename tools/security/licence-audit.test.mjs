import { test } from 'node:test'
import assert from 'node:assert/strict'
import { auditWorkspace, licenceOf, packageName, runAudit, satisfies } from './licence-audit.mjs'

const allowed = (id) => ['MIT', 'Apache-2.0', 'BSD-3-Clause'].includes(id)

test('SPDX OR passes when either side is allowed, AND only when both are', () => {
  assert.equal(satisfies('MIT', allowed), true)
  assert.equal(satisfies('(MIT OR GPL-3.0)', allowed), true)
  assert.equal(satisfies('GPL-3.0 OR MIT', allowed), true)
  assert.equal(satisfies('MIT AND GPL-3.0', allowed), false)
  assert.equal(satisfies('(MIT AND Apache-2.0) OR GPL-3.0', allowed), true)
  assert.equal(satisfies('Apache-2.0 WITH LLVM-exception', allowed), true)
  assert.equal(satisfies('GPL-3.0', allowed), false)
  assert.equal(satisfies('(MIT', allowed), false)
})

test('reads every licence shape a lockfile carries', () => {
  assert.equal(licenceOf({ license: ' MIT ' }), 'MIT')
  assert.equal(licenceOf({ license: { type: 'ISC' } }), 'ISC')
  assert.equal(licenceOf({ licenses: [{ type: 'MIT' }, { type: 'Apache-2.0' }] }), 'MIT OR Apache-2.0')
  assert.equal(licenceOf({}), '')
  assert.equal(packageName('node_modules/a/node_modules/@scope/b'), '@scope/b')
})

test('fails a production package outside the list or with no licence; reports, never fails, dev packages', () => {
  const lock = {
    packages: {
      '': { name: 'root' },
      'node_modules/ok': { version: '1.0.0', license: 'MIT' },
      'node_modules/copyleft': { version: '2.0.0', license: 'GPL-3.0' },
      'node_modules/unknown': { version: '3.0.0' },
      'node_modules/excused': { version: '4.0.0', license: 'Custom' },
      'node_modules/devtool': { version: '5.0.0', license: 'GPL-3.0', dev: true },
    },
  }
  const policy = {
    allowed: ['MIT'],
    denied: ['GPL-3.0'],
    exceptions: [{ package: 'excused', reason: 'test', reviewer: 'test' }],
  }
  const result = auditWorkspace(lock, policy, 'x')
  assert.equal(result.production, 4)
  assert.equal(result.development, 1)
  assert.deepEqual(result.failures.map((item) => item.package).sort(), ['copyleft', 'unknown'])
  assert.deepEqual(result.deniedInDevelopment.map((item) => item.package), ['devtool'])
})

test("the repository's own production dependencies pass the committed allow-list", () => {
  const report = runAudit()
  assert.equal(report.verdict, 'PASS', JSON.stringify(report.workspaces.flatMap((item) => item.failures)))
})
