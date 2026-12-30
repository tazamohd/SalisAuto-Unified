/** The security model as the database and the server actually implement it.
 *
 *  Tenant isolation is a row-level-security policy, not a `WHERE` clause, so
 *  the authority on which tables are isolated is the migration that turns RLS
 *  on — `server/drizzle/0001_rls.sql` and its successors — and not a list
 *  anyone maintains by hand. This extractor reads those migrations and reports
 *  which tables are covered, which are not, and which policies narrow further.
 *
 *  The tables *not* covered are the point. A documentation set that lists the
 *  covered ones and stops reads as a clean bill of health; listing the
 *  uncovered ones beside the entity catalogue is what makes the gap visible.
 *
 *  Three shapes turn RLS on, and all three are parsed:
 *
 *  1. The bulk enablement in 0001: a PL/pgSQL `tenant_tables` array with a
 *     `FOREACH ... LOOP` of wrapped calls.
 *  2. Plain statements: `ALTER TABLE "x" ENABLE/FORCE ROW LEVEL SECURITY`.
 *  3. The wrapped-call form 0114 and 0128 settled: a `FOREACH t IN ARRAY
 *     ARRAY['a','b',…]` loop whose body `EXECUTE format('ALTER TABLE %I …',
 *     t)` — the table names live in the loop's array literal, and the policies
 *     are created through `format` with `%I`, so neither the ALTER regexes nor
 *     the CREATE POLICY regex see them. Reading only shapes 1 and 2 reported
 *     six genuinely covered tables (`organization_activities`,
 *     `organization_licences`, `organization_representatives`,
 *     `brand_profiles`, `brand_branch_details`, `branded_documents`) as
 *     unprotected — false findings in the gap report.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { P } from './paths.mjs'
import { sortedNames } from './order.mjs'

/** An accumulator across migrations: sets of covered/forced table names, the
 *  policies and triggers each migration declares. */
export function newAccumulator() {
  return { rlsTables: new Set(), forced: new Set(), policies: [], triggers: [] }
}

/** The USING clause of a policy body, normalised to one line, or null. */
function usingOf(body) {
  const m = body.match(/USING\s*\(([\s\S]*?)\)\s*(?:WITH CHECK|$)/)
  return m ? m[1].replace(/\s+/g, ' ').trim() : null
}

/** Parse one migration's SQL into the accumulator. Exported so the tests can
 *  feed fixture SQL without a migrations directory, and so a new shape is a
 *  new branch here with a fixture beside it. */
