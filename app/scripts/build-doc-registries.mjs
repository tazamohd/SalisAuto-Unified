/** Extracts machine-readable registries from the ACTUAL SALIS AUTO source.
 *
 *  Everything this writes is derived from files on disk — route handlers,
 *  Drizzle migrations, RLS policies, contract schemas, screen barrels, test
 *  files. Nothing here is hand-asserted. If a fact is not in the source, it
 *  does not appear in the output.
 *
 *      node app/scripts/build-doc-registries.mjs
 *
 *  Writes project-control/*.json. Those JSON files are GENERATED — do not
 *  hand-edit them; edit the source or this extractor instead.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = path.join(ROOT, 'project-control')
const SERVER = path.join(ROOT, 'server')
const APP = path.join(ROOT, 'app')

const read = (p) => fs.readFileSync(p, 'utf8')
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/')

function walk(dir, test, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'dist') continue
    const p = path.join(dir, name)
    const st = fs.statSync(p)
    if (st.isDirectory()) walk(p, test, out)
    else if (test(name, p)) out.push(p)
  }
  return out
}

// ── API surface ─────────────────────────────────────────────────────────────
// Route prefixes come from the server entry's register() calls; the verbs and
// sub-paths from each route module. A path we cannot resolve a prefix for is
// emitted with prefix null rather than guessed.

const VERB_RE = /\b(?:app|fastify|server|instance|r)\s*\.\s*(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]*)['"`]/g
const REGISTER_RE = /register\s*\(\s*([A-Za-z0-9_$]+)\s*(?:,\s*\{[^}]*prefix\s*:\s*['"`]([^'"`]+)['"`])?/g
const IMPORT_RE = /import\s+(?:\{\s*([A-Za-z0-9_$ ,]+)\s*\}|([A-Za-z0-9_$]+))\s+from\s+['"`]([^'"`]+)['"`]/g

function resolvePrefixes() {
  const entries = walk(path.join(SERVER, 'src'), (n) => /^(index|app|server|main)\.ts$/.test(n))
  const byModule = new Map() // resolved module file basename -> prefix
  for (const file of entries) {
    const src = read(file)
    const imports = new Map() // local name -> imported path
    let m
    while ((m = IMPORT_RE.exec(src))) {
      const names = (m[1] || m[2] || '').split(',').map((s) => s.trim().split(/\s+as\s+/).pop()).filter(Boolean)
      for (const n of names) imports.set(n, m[3])
    }
    // This server mounts every route module inside ONE scoped register() that
    // carries the API prefix, then calls registerXxxRoutes(api, deps) within it.
    // So the prefix is a property of the entry file, not of each register call.
    const prefixes = [...src.matchAll(/prefix\s*:\s*['"`]([^'"`]+)['"`]/g)].map((x) => x[1])
    const prefix = prefixes[0] ?? null
    if (prefix === null) continue
    for (const call of src.matchAll(/\b(register[A-Za-z0-9_]*(?:Routes|Auth))\s*\(/g)) {
      const from = imports.get(call[1])
      if (!from) continue
      byModule.set(path.basename(from).replace(/\.(ts|js)$/, ''), prefix)
      byModule.set(path.basename(path.dirname(from)), prefix)
    }
  }
  return byModule
}

function extractApi() {
  const prefixes = resolvePrefixes()
  const files = walk(path.join(SERVER, 'src'), (n, p) => /\.ts$/.test(n) && /routes?/i.test(p))
  const endpoints = []
  for (const file of files) {
    const src = read(file)
    const key = path.basename(file).replace(/\.ts$/, '')
    const dirKey = path.basename(path.dirname(file))
    const prefix = prefixes.has(key) ? prefixes.get(key) : prefixes.has(dirKey) ? prefixes.get(dirKey) : null
    let m
    while ((m = VERB_RE.exec(src))) {
      const [, method, sub] = m
      endpoints.push({
        id: `${method.toUpperCase()} ${prefix ?? '?'}${sub}`,
        method: method.toUpperCase(),
        prefix,
        sub_path: sub,
        path: prefix === null ? null : `${prefix}${sub}`,
        module: key,
        source: rel(file),
        prefix_resolved: prefix !== null,
      })
    }
  }
  endpoints.sort((a, b) => a.id.localeCompare(b.id))
  return endpoints
}

// ── Data model ──────────────────────────────────────────────────────────────
// Parsed from server/drizzle/*.sql, which is the applied, forward-only
// migration history — the physical truth, not an ORM model's intent.

function splitTopLevel(body) {
  const parts = []
  let depth = 0
  let cur = ''
  for (const ch of body) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue }
    cur += ch
  }
  if (cur.trim()) parts.push(cur)
  return parts.map((s) => s.trim()).filter(Boolean)
}

function extractSchema() {
  const dir = path.join(SERVER, 'drizzle')
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort() : []
  const tables = new Map()
  const relationships = []
  const policies = []
  const migrations = []

  for (const f of files) {
    const src = read(path.join(dir, f))
    migrations.push({ file: `server/drizzle/${f}`, bytes: src.length })

    const tableRe = /CREATE TABLE(?:\s+IF NOT EXISTS)?\s+"?([A-Za-z0-9_]+)"?\s*\(([\s\S]*?)\n\)\s*;/gi
    let t
    while ((t = tableRe.exec(src))) {
      const [, name, body] = t
      const columns = []
      for (const line of splitTopLevel(body)) {
        const colM = line.match(/^"?([A-Za-z0-9_]+)"?\s+([A-Za-z0-9_ ()",]+?)(\s+(?:NOT NULL|DEFAULT|PRIMARY KEY|REFERENCES|UNIQUE|GENERATED)[\s\S]*)?$/i)
        if (!colM || /^(CONSTRAINT|PRIMARY|FOREIGN|UNIQUE|CHECK|EXCLUDE)\b/i.test(line)) continue
        const [, col, type, tail = ''] = colM
        columns.push({
          name: col,
          type: type.trim(),
          not_null: /NOT NULL/i.test(tail),
          primary_key: /PRIMARY KEY/i.test(tail) || /PRIMARY KEY\s*\(\s*"?\b/i.test(body) && new RegExp(`PRIMARY KEY\\s*\\(\\s*"?${col}"?`, 'i').test(body),
          has_default: /DEFAULT/i.test(tail),
        })
        const fk = tail.match(/REFERENCES\s+"?([A-Za-z0-9_]+)"?\s*\(\s*"?([A-Za-z0-9_]+)"?\s*\)([^,]*)/i)
        if (fk) {
          relationships.push({
            from_table: name, from_column: col, to_table: fk[1], to_column: fk[2],
            on_delete: (fk[3].match(/ON DELETE\s+([A-Z ]+)/i) || [, null])[1]?.trim() ?? null,
            mandatory: /NOT NULL/i.test(tail), source: `server/drizzle/${f}`,
          })
        }
      }
      tables.set(name, {
        name, source: `server/drizzle/${f}`, columns,
        tenant_scoped: columns.some((c) => c.name === 'org_id'),
        branch_scoped: columns.some((c) => c.name === 'branch_id'),
        soft_delete: columns.some((c) => /deleted_at/.test(c.name)),
        has_version: columns.some((c) => /^(version|row_version)$/.test(c.name)),
      })
    }

    // Foreign keys in this schema are declared as separate ALTER TABLE
    // statements (Drizzle's generated style), not inline REFERENCES.
    const fkRe = /ALTER TABLE\s+(?:ONLY\s+)?(?:"?public"?\.)?"?([A-Za-z0-9_]+)"?\s+ADD CONSTRAINT\s+"?([A-Za-z0-9_]+)"?\s+FOREIGN KEY\s*\(\s*"?([A-Za-z0-9_]+)"?\s*\)\s*REFERENCES\s+(?:"?public"?\.)?"?([A-Za-z0-9_]+)"?\s*\(\s*"?([A-Za-z0-9_]+)"?\s*\)([^;]*)/gi
    let fk
    while ((fk = fkRe.exec(src))) {
      relationships.push({
        constraint: fk[2],
        from_table: fk[1], from_column: fk[3],
        to_table: fk[4], to_column: fk[5],
        on_delete: (fk[6].match(/ON DELETE\s+([A-Za-z ]+?)(?:\s+ON UPDATE|\s*$)/i) || [, null])[1]?.trim() ?? null,
        on_update: (fk[6].match(/ON UPDATE\s+([A-Za-z ]+?)\s*$/i) || [, null])[1]?.trim() ?? null,
        source: `server/drizzle/${f}`,
      })
    }

    const polRe = /CREATE\s+(RESTRICTIVE\s+)?POLICY\s+"?([A-Za-z0-9_]+)"?\s+ON\s+"?([A-Za-z0-9_]+)"?([\s\S]*?);/gi
    let p
    while ((p = polRe.exec(src))) {
      if (p[3] === '%I') continue // templated — handled by the dynamic pass below
      policies.push({
        name: p[2], table: p[3], restrictive: Boolean(p[1]) || /AS\s+RESTRICTIVE/i.test(p[4]),
        command: (p[4].match(/FOR\s+([A-Z]+)/i) || [, 'ALL'])[1].toUpperCase(),
        applied: 'statically', source: `server/drizzle/${f}`,
      })
    }

    // Most tenant tables get their policies from a PL/pgSQL loop over a
    // declared table array, applied with EXECUTE format(..., %I). A regex that
    // only reads literal CREATE POLICY statements misses ALL of them and badly
    // understates isolation coverage — so expand the loop here.
    for (const blk of src.matchAll(/DO\s+\$\$([\s\S]*?)\$\$\s*;/g)) {
      const body = blk[1]
      const arrM = body.match(/ARRAY\s*\[([\s\S]*?)\]/)
      if (!arrM || !/ENABLE ROW LEVEL SECURITY/i.test(body)) continue
      const loopTables = [...arrM[1].matchAll(/'([A-Za-z0-9_]+)'/g)].map((x) => x[1])
      const forced = /FORCE ROW LEVEL SECURITY/i.test(body)
      for (const tpl of body.matchAll(/CREATE POLICY\s+([A-Za-z0-9_]+)\s+ON\s+%I\s+AS\s+(PERMISSIVE|RESTRICTIVE)\s+FOR\s+([A-Z]+)/gi)) {
        for (const t of loopTables) {
          policies.push({
            name: tpl[1], table: t,
            restrictive: /RESTRICTIVE/i.test(tpl[2]),
            command: tpl[3].toUpperCase(),
            applied: 'dynamically (PL/pgSQL loop)', forced,
            source: `server/drizzle/${f}`,
          })
        }
      }
    }
  }
  // Optionality and cardinality are DERIVED from the owning column (NOT NULL,
  // primary key), never asserted. A column we cannot resolve yields null
  // rather than a guess.
  const tableList = [...tables.values()]
  const colOf = (t, c) => tableList.find((x) => x.name === t)?.columns.find((y) => y.name === c)
  for (const r of relationships) {
    const col = colOf(r.from_table, r.from_column)
    r.mandatory = col ? col.not_null : null
    r.cardinality = col ? (col.primary_key ? 'one-to-one' : 'many-to-one') : null
  }
  return { tables: tableList, relationships, policies, migrations }
}

// ── Contract, screens, tests ────────────────────────────────────────────────

function extractContract() {
  const dir = path.join(ROOT, 'packages', 'contract', 'src')
  const files = walk(dir, (n) => /\.ts$/.test(n))
  const out = []
  for (const file of files) {
    const src = read(file)
    const schemas = [...src.matchAll(/export\s+const\s+([A-Za-z0-9_]+)\s*=\s*z\./g)].map((m) => m[1])
    const types = [...src.matchAll(/export\s+type\s+([A-Za-z0-9_]+)/g)].map((m) => m[1])
    if (schemas.length || types.length) {
      out.push({ source: rel(file), group: path.basename(path.dirname(file)), schemas, types })
    }
  }
  return out
}

function extractScreens() {
  const dir = path.join(APP, 'src', 'screens')
  const files = walk(dir, (n) => /\.tsx?$/.test(n))
  const barrels = files.filter((f) => /domains[\\/][^\\/]+\.ts$/.test(f))
  const screens = []
  for (const b of barrels) {
    const src = read(b)
    for (const m of src.matchAll(/['"`](\/[A-Za-z0-9_\-/:]*)['"`]/g)) {
      screens.push({ route: m[1], domain: path.basename(b).replace(/\.ts$/, ''), source: rel(b) })
    }
  }
  return {
    screen_files: files.filter((f) => /\.tsx$/.test(f)).length,
    domain_barrels: barrels.map((b) => rel(b)),
    declared_routes: screens,
  }
}

function extractTests() {
  const pick = (dir) => walk(dir, (n) => /\.(test|spec)\.[tj]sx?$/.test(n))
  const appTests = pick(path.join(APP, 'src')).concat(pick(path.join(APP, 'tests')))
  const e2e = pick(path.join(APP, 'e2e'))
  const serverTests = pick(path.join(SERVER, 'src')).concat(pick(path.join(SERVER, 'tests')))
  const count = (files) => files.reduce((n, f) => n + (read(f).match(/\b(it|test)\s*\(/g) || []).length, 0)
  return {
    app_test_files: appTests.length, app_cases: count(appTests),
    server_test_files: serverTests.length, server_cases: count(serverTests),
    e2e_files: e2e.length, e2e_cases: count(e2e),
    e2e_specs: e2e.map((f) => rel(f)),
  }
}

// ── Emit ────────────────────────────────────────────────────────────────────

const STAMP = {
  generated_at: new Date().toISOString().slice(0, 10),
  generator: 'app/scripts/build-doc-registries.mjs',
  warning: 'GENERATED from source. Do not hand-edit. Re-run the generator instead.',
}

function writeRegistry(name, payload) {
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, name), JSON.stringify({ ...STAMP, ...payload }, null, 2) + '\n')
}

const api = extractApi()
const schema = extractSchema()
const contract = extractContract()
const screens = extractScreens()
const tests = extractTests()

writeRegistry('API_REGISTRY.json', {
  source: 'server/src/**/routes*.ts (verbs) + server entry register() calls (prefixes)',
  totals: {
    endpoints: api.length,
    prefix_resolved: api.filter((e) => e.prefix_resolved).length,
    prefix_unresolved: api.filter((e) => !e.prefix_resolved).length,
    modules: new Set(api.map((e) => e.module)).size,
  },
  endpoints: api,
})

