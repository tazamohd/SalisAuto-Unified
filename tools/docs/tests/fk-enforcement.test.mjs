/** Foreign-key enforcement — what the relationship catalogue claims about a
 *  single-column key, against what `server/src/db/schema/` actually declares.
 *
 *  Two faults in the column reader made the catalogue say the opposite of the
 *  schema, and both are the kind that reads as plausible:
 *
 *  1. The `.references()` regex accepted only a bare `() => table.column`
 *     arrow, so a column whose arrow carries a return-type annotation —
 *     `(): AnyPgColumn => organizations.id`, which a self- or
 *     forward-referencing column needs — was read as having no key at all.
 *     Its relationship was published as INFERRED, "application-enforced; no
 *     database cascade", while the database held a `restrict` constraint.
 *     That is the same fault ADR-009 follow-up 3 fixed for composite keys.
 *  2. The reader never captured `onDelete`, so every single-column key was
 *     published as "database default (no action)". Almost all of them declare
 *     `restrict` — RB-11 put it there deliberately — and two declare
 *     `set null`. A reader was told the database would permit a delete and do
 *     nothing, when it would in fact refuse it.
 *
 *  Rather than pin counts, which move with the schema, this test reads the
 *  schema files itself — a deliberately separate, simpler parse than the
 *  extractor's — and holds the published catalogue to it. The second opinion
 *  is the point: a test that reused the extractor's own regex would pass with
 *  the regex broken.
 *
 *  Run: `node --test "tools/docs/tests/*.test.mjs"` (alone:
 *  `node --test tools/docs/tests/fk-enforcement.test.mjs`). It reads only;
 *  nothing is written inside or outside the repository.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { buildModel } from '../lib/model.mjs'
import { schemaFiles } from '../lib/schema-source.mjs'

/** Every `.references()` in the schema, read straight from the files: the
 *  column it sits on, the table it points at, and the `onDelete` it declares
 *  (null when the call carries no options object, which really is Postgres's
 *  default). Keyed by the *column* name the builder was given, because that is
 *  what the catalogue publishes. */
function declaredReferences() {
  const byColumn = new Map()
  for (const file of schemaFiles()) {
    const source = readFileSync(file, 'utf8')
    /* Each column's text runs from its own declaration to the next one's. The
     * segmentation matters: a window of fixed length instead would run past
     * the end of a short column and pick up the *next* column's
     * `.references()`, attributing a key to the wrong column — which is how
     * the first draft of this test "proved" a correct entry wrong. */
    const starts = [...source.matchAll(/(\w+):\s*\w+\(\s*'([^']+)'/g)]
    for (const [index, start] of starts.entries()) {
      const column = start[2]
      const segment = source.slice(start.index, starts[index + 1]?.index ?? source.length)
      const reference = segment.match(
        /\.references\(\s*\(\s*\)\s*(?::\s*[\w.<>[\]]+\s*)?=>\s*(\w+)\.(\w+)\s*(?:,\s*\{([^}]*)\})?\s*,?\s*\)/,
      )
      if (!reference) continue
      const onDelete = reference[3]?.match(/onDelete:\s*'([\w ]+)'/)?.[1] ?? null
      // A column name repeats across tables (`org_id` above all), and the same
      // name may carry different behaviour in different tables. Record the set
      // seen; the assertion only needs the published one to be among them.
      if (!byColumn.has(column)) byColumn.set(column, new Set())
      byColumn.get(column).add(onDelete)
    }
  }
  return byColumn
}

test('a return-type annotation on the arrow does not hide a declared key', async () => {
  const model = await buildModel()
  const find = (from, column) =>
    model.relationships.relationships.find((r) => r.from === from && r.fromColumn === column)

  // The two columns in the schema written `(): AnyPgColumn => …`. Both declare
  // `onDelete: 'restrict'`; both were published as INFERRED before the fix.
  for (const [table, column] of [
    ['organizations', 'saas_plan_id'],
    ['garage_applications', 'org_id'],
  ]) {
    const relationship = find(table, column)
    assert.ok(relationship, `${table}.${column} should appear in the relationship catalogue`)
    assert.equal(
      relationship.enforcement,
      'DECLARED',
      `${table}.${column} declares a foreign key in the schema, so the catalogue must not call it INFERRED`,
    )
    assert.equal(
      relationship.onDelete,
      'database restrict',
      `${table}.${column} declares onDelete: 'restrict'`,
    )
  }
})

test('every published delete behaviour is one the schema declares', async () => {
  const model = await buildModel()
  const schema = declaredReferences()

  const singleColumnKeys = model.relationships.relationships.filter(
    (r) => r.enforcement === 'DECLARED' && !r.onDelete.includes('composite'),
  )
  assert.ok(singleColumnKeys.length > 0, 'the schema declares single-column keys; none were found')

  for (const relationship of singleColumnKeys) {
    const declared = schema.get(relationship.fromColumn)
    if (!declared) continue // carried by a composite key the simpler parse here does not read
    const published = relationship.onDelete.replace(/^database /, '')
    const expected = [...declared].map((d) => d ?? 'default (no action)')
    assert.ok(
      expected.includes(published),
      `${relationship.from}.${relationship.fromColumn} is published as "${relationship.onDelete}", ` +
        `but the schema declares ${expected.map((e) => `"database ${e}"`).join(' or ')} for that column`,
    )
  }
})

test('no declared key is published as uncontrolled', async () => {
  const model = await buildModel()
  for (const relationship of model.relationships.relationships) {
    if (relationship.enforcement !== 'DECLARED') continue
    assert.ok(
      !relationship.onDelete.includes('application-enforced'),
      `${relationship.from}.${relationship.fromColumn} has a database key, so its delete behaviour ` +
        `must not be published as application-enforced`,
    )
  }
})

/** The tenant column is not a reference to whatever a composite key points at.
 *
 *  A composite `(org_id, <col>)` key declares the reference for `<col>`. The
 *  reader matched the key by membership — `columnsSql.includes(column)` — so
 *  when the column under consideration *was* `org_id`, every such key on the
 *  table matched and the first one won. `commission_lines.org_id` was
 *  published as a reference to `commission_rules`, and `vehicles.org_id` to
 *  `customers`, instead of to `organizations`. The more composite keys a
 *  table gained, the more confidently wrong the entry became, and the claim
 *  reads as plausible: those tables really do reference those tables, just not
 *  from `org_id`.
 *
 *  `org_id` is the tenant column. Where it is published as a relationship at
 *  all it points at `organizations`, whatever else the table references.
 */
test('org_id is published as a reference to organizations, never to a composite key target', async () => {
  const model = await buildModel()
  const wrong = model.relationships.relationships
    .filter((r) => r.fromColumn === 'org_id' && r.to !== 'organizations')
    .map((r) => `${r.from}.org_id → ${r.to}`)
  assert.deepEqual(
    wrong,
    [],
    `the tenant column must reference organizations:\n  ${wrong.join('\n  ')}`,
  )
})
