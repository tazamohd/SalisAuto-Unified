/** Generated documentation must not depend on the machine that generated it.
 *
 *  Two things used to make it depend on the machine, and both are invisible
 *  in a diff — the output is the same words in a different order:
 *
 *  1. `readdirSync` hands back NTFS-sorted names on Windows and ext4 hash
 *     order on CI's Linux runners, so the lifecycle tables came out in a
 *     different order on each platform.
 *  2. `localeCompare` compares with a locale's collation, which is a
 *     property of the machine, not of the names.
 *
 *  The order is part of the committed output, so it has to be byte-wise.
 *  These tests pin that: the comparator is byte-wise (and demonstrably not
 *  the locale's), and the generated lifecycle registry is ordered by the file
 *  each lifecycle came from.
 *
 *  Run: `node --test tools/docs/tests/deterministic-order.test.mjs`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { byBytes, sortedNames } from '../lib/order.mjs'
import { P } from '../lib/paths.mjs'

test('the comparator is byte-wise, not the locale collation', () => {
  // In a locale collation 'a' sorts before 'B'; by code unit it does not.
  assert.ok(byBytes('B', 'a') < 0, 'uppercase must not sort before lowercase by locale rules')
  assert.ok('a'.localeCompare('B') < 0, 'the locale collation disagrees with byte order here')
  assert.equal(byBytes('same', 'same'), 0)
})

test('sortedNames returns names in byte-wise order', () => {
  const names = sortedNames(P.contractEntities)
  const sorted = [...names].sort(byBytes)
  assert.deepEqual(names, sorted, 'the listing is not in byte-wise order')
  assert.ok(names.length > 0, 'the entities directory is empty — the fixture is wrong')
})

test('the generated lifecycle registry is ordered by the file each lifecycle came from', () => {
  const registry = JSON.parse(
    readFileSync(join(P.control, 'STATE_MACHINE_REGISTRY.json'), 'utf8'),
  )
  const kinds = new Map()
  for (const machine of registry.machines) {
    if (!kinds.has(machine.kind)) kinds.set(machine.kind, [])
    kinds.get(machine.kind).push(machine)
  }
  for (const [kind, machines] of kinds) {
    const files = machines.map((m) => m.evidence.split('/').pop())
    const sorted = [...files].sort(byBytes)
    assert.deepEqual(
      files,
      sorted,
      `the ${kind} lifecycles are not in byte-wise file order — the generator is reading the directory in the machine's order`,
    )
  }
})
