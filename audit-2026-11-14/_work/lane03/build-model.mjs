// Lane 03 (database) — static replay of server/drizzle/*.sql in journal order.
// Read-only. Builds a model of what the migrations create (tables, columns,
// constraints, indexes, RLS flags, policies, triggers, functions, grants) and
// writes sql-model.json + unhandled.txt next to this script.
//
// Usage (from repo root):  node audit-2026-11-14/_work/lane03/build-model.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..', '..')
const DRIZZLE = path.join(ROOT, 'server', 'drizzle')
const journal = JSON.parse(fs.readFileSync(path.join(DRIZZLE, 'meta', '_journal.json'), 'utf8')).entries

const M = {
  tables: {}, // name -> table
  indexes: {}, // name -> index
  functions: {}, // name -> {at, definer}
  enums: {},
  grants: [],
  dropped: [],
  stats: { createTableStmts: 0, createIndexStmts: 0, concurrently: 0, notValid: 0, validate: 0 },
}
const unhandled = []
let CUR = { file: '', line: 0 }
const at = () => `${CUR.file}:${CUR.line}`

/* ----------------------------------------------------------------- lexing */

/** Replace comments with spaces (newlines kept so offsets → line numbers hold).
 *  Single-quoted strings are respected; dollar-quoted bodies are transparent. */
function stripComments(src) {
  let out = ''
  let i = 0
  const n = src.length
  while (i < n) {
    const c = src[i]
    const d = src[i + 1]
    if (c === "'") {
      let j = i + 1
      while (j < n) {
        if (src[j] === "'" && src[j + 1] === "'") j += 2
        else if (src[j] === "'") break
        else j++
      }
      out += src.slice(i, j + 1)
      i = j + 1
    } else if (c === '-' && d === '-') {
      let j = i
      while (j < n && src[j] !== '\n') j++
      out += ' '.repeat(j - i)
      i = j
    } else if (c === '/' && d === '*') {
      let j = src.indexOf('*/', i + 2)
      if (j === -1) j = n - 2
      out += src.slice(i, j + 2).replace(/[^\n]/g, ' ')
      i = j + 2
    } else {
      out += c
      i++
    }
  }
  return out
}

/** Split into statements on `;` outside strings, parens and dollar quotes.
 *  Returns [{text, offset}]. */
function splitStatements(src, { dollarOpaque = true } = {}) {
  const res = []
  let start = 0
  let depth = 0
  let i = 0
  const n = src.length
  while (i < n) {
    const c = src[i]
    if (c === "'") {
      i++
      while (i < n) {
        if (src[i] === "'" && src[i + 1] === "'") i += 2
        else if (src[i] === "'") break
        else i++
      }
      i++
      continue
    }
    if (c === '$' && dollarOpaque) {
      const m = /^\$([A-Za-z_]*)\$/.exec(src.slice(i, i + 40))
      if (m) {
        const end = src.indexOf(m[0], i + m[0].length)
        if (end !== -1) {
          i = end + m[0].length
          continue
        }
      }
    }
    if (c === '(') depth++
    else if (c === ')') depth--
    else if (c === ';' && depth <= 0) {
      res.push({ text: src.slice(start, i), offset: start })
      start = i + 1
      depth = 0
    }
    i++
  }
  if (src.slice(start).trim()) res.push({ text: src.slice(start), offset: start })
  return res
}

function splitTop(s, sep = ',') {
  const parts = []
  let depth = 0
  let cur = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === "'") {
      let j = i + 1
      while (j < s.length) {
        if (s[j] === "'" && s[j + 1] === "'") j += 2
        else if (s[j] === "'") break
        else j++
      }
      cur += s.slice(i, j + 1)
      i = j
      continue
    }
    if (c === '$') {
      const m = /^\$([A-Za-z_]*)\$/.exec(s.slice(i, i + 40))
      if (m) {
        const end = s.indexOf(m[0], i + m[0].length)
        if (end !== -1) {
          cur += s.slice(i, end + m[0].length)
          i = end + m[0].length - 1
          continue
        }
      }
    }
    if (c === '(' || c === '[') depth++
    else if (c === ')' || c === ']') depth--
    if (c === sep && depth === 0) {
      parts.push(cur)
      cur = ''
    } else cur += c
  }
  if (cur.trim()) parts.push(cur)
  return parts
}

/** Text of the balanced (...) group starting at s[open] === '('. */
function balanced(s, open) {
  let depth = 0
  for (let i = open; i < s.length; i++) {
    const c = s[i]
    if (c === "'") {
      i++
      while (i < s.length) {
        if (s[i] === "'" && s[i + 1] === "'") i += 2
        else if (s[i] === "'") break
        else i++
      }
      continue
    }
    if (c === '(') depth++
    else if (c === ')') {
      depth--
      if (depth === 0) return { inner: s.slice(open + 1, i), end: i }
    }
  }
  return { inner: s.slice(open + 1), end: s.length }
}