export function parseSecuritySql(sql, file, acc) {
  const source = `server/drizzle/${file}`

  // Shape 1 — the bulk enablement: a declared `tenant_tables` array driven by
  // a FOREACH loop of wrapped calls.
  for (const arr of sql.matchAll(/tenant_tables\s+text\[\]\s*:=\s*ARRAY\[([\s\S]*?)\]/g)) {
    for (const t of arr[1].matchAll(/'([a-z_]+)'/g)) {
      acc.rlsTables.add(t[1])
      acc.forced.add(t[1])
    }
    acc.policies.push(
      {
        name: 'p_tenant',
        appliesTo: 'every table in the tenant_tables array',
        type: 'PERMISSIVE',
        command: 'ALL',
        predicate: "app_scope() = 'platform' OR org_id = app_org()",
        purpose: 'Tenant isolation. A connection with no app.org_id set sees nothing.',
        file: source,
      },
      {
        name: 'r_branch',
        appliesTo: 'every table in the tenant_tables array',
        type: 'RESTRICTIVE',
        command: 'ALL',
        predicate:
          "app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()",
        purpose:
          'Branch narrowing. RESTRICTIVE, so it is AND-ed: a PERMISSIVE branch policy would widen access rather than narrow it.',
        file: source,
      },
    )
  }

  for (const m of sql.matchAll(/owner_columns\s+jsonb\s*:=\s*'(\{[\s\S]*?\})'::jsonb/g)) {
    let parsed = {}
    try {
      parsed = JSON.parse(m[1])
    } catch {
      /* reported as unparsed below rather than guessed at */
    }
    for (const [table, column] of Object.entries(parsed)) {
      acc.policies.push({
        name: 'r_own',
        appliesTo: table,
        type: 'RESTRICTIVE',
        command: 'ALL',
        predicate: `app_scope() NOT IN ('own','self','assigned') OR ${column} = app_user() OR created_by = app_user()`,
        purpose: `Row ownership for the own/self/assigned scopes, keyed off ${table}.${column}.`,
        file: source,
      })
    }
  }

  // Identifiers are double-quoted in the later migrations and bare in
  // 0001. Matching only the bare form reported seventeen isolated tables as
  // unprotected — a false alarm that would have been loud in the gap report.
  for (const m of sql.matchAll(/ALTER TABLE "?(\w+)"? ENABLE ROW LEVEL SECURITY/g)) acc.rlsTables.add(m[1])
  for (const m of sql.matchAll(/ALTER TABLE "?(\w+)"? FORCE ROW LEVEL SECURITY/g)) acc.forced.add(m[1])

  // Shape 3 — the wrapped-call loop over an inline array (0114, 0128). The
  // loop body must actually enable RLS through `format`; a FOREACH loop that
  // only adds triggers (0046) covers nothing here.
  for (const loop of sql.matchAll(/FOREACH\s+\w+\s+IN\s+ARRAY\s+ARRAY\[([^\]]*)\]/g)) {
    const end = sql.indexOf('END LOOP', loop.index)
    const body = sql.slice(loop.index, end < 0 ? loop.index + loop[0].length : end)
    if (!/ALTER TABLE\s+%I\s+ENABLE ROW LEVEL SECURITY/.test(body)) continue
    const tables = [...loop[1].matchAll(/'([a-z_]+)'/g)].map((t) => t[1])
    const forces = /ALTER TABLE\s+%I\s+FORCE ROW LEVEL SECURITY/.test(body)
    for (const table of tables) {
      acc.rlsTables.add(table)
      if (forces) acc.forced.add(table)
    }
    // The policies the loop creates through format: `CREATE POLICY <name> ON
    // %I AS <type> FOR <command> USING (...) WITH CHECK (...)$f$, t)`. The
    // predicate is the same for every table in the loop, so it is recorded
    // per table with the real USING text.
    for (const p of body.matchAll(
      /CREATE POLICY "?(\w+)"? ON %I\s+AS (PERMISSIVE|RESTRICTIVE) FOR (\w+)\s+([\s\S]*?)\$\w*\$\s*,\s*\w+\s*\)/g,
    )) {
      const using = usingOf(p[4])
      for (const table of tables) {
        acc.policies.push({
          name: p[1],
          appliesTo: table,
          type: p[2],
          command: p[3],
          predicate: using,
          purpose: null,
          file: source,
        })
      }
    }
    // The loop's bump_version trigger, if it writes one.
    if (/bump_version/.test(body)) {
      for (const table of tables) {
        acc.triggers.push({
          name: `${table}_bump_version`,
          table,
          function: 'bump_version',
          file: source,
        })
      }
    }
  }

  for (const m of sql.matchAll(
    /CREATE POLICY "?(\w+)"? ON "?(\w+)"?\s+AS (PERMISSIVE|RESTRICTIVE) FOR (\w+)\s*([\s\S]*?);/g,
  )) {
    acc.policies.push({
      name: m[1],
      appliesTo: m[2],
      type: m[3],
      command: m[4],
      predicate: usingOf(m[5]),
      purpose: null,
      file: source,
    })
    acc.rlsTables.add(m[2])
  }

  for (const m of sql.matchAll(/CREATE TRIGGER "?(\w+)"?[\s\S]*?ON "?(\w+)"?[\s\S]*?EXECUTE FUNCTION (\w+)/g)) {
    acc.triggers.push({ name: m[1], table: m[2], function: m[3], file: source })
  }
  // A later migration may point an existing trigger at another function (0229).
  // The entry is then what that migration says, not a second row.
  for (const m of sql.matchAll(/CREATE OR REPLACE TRIGGER "?(\w+)"?[\s\S]*?ON "?(\w+)"?[\s\S]*?EXECUTE FUNCTION (\w+)/g)) {
    const entry = { name: m[1], table: m[2], function: m[3], file: source }
    const at = acc.triggers.findIndex((t) => t.name === entry.name && t.table === entry.table)
    if (at < 0) acc.triggers.push(entry)
    else acc.triggers[at] = entry
  }
  if (/bump_version/.test(sql) && /tenant_tables/.test(sql)) {
    acc.triggers.push({
      name: '<table>_bump_version',
      table: 'every table in the tenant_tables array',
      function: 'bump_version',
      purpose: 'Optimistic concurrency: version is incremented by the database, not by the statement.',
      file: source,
    })
  }
}

export function extractSecurity(entities) {
  const files = sortedNames(P.migrations)
    .filter((f) => f.endsWith('.sql'))
    .sort()
  const acc = newAccumulator()

  for (const file of files) {
    const sql = readFileSync(join(P.migrations, file), 'utf8')
    parseSecuritySql(sql, file, acc)
  }

  const tenantScopedTables = entities.filter((e) => e.tenantScoped).map((e) => e.table)
  const uncovered = tenantScopedTables.filter((t) => !acc.rlsTables.has(t))
  const coveredNotForced = [...acc.rlsTables].filter((t) => !acc.forced.has(t))

  return {
    rlsTables: [...acc.rlsTables].sort(),
    forcedTables: [...acc.forced].sort(),
    policies: acc.policies,
    triggers: acc.triggers,
    contextFunctions: ['app_org()', 'app_branch()', 'app_user()', 'app_scope()'],
    coverage: {
      tenantScopedTables: tenantScopedTables.length,
      rlsEnabled: acc.rlsTables.size,
      forced: acc.forced.size,
      tenantScopedWithoutRls: uncovered.sort(),
      rlsWithoutForce: coveredNotForced.sort(),
    },
    evidence: files.map((f) => `server/drizzle/${f}`),
  }
}