writeRegistry('ENTITY_REGISTRY.json', {
  source: 'server/drizzle/*.sql — applied forward-only migrations',
  totals: {
    tables: schema.tables.length,
    tenant_scoped: schema.tables.filter((t) => t.tenant_scoped).length,
    branch_scoped: schema.tables.filter((t) => t.branch_scoped).length,
    soft_delete: schema.tables.filter((t) => t.soft_delete).length,
    columns: schema.tables.reduce((n, t) => n + t.columns.length, 0),
    migrations: schema.migrations.length,
  },
  migrations: schema.migrations,
  tables: schema.tables,
})

writeRegistry('RELATIONSHIP_REGISTRY.json', {
  source: 'REFERENCES clauses in server/drizzle/*.sql',
  totals: { relationships: schema.relationships.length },
  relationships: schema.relationships,
})

const covered = new Set(schema.policies.map((p) => p.table))
const uncovered = schema.tables.map((t) => t.name).filter((n) => !covered.has(n))
const tenantUncovered = schema.tables.filter((t) => t.tenant_scoped && !covered.has(t.name)).map((t) => t.name)

writeRegistry('PERMISSION_REGISTRY.json', {
  source: 'CREATE POLICY statements in server/drizzle/*.sql — both literal and expanded from the PL/pgSQL loop',
  note: 'RLS policies are the enforced isolation boundary. Application-role RBAC is declared elsewhere and is NOT represented here.',
  totals: {
    policies: schema.policies.length,
    restrictive: schema.policies.filter((p) => p.restrictive).length,
    applied_dynamically: schema.policies.filter((p) => p.applied !== 'statically').length,
    tables_total: schema.tables.length,
    tables_covered: covered.size,
    tables_uncovered: uncovered.length,
  },
  // A table carrying org_id but no policy is the case worth review: it holds
  // tenant data that the database is not isolating.
  tenant_scoped_without_policy: tenantUncovered,
  tables_without_policy: uncovered,
  policies: schema.policies,
})

writeRegistry('TEST_REGISTRY.json', { source: 'test files on disk', ...tests })

writeRegistry('CONTRACT_REGISTRY.json', {
  source: 'packages/contract/src/**/*.ts',
  totals: { files: contract.length, schemas: contract.reduce((n, c) => n + c.schemas.length, 0) },
  modules: contract,
})

writeRegistry('SCREEN_REGISTRY.json', { source: 'app/src/screens/**', ...screens })

console.log('registries generated from source:')
console.log(`  API endpoints    : ${api.length} (${api.filter((e) => !e.prefix_resolved).length} unresolved prefix)`)
console.log(`  tables           : ${schema.tables.length} (${schema.relationships.length} FK relationships)`)
console.log(`  RLS policies     : ${schema.policies.length} over ${new Set(schema.policies.map((p) => p.table)).size} tables`)
console.log(`  contract schemas : ${contract.reduce((n, c) => n + c.schemas.length, 0)}`)
console.log(`  screen files     : ${screens.screen_files}`)
console.log(`  tests            : app ${tests.app_cases} / server ${tests.server_cases} / e2e ${tests.e2e_cases}`)