const ident = (s) => s.trim().replace(/^"?public"?\./i, '').replace(/^"|"$/g, '').trim()
const norm = (s) => s.replace(/\s+/g, ' ').trim()
const colList = (s) => splitTop(s).map((c) => norm(c).replace(/"/g, ''))

/* ------------------------------------------------------------------ model */

function table(name, create = false) {
  if (!M.tables[name]) {
    if (!create) {
      unhandled.push(`${at()} reference to unknown table ${name}`)
    }
    M.tables[name] = {
      name,
      createdAt: create ? at() : null,
      columns: {},
      constraints: {},
      rls: { enabled: null, forced: null },
      policies: {},
      triggers: {},
      createCount: 0,
    }
  }
  return M.tables[name]
}

function parseColumn(def, t) {
  const m = /^\s*"?([A-Za-z_][\w]*)"?\s+([\s\S]*)$/.exec(def)
  if (!m) return unhandled.push(`${at()} column? ${norm(def).slice(0, 80)}`)
  const name = m[1]
  const rest = m[2]
  const stop = /\b(NOT\s+NULL|NULL|DEFAULT|PRIMARY\s+KEY|REFERENCES|UNIQUE|CHECK|CONSTRAINT|GENERATED|COLLATE)\b/i.exec(rest)
  const type = norm(stop ? rest.slice(0, stop.index) : rest).toLowerCase()
  const col = {
    type,
    notNull: /\bNOT\s+NULL\b/i.test(rest) || /\bPRIMARY\s+KEY\b/i.test(rest),
    hasDefault: /\bDEFAULT\b/i.test(rest),
    def: norm(rest),
    at: at(),
  }
  const dm = /\bDEFAULT\s+([\s\S]*?)(?=\s+(NOT\s+NULL|NULL\b|PRIMARY|REFERENCES|UNIQUE|CHECK|CONSTRAINT)|$)/i.exec(rest)
  if (dm) col.default = norm(dm[1])
  t.columns[name] = col
  if (/\bPRIMARY\s+KEY\b/i.test(rest)) t.constraints[`${t.name}_pkey`] = { type: 'p', cols: [name], at: at() }
  if (/\bUNIQUE\b/i.test(rest)) t.constraints[`${t.name}_${name}_key`] = { type: 'u', cols: [name], at: at() }
  const rm = /\bREFERENCES\s+([\w".]+)\s*(\(([^)]*)\))?([\s\S]*)$/i.exec(rest)
  if (rm) {
    const od = /ON\s+DELETE\s+(CASCADE|RESTRICT|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)/i.exec(rm[4] || '')
    t.constraints[`${t.name}_${name}_fkey`] = {
      type: 'f',
      cols: [name],
      refTable: ident(rm[1]),
      refCols: rm[3] ? colList(rm[3]) : ['id'],
      onDelete: od ? norm(od[1]).toLowerCase() : 'no action',
      inline: true,
      at: at(),
    }
  }
  const cm = /\bCHECK\s*\(/i.exec(rest)
  if (cm) {
    const b = balanced(rest, cm.index + cm[0].length - 1)
    const nm = /\bCONSTRAINT\s+"?(\w+)"?\s+CHECK/i.exec(rest)
    t.constraints[nm ? nm[1] : `${t.name}_${name}_check`] = { type: 'c', expr: norm(b.inner), at: at() }
  }
}

function parseConstraint(def, t, anonTag) {
  let s = def.trim()
  let name = null
  const nm = /^CONSTRAINT\s+"?(\w+)"?\s+/i.exec(s)
  if (nm) {
    name = nm[1]
    s = s.slice(nm[0].length)
  }
  const notValid = /\bNOT\s+VALID\b/i.test(s)
  if (notValid) M.stats.notValid++
  if (/^FOREIGN\s+KEY/i.test(s)) {
    const p = s.indexOf('(')
    const b = balanced(s, p)
    const rm = /REFERENCES\s+([\w".]+)\s*(\(([^)]*)\))?/i.exec(s.slice(b.end))
    const od = /ON\s+DELETE\s+(CASCADE|RESTRICT|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)/i.exec(s)
    const cols = colList(b.inner)
    t.constraints[name ?? `${t.name}_${cols.join('_')}_fkey`] = {
      type: 'f',
      cols,
      refTable: rm ? ident(rm[1]) : '?',
      refCols: rm && rm[3] ? colList(rm[3]) : ['id'],
      onDelete: od ? norm(od[1]).toLowerCase() : 'no action',
      notValid,
      at: at(),
    }
  } else if (/^CHECK/i.test(s)) {
    const b = balanced(s, s.indexOf('('))
    t.constraints[name ?? `${t.name}_check_${anonTag}`] = { type: 'c', expr: norm(b.inner), notValid, at: at() }
  } else if (/^UNIQUE/i.test(s)) {
    const b = balanced(s, s.indexOf('('))
    const cols = colList(b.inner)
    t.constraints[name ?? `${t.name}_${cols.join('_')}_key`] = { type: 'u', cols, at: at() }
  } else if (/^PRIMARY\s+KEY/i.test(s)) {
    const b = balanced(s, s.indexOf('('))
    const cols = colList(b.inner)
    t.constraints[name ?? `${t.name}_pkey`] = { type: 'p', cols, at: at() }
    for (const c of cols) if (t.columns[c]) t.columns[c].notNull = true
  } else if (/^EXCLUDE/i.test(s)) {
    t.constraints[name ?? `${t.name}_excl_${anonTag}`] = { type: 'x', expr: norm(s), at: at() }
  } else unhandled.push(`${at()} constraint? ${norm(def).slice(0, 100)}`)
}

function createTable(s) {
  const m = /CREATE\s+(?:UNLOGGED\s+)?TABLE\s+(IF\s+NOT\s+EXISTS\s+)?([\w".]+)\s*\(/i.exec(s)
  const name = ident(m[2])
  M.stats.createTableStmts++
  const exists = !!M.tables[name] && M.tables[name].createdAt
  if (exists && m[1]) {
    M.tables[name].createCount++
    M.tables[name].duplicateCreates = [...(M.tables[name].duplicateCreates ?? []), at()]
    return // CREATE TABLE IF NOT EXISTS on an existing table is a no-op
  }
  if (exists) unhandled.push(`${at()} CREATE TABLE ${name} without IF NOT EXISTS on an existing table`)
  const t = table(name, true)
  t.createdAt = at()
  t.createCount++
  const b = balanced(s, m.index + m[0].length - 1)
  let k = 0
  for (const item of splitTop(b.inner)) {
    const it = item.trim()
    if (!it) continue
    if (/^(CONSTRAINT|PRIMARY\s+KEY|UNIQUE|CHECK|FOREIGN\s+KEY|EXCLUDE)\b/i.test(it)) parseConstraint(it, t, k++)
    else parseColumn(it, t)
  }
}

function alterTable(s) {
  const m = /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?([\w".]+)\s+([\s\S]*)$/i.exec(s)
  const name = ident(m[1])
  const t = table(name)
  let k = 0
  for (const raw of splitTop(m[2])) {
    const a = raw.trim()
    let x
    if (/^ENABLE\s+ROW\s+LEVEL\s+SECURITY/i.test(a)) t.rls.enabled = at()
    else if (/^FORCE\s+ROW\s+LEVEL\s+SECURITY/i.test(a)) t.rls.forced = at()
    else if (/^DISABLE\s+ROW\s+LEVEL\s+SECURITY/i.test(a)) {
      t.rls.enabled = null
      t.rls.disabledAt = at()
    } else if (/^NO\s+FORCE\s+ROW\s+LEVEL\s+SECURITY/i.test(a)) {
      t.rls.forced = null
      t.rls.unforcedAt = at()
    } else if ((x = /^ADD\s+(CONSTRAINT\s+[\s\S]*|PRIMARY\s+KEY[\s\S]*|UNIQUE\s*\([\s\S]*|CHECK\s*\([\s\S]*|FOREIGN\s+KEY[\s\S]*)$/i.exec(a)))
      parseConstraint(x[1], t, `a${k++}`)
    else if ((x = /^ADD\s+(?:COLUMN\s+)?(IF\s+NOT\s+EXISTS\s+)?([\s\S]*)$/i.exec(a))) {
      const cn = /^"?(\w+)"?/.exec(x[2].trim())[1]
      if (t.columns[cn] && x[1]) continue
      if (t.columns[cn]) unhandled.push(`${at()} ADD COLUMN ${name}.${cn} already exists`)
      parseColumn(x[2], t)
      t.columns[cn].added = true
    } else if ((x = /^DROP\s+CONSTRAINT\s+(?:IF\s+EXISTS\s+)?"?(\w+)"?/i.exec(a))) {
      if (t.constraints[x[1]]) {
        M.dropped.push({ kind: 'constraint', table: name, name: x[1], was: t.constraints[x[1]], at: at() })
        delete t.constraints[x[1]]
      } else M.dropped.push({ kind: 'constraint', table: name, name: x[1], was: null, at: at() })
    } else if ((x = /^DROP\s+(?:COLUMN\s+)?(?:IF\s+EXISTS\s+)?"?(\w+)"?/i.exec(a))) {
      M.dropped.push({ kind: 'column', table: name, name: x[1], at: at() })
      delete t.columns[x[1]]
    } else if ((x = /^ALTER\s+(?:COLUMN\s+)?"?(\w+)"?\s+([\s\S]*)$/i.exec(a))) {
      const c = t.columns[x[1]]
      const act = norm(x[2])
      if (!c) unhandled.push(`${at()} ALTER COLUMN on unknown ${name}.${x[1]}`)
      else if (/^SET\s+NOT\s+NULL/i.test(act)) {
        c.notNull = true
        c.setNotNullAt = at()
      } else if (/^DROP\s+NOT\s+NULL/i.test(act)) {
        c.notNull = false
        c.dropNotNullAt = at()
      } else if (/^(SET\s+DATA\s+)?TYPE\s+/i.test(act)) {
        const ty = act.replace(/^(SET\s+DATA\s+)?TYPE\s+/i, '').replace(/\s+USING[\s\S]*$/i, '')
        c.retypes = [...(c.retypes ?? []), { from: c.type, to: ty.toLowerCase(), at: at() }]
        c.type = ty.toLowerCase()
      } else if (/^SET\s+DEFAULT/i.test(act)) {
        c.hasDefault = true
        c.default = act.replace(/^SET\s+DEFAULT\s+/i, '')
      } else if (/^DROP\s+DEFAULT/i.test(act)) {
        c.hasDefault = false
        delete c.default
      } else unhandled.push(`${at()} ALTER COLUMN action? ${act.slice(0, 80)}`)
    } else if ((x = /^RENAME\s+TO\s+"?(\w+)"?/i.exec(a))) renameTable(name, x[1])
    else if ((x = /^RENAME\s+CONSTRAINT\s+"?(\w+)"?\s+TO\s+"?(\w+)"?/i.exec(a))) {
      if (t.constraints[x[1]]) {
        t.constraints[x[2]] = t.constraints[x[1]]
        delete t.constraints[x[1]]
      }
    } else if ((x = /^RENAME\s+(?:COLUMN\s+)?"?(\w+)"?\s+TO\s+"?(\w+)"?/i.exec(a))) {
      t.columns[x[2]] = t.columns[x[1]]
      delete t.columns[x[1]]
    } else if ((x = /^VALIDATE\s+CONSTRAINT\s+"?(\w+)"?/i.exec(a))) {
      M.stats.validate++
      if (t.constraints[x[1]]) t.constraints[x[1]].validatedAt = at()
    } else if (/^(ENABLE|DISABLE)\s+TRIGGER/i.test(a)) {
      M.triggerToggles = [...(M.triggerToggles ?? []), { table: name, action: norm(a), at: at() }]
    } else unhandled.push(`${at()} ALTER TABLE ${name} action? ${norm(a).slice(0, 100)}`)
  }
}

function renameTable(from, to) {
  const t = M.tables[from]
  if (!t) return
  delete M.tables[from]
  t.name = to
  t.renamedFrom = from
  t.renamedAt = at()
  M.tables[to] = t
  for (const ix of Object.values(M.indexes)) if (ix.table === from) ix.table = to
}

function createIndex(s) {
  const m = /CREATE\s+(UNIQUE\s+)?INDEX\s+(CONCURRENTLY\s+)?(IF\s+NOT\s+EXISTS\s+)?"?(\w+)"?\s+ON\s+(?:ONLY\s+)?([\w".]+)\s*(USING\s+(\w+)\s*)?\(/i.exec(s)
  if (!m) return unhandled.push(`${at()} index? ${norm(s).slice(0, 100)}`)
  M.stats.createIndexStmts++
  if (m[2]) M.stats.concurrently++
  const name = m[4]
  const b = balanced(s, m.index + m[0].length - 1)
  const rest = s.slice(b.end + 1)
  const wm = /\bWHERE\b([\s\S]*)$/i.exec(rest)
  const inc = /\bINCLUDE\s*\(([^)]*)\)/i.exec(rest)
  if (M.indexes[name]) {
    if (!m[3]) unhandled.push(`${at()} CREATE INDEX ${name} duplicates ${M.indexes[name].at}`)
    M.indexes[name].dupAt = [...(M.indexes[name].dupAt ?? []), at()]
    return
  }
  M.indexes[name] = {
    name,
    table: ident(m[5]),
    unique: !!m[1],
    method: (m[7] || 'btree').toLowerCase(),
    cols: colList(b.inner),
    where: wm ? norm(wm[1]) : null,
    include: inc ? colList(inc[1]) : null,
    at: at(),
  }
}

function createPolicy(s) {
  const m = /CREATE\s+POLICY\s+"?(\w+)"?\s+ON\s+([\w".]+)([\s\S]*)$/i.exec(s)
  const t = table(ident(m[2]))
  const rest = m[3]
  const kind = /\bAS\s+RESTRICTIVE\b/i.test(rest) ? 'RESTRICTIVE' : 'PERMISSIVE'
  const cmd = (/\bFOR\s+(ALL|SELECT|INSERT|UPDATE|DELETE)\b/i.exec(rest) || [, 'ALL'])[1].toUpperCase()
  const to = /\bTO\s+([\w", ]+?)(?=\s+USING|\s+WITH|\s*$)/i.exec(rest)
  let using = null
  let check = null
  const um = /\bUSING\s*\(/i.exec(rest)
  if (um) using = norm(balanced(rest, um.index + um[0].length - 1).inner)
  const cm = /\bWITH\s+CHECK\s*\(/i.exec(rest)
  if (cm) check = norm(balanced(rest, cm.index + cm[0].length - 1).inner)
  if (t.policies[m[1]]) unhandled.push(`${at()} policy ${m[1]} on ${t.name} already exists (${t.policies[m[1]].at})`)
  t.policies[m[1]] = { kind, cmd, using, check, to: to ? norm(to[1]) : null, at: at() }
}

function createTrigger(s) {
  const m = /CREATE\s+(OR\s+REPLACE\s+)?(CONSTRAINT\s+)?TRIGGER\s+"?(\w+)"?\s+([\s\S]*?)\s+ON\s+([\w".]+)([\s\S]*)$/i.exec(s)
  if (!m) return unhandled.push(`${at()} trigger? ${norm(s).slice(0, 100)}`)
  const t = table(ident(m[5]))
  const fn = /EXECUTE\s+(?:FUNCTION|PROCEDURE)\s+([\w".]+)/i.exec(m[6])
  t.triggers[m[3]] = {
    timing: norm(m[4]),
    constraint: !!m[2],
    deferred: /INITIALLY\s+DEFERRED/i.test(m[6]),
    level: /FOR\s+EACH\s+STATEMENT/i.test(m[6]) ? 'STATEMENT' : /FOR\s+EACH\s+ROW/i.test(m[6]) ? 'ROW' : 'STATEMENT(default)',
    fn: fn ? ident(fn[1]) : '?',
    at: at(),
  }
}

/* ------------------------------------------------------------- dispatcher */

function handle(stmt) {
  const s = stmt
  // order matters: find the earliest keyword match
  const cands = [
    [/\bCREATE\s+(?:UNLOGGED\s+)?TABLE\b/i, createTable],
    [/\bALTER\s+TABLE\b/i, alterTable],
    [/\bCREATE\s+(?:UNIQUE\s+)?INDEX\b/i, createIndex],
    [/\bCREATE\s+POLICY\b/i, createPolicy],
    [/\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:CONSTRAINT\s+)?TRIGGER\b/i, createTrigger],
    [/\bCREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\b/i, (x) => {
      const m = /FUNCTION\s+([\w".]+)\s*\(/i.exec(x)
      const name = ident(m[1])
      M.functions[name] = {
        at: at(),
        firstAt: M.functions[name]?.firstAt ?? at(),
        securityDefiner: /SECURITY\s+DEFINER/i.test(x),
        searchPath: /SET\s+search_path/i.test(x),
        volatility: (/\b(STABLE|IMMUTABLE|VOLATILE)\b/i.exec(x.split(/\bAS\b/i)[0]) || [, ''])[1],
        returnsTrigger: /RETURNS\s+trigger/i.test(x),
      }
    }],
    [/\bALTER\s+POLICY\b/i, (x) => {
      const m = /ALTER\s+POLICY\s+"?(\w+)"?\s+ON\s+([\w".]+)([\s\S]*)$/i.exec(x)
      const t = table(ident(m[2]))
      const p = t.policies[m[1]]
      if (!p) return unhandled.push(`${at()} ALTER POLICY on unknown ${m[1]} / ${t.name}`)
      const um = /\bUSING\s*\(/i.exec(m[3])
      if (um) p.using = norm(balanced(m[3], um.index + um[0].length - 1).inner)
      const cm = /\bWITH\s+CHECK\s*\(/i.exec(m[3])
      if (cm) p.check = norm(balanced(m[3], cm.index + cm[0].length - 1).inner)
      p.alteredAt = at()
    }],
    [/\bDROP\s+POLICY\b/i, (x) => {
      const m = /DROP\s+POLICY\s+(?:IF\s+EXISTS\s+)?"?(\w+)"?\s+ON\s+([\w".]+)/i.exec(x)
      const t = table(ident(m[2]))
      if (t.policies[m[1]]) M.dropped.push({ kind: 'policy', table: t.name, name: m[1], at: at() })
      delete t.policies[m[1]]
    }],
    [/\bDROP\s+TRIGGER\b/i, (x) => {
      const m = /DROP\s+TRIGGER\s+(?:IF\s+EXISTS\s+)?"?(\w+)"?\s+ON\s+([\w".]+)/i.exec(x)
      const t = table(ident(m[2]))
      if (t.triggers[m[1]]) M.dropped.push({ kind: 'trigger', table: t.name, name: m[1], at: at() })
      delete t.triggers[m[1]]
    }],
    [/\bDROP\s+INDEX\b/i, (x) => {
      const m = /DROP\s+INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+EXISTS\s+)?"?(\w+)"?/i.exec(x)
      if (M.indexes[m[1]]) M.dropped.push({ kind: 'index', name: m[1], was: M.indexes[m[1]], at: at() })
      delete M.indexes[m[1]]
    }],
    [/\bDROP\s+TABLE\b/i, (x) => {
      const m = /DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([\w".]+)/i.exec(x)
      M.dropped.push({ kind: 'table', name: ident(m[1]), at: at() })
      delete M.tables[ident(m[1])]
    }],
    [/\bDROP\s+FUNCTION\b/i, (x) => M.dropped.push({ kind: 'function', name: norm(x).slice(0, 80), at: at() })],
    [/\bCREATE\s+TYPE\b/i, (x) => {
      const m = /CREATE\s+TYPE\s+([\w".]+)/i.exec(x)
      M.enums[ident(m[1])] = { at: at() }
    }],
    [/\b(GRANT|REVOKE)\b/i, (x) => M.grants.push({ sql: norm(x).slice(0, 240), at: at() })],
    [/\bALTER\s+INDEX\b/i, (x) => {
      const m = /ALTER\s+INDEX\s+(?:IF\s+EXISTS\s+)?"?(\w+)"?\s+RENAME\s+TO\s+"?(\w+)"?/i.exec(x)
      if (m && M.indexes[m[1]]) {
        M.indexes[m[2]] = { ...M.indexes[m[1]], name: m[2], renamedFrom: m[1] }
        delete M.indexes[m[1]]
      } else unhandled.push(`${at()} ALTER INDEX? ${norm(x).slice(0, 100)}`)
    }],
  ]
  let best = null
  for (const [re, fn] of cands) {
    const m = re.exec(s)
    if (m && (!best || m.index < best.index)) best = { index: m.index, fn }
  }
  if (!best) {
    const head = norm(s).slice(0, 60)
    if (/^(INSERT|UPDATE|DELETE|SELECT|WITH|COMMENT|SET|ANALYZE|LOCK|BEGIN|COMMIT|END|RAISE|PERFORM|IF|EXCEPTION|DECLARE|NULL|CREATE\s+EXTENSION|CREATE\s+SEQUENCE|CREATE\s+(OR\s+REPLACE\s+)?VIEW|RETURN|LOOP|FOR|CONTINUE|ELSE|ELSIF)\b/i.test(head) || !head)
      M.stats.other = (M.stats.other ?? 0) + 1
    else unhandled.push(`${at()} stmt? ${head}`)
    return
  }
  try {
    best.fn(s.slice(best.index))
  } catch (e) {
    unhandled.push(`${at()} PARSE ERROR ${e.message}: ${norm(s).slice(0, 100)}`)
  }
}

/* ------------------------------------------------------ DO-block handling */

function evalExpr(expr, env) {
  const parts = splitTop(expr, '|').filter((p) => p.trim())
  let out = ''
  for (const p0 of parts) {
    const p = p0.trim()
    if (/^'.*'$/s.test(p)) out += p.slice(1, -1).replace(/''/g, "'")
    else if (p in env) out += env[p]
    else return null
  }
  return out
}

function expandFormat(call, env) {
  // call: text inside EXECUTE format( ... )
  const args = splitTop(call)
  let f = args[0].trim()
  const dq = /^\$([A-Za-z_]*)\$([\s\S]*)\$\1\$$/.exec(f)
  if (dq) f = dq[2]
  else if (/^'[\s\S]*'$/.test(f)) f = f.slice(1, -1).replace(/''/g, "'")
  else return null
  let i = 1
  let ok = true
  const out = f.replace(/%([IsL])/g, (_, k) => {
    const v = args[i] !== undefined ? evalExpr(args[i], env) : null
    i++
    if (v === null) {
      ok = false
      return '«?»'
    }
    return k === 'I' ? `"${v}"` : k === 'L' ? `'${v}'` : v
  })
  return { sql: out, ok }
}

function doBlock(body, baseOffset, lineOf) {
  const fe = /FOREACH\s+(\w+)\s+(SLICE\s+1\s+)?IN\s+ARRAY\s+/i.exec(body)
  const special = CUR.file
  if (/EXECUTE stmt/.test(body) && /regexp_replace\(pol\.qual/.test(body)) return initplanRewrite()
  if (special.startsWith('0064_')) return retire0064(body, baseOffset, lineOf)
  if (special.startsWith('0014_') && /CREATE POLICY r_self ON %I/.test(body)) return blanket(body, 'r_self', 'self', 'self_predicates', baseOffset, lineOf)
  if (special.startsWith('0069_') && /CREATE POLICY r_external ON %I/.test(body)) return blanket(body, 'r_external', 'external', 'external_predicates', baseOffset, lineOf)
  if (fe) {
    const v = fe[1]
    let arrSrc = body.slice(fe.index + fe[0].length)
    let elems
    const lit = /^ARRAY\s*\[/i.exec(arrSrc)
    if (lit) {
      const close = arrSrc.indexOf(']')
      elems = splitTop(arrSrc.slice(lit[0].length, close)).map((e) => e.trim().replace(/^'|'$/g, ''))
    } else {
      const an = /^(\w+)/.exec(arrSrc)[1]
      const decl = new RegExp(`\\b${an}\\s+text\\[\\]\\s*:=\\s*ARRAY\\s*\\[([\\s\\S]*?)\\]`, 'i').exec(body)
      elems = decl ? splitTop(decl[1]).map((e) => e.trim().replace(/^'|'$/g, '')) : []
    }
    const loopStart = body.indexOf('LOOP', fe.index)
    const loopEnd = body.lastIndexOf('END LOOP')
    const loop = body.slice(loopStart + 4, loopEnd)
    let owners = {}
    const om = /owner_columns\s+jsonb\s*:=\s*'(\{[\s\S]*?\})'/i.exec(body)
    if (om) owners = JSON.parse(om[1])
    M.loops = M.loops ?? []
    M.loops.push({ file: CUR.file, line: lineOf(baseOffset + fe.index), tables: elems })
    const re = /EXECUTE\s+format\s*\(/gi
    let m
    const calls = []
    while ((m = re.exec(loop))) {
      const b = balanced(loop, m.index + m[0].length - 1)
      calls.push({ inner: b.inner, offset: baseOffset + loopStart + 4 + m.index })
    }
    for (const e of elems) {
      for (const c of calls) {
        CUR.line = lineOf(c.offset)
        const env = { [v]: e }
        if (owners[e]) env.owner_col = owners[e]
        let r = expandFormat(c.inner, env)
        if (r && !r.ok && /CREATE POLICY r_own/.test(r.sql)) {
          if (!owners[e]) continue
          const pred = `app_scope() NOT IN ('own','self','assigned') OR ${owners[e]} = app_user() OR created_by = app_user()`
          r = { sql: `CREATE POLICY r_own ON "${e}" AS RESTRICTIVE FOR ALL USING (${pred}) WITH CHECK (${pred})`, ok: true }
        }
        if (!r || !r.ok) unhandled.push(`${at()} dynamic SQL not expanded: ${norm(c.inner).slice(0, 100)}`)
        else {
          const before = at()
          handle(r.sql)
          markLoop(r.sql, before)
        }
      }
    }
    return
  }
  // plain DO block: inner statements
  for (const st of splitStatements(body, { dollarOpaque: true })) {
    CUR.line = lineOf(baseOffset + st.offset + (st.text.length - st.text.trimStart().length))
    if (/\bEXECUTE\s+(?!FUNCTION|PROCEDURE)/i.test(st.text) && !/CREATE\s+(CONSTRAINT\s+)?TRIGGER/i.test(st.text))
      unhandled.push(`${at()} dynamic EXECUTE in DO block: ${norm(st.text).slice(0, 120)}`)
    if (/\b(CREATE|ALTER|DROP|GRANT|REVOKE)\b/i.test(st.text)) handle(st.text)
  }
}
/** The 0078 / 0086 / 0107 pass: wrap every bare app_*() call of the five named
 *  helpers in a scalar subquery, leaving already wrapped calls alone. */
function wrapInit(e) {
  if (e == null) return e
  const marker = '\u0001'
  let q = e.replace(/(SELECT\s+)app_(org|branch|user|scope|customer)\(\)/gi, (_, a, b) => a + marker + b + '__')
  q = q.replace(/\b(app_(org|branch|user|scope|customer))\(\)/g, '(SELECT $1())')
  return q.replace(new RegExp(marker + '(org|branch|user|scope|customer)__', 'g'), 'app_$1()')
}
function initplanRewrite() {
  let n = 0
  for (const t of Object.values(M.tables))
    for (const p of Object.values(t.policies)) {
      const u = wrapInit(p.using)
      const c = wrapInit(p.check)
      if (u !== p.using || c !== p.check) {
        p.using = u
        p.check = c
        p.wrappedAt = CUR.file
        n++
      }
    }
  M.initplanPasses = [...(M.initplanPasses ?? []), { file: CUR.file, rewritten: n }]
}
function markLoop(sql, where) {
  const m = /(?:ON|TABLE)\s+"(\w+)"/.exec(sql)
  if (m && M.tables[m[1]]) M.tables[m[1]].viaLoop = [...new Set([...(M.tables[m[1]].viaLoop ?? []), where])]
}

function blanket(body, policy, scope, jsonName, baseOffset, lineOf) {
  const jm = new RegExp(`${jsonName}\\s+jsonb\\s*:=\\s*'(\\{[\\s\\S]*?\\})'::jsonb`, 'i').exec(body)
  const preds = JSON.parse(jm[1].replace(/''/g, "'"))
  const pl = /plumbing\s+text\[\]\s*:=\s*ARRAY\[([^\]]*)\]/i.exec(body)
  const plumbing = pl[1].split(',').map((x) => x.trim().replace(/'/g, ''))
  CUR.line = lineOf(baseOffset + body.indexOf('EXECUTE format'))
  const done = []
  for (const t of Object.values(M.tables).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!t.rls.enabled || plumbing.includes(t.name)) continue
    if (policy === 'r_external' && t.policies.r_external) continue
    const pred = `app_scope() <> '${scope}' OR (${preds[t.name] ?? 'false'})`
    if (t.policies[policy]) unhandled.push(`${at()} blanket ${policy} collides on ${t.name}`)
    t.policies[policy] = { kind: 'RESTRICTIVE', cmd: 'ALL', using: pred, check: pred, at: at(), blanket: true }
    done.push(t.name)
  }
  M.blankets = M.blankets ?? {}
  M.blankets[policy] = { at: at(), tables: done, named: Object.keys(preds), namedButAbsent: Object.keys(preds).filter((k) => !done.includes(k)) }
}

function retire0064(body, baseOffset, lineOf) {
  CUR.line = lineOf(baseOffset + body.indexOf('EXECUTE format'))
  const re = /ARRAY\['(\w+)',\s*'(\w*)'\]/g
  let m
  M.retired = []
  while ((m = re.exec(body))) {
    const [, tbl, marker] = m
    const t = M.tables[tbl]
    if (!t) {
      M.retired.push({ tbl, result: 'absent' })
      continue
    }
    if (marker && !t.columns[marker]) {
      M.retired.push({ tbl, result: 'marker-missing' })
      continue
    }
    const to = `${tbl}_ns_retired`
    renameTable(tbl, to)
    const nt = M.tables[to]
    const rc = {}
    for (const [k, v] of Object.entries(nt.constraints)) rc[`${k.slice(0, 48)}_ns_retired`] = v
    nt.constraints = rc
    for (const ix of Object.values(M.indexes).filter((i) => i.table === to && !i.name.endsWith('_ns_retired'))) {
      delete M.indexes[ix.name]
      ix.renamedFrom = ix.name
      ix.name = `${ix.name.slice(0, 48)}_ns_retired`
      M.indexes[ix.name] = ix
    }
    M.retired.push({ tbl, result: 'renamed' })
  }
}

/* ------------------------------------------------------------------- main */

const perFile = []
for (const e of journal) {
  const file = `${e.tag}.sql`
  const raw = fs.readFileSync(path.join(DRIZZLE, file), 'utf8')
  const src = stripComments(raw)
  const nl = []
  for (let i = 0; i < src.length; i++) if (src[i] === '\n') nl.push(i)
  const lineOf = (off) => {
    let lo = 0
    let hi = nl.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (nl[mid] < off) lo = mid + 1
      else hi = mid
    }
    return lo + 1
  }
  CUR = { file: e.tag, line: 1 }
  const before = { t: Object.keys(M.tables).length, i: Object.keys(M.indexes).length }
  for (const st of splitStatements(src)) {
    const lead = st.text.length - st.text.trimStart().length
    CUR.line = lineOf(st.offset + lead)
    const text = st.text.trim()
    if (!text) continue
    const dm = /^DO\s+(\$[A-Za-z_]*\$)/i.exec(text)
    if (dm) {
      const open = text.indexOf(dm[1])
      const close = text.lastIndexOf(dm[1])
      doBlock(text.slice(open + dm[1].length, close), st.offset + lead + open + dm[1].length, lineOf)
    } else handle(text)
  }
  perFile.push({ tag: e.tag, lines: raw.split('\n').length, tablesAfter: Object.keys(M.tables).length, newTables: Object.keys(M.tables).length - before.t, newIndexes: Object.keys(M.indexes).length - before.i })
}
M.perFile = perFile

fs.writeFileSync(path.join(HERE, 'sql-model.json'), JSON.stringify(M, null, 1))
fs.writeFileSync(path.join(HERE, 'unhandled.txt'), unhandled.join('\n') + '\n')
const T = Object.values(M.tables)
const cnt = (f) => T.reduce((n, t) => n + f(t), 0)
console.log(JSON.stringify({
  migrations: journal.length,
  tables: T.length,
  createTableStmts: M.stats.createTableStmts,
  columns: cnt((t) => Object.keys(t.columns).length),
  indexes: Object.keys(M.indexes).length,
  uniqueIndexes: Object.values(M.indexes).filter((i) => i.unique).length,
  partialIndexes: Object.values(M.indexes).filter((i) => i.where).length,
  fks: cnt((t) => Object.values(t.constraints).filter((c) => c.type === 'f').length),
  checks: cnt((t) => Object.values(t.constraints).filter((c) => c.type === 'c').length),
  uniques: cnt((t) => Object.values(t.constraints).filter((c) => c.type === 'u').length),
  pks: cnt((t) => Object.values(t.constraints).filter((c) => c.type === 'p').length),
  triggers: cnt((t) => Object.keys(t.triggers).length),
  policies: cnt((t) => Object.keys(t.policies).length),
  functions: Object.keys(M.functions).length,
  enums: Object.keys(M.enums).length,
  stats: M.stats,
  unhandled: unhandled.length,
}, null, 1))
