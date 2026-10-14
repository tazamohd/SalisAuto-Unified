#!/usr/bin/env node
/** UAT feedback → project-control/DEFECTS.json (Batch 12 pack RC2, S14-T3).
 *
 *  The pilot workshop reports what it finds through the `uat-feedback` GitHub
 *  issue form (.github/ISSUE_TEMPLATE/uat-feedback.yml), or on the same
 *  columns in a spreadsheet exported as CSV. The UAT coordinator triages those
 *  findings (docs/27_TESTING_VALIDATION/UAT/FEEDBACK_TRIAGE.md) and runs this
 *  script to turn the accepted ones into defect-ledger entries — the ledger
 *  release gates RB-01 and RB-02 read.
 *
 *  WHAT IT WRITES
 *
 *  Entries in the ledger's own schema — `id`, `severity`, `status`, `opened`,
 *  `title`, `evidence`, `closeWhen` (DEFECTS.json `policy.howToRecord`) — plus
 *  two additive keys that say where the entry came from: `source: "UAT"` and a
 *  `uat` object carrying the script id, step, role, language, device and the
 *  report's reference. The gates read only id/severity/status/title, so the
 *  extra keys change nothing they decide.
 *
 *    - status is `open`: the ledger has exactly two states, open and closed,
 *      and a finding nobody has fixed is open. Triage happens BEFORE import,
 *      not by parking entries in a third state the gates would not understand.
 *    - severity is the coordinator's `triageSeverity` when given, otherwise the
 *      tester's guess. An imported P0 or P1 fails RB-01/RB-02 immediately —
 *      which is the point — so the triage document asks the coordinator to
 *      confirm the grade before running with --write.
 *    - ids are the next free DEF-NNN numbers above the highest existing one,
 *      never in DEF-090..DEF-099: that block is reserved for the integrator.
 *
 *  WHAT IT REFUSES
 *
 *  A row missing a required field, carrying an unknown script id / role /
 *  language / severity, or containing something shaped like real personal
 *  data (a Saudi mobile number outside the synthetic +966 50 000 0xxx range, an
 *  email address outside the synthetic domains, a 10-digit national/iqama id)
 *  is rejected and reported; it is never written. A report whose reference is
 *  already in the ledger is skipped as a duplicate, so re-running an import is
 *  safe.
 *
 *  DRY RUN BY DEFAULT
 *
 *  Without --write it prints what it would add and writes nothing. With
 *  --write it rewrites the ledger as `JSON.stringify(ledger, null, 2) + "\n"`,
 *  the file's existing formatting, byte for byte (checked: a parse/stringify
 *  round trip of the current file is identical), and sets `updatedAt`.
 *
 *  INPUT
 *
 *    - CSV with a header row, columns named like the issue form's field ids:
 *      title, script, step, expected, actual, severity, role, device,
 *      language, screenshots, reference, triageSeverity (the last three
 *      optional). RFC 4180 quoting: commas, quotes ("") and line breaks inside
 *      quoted fields are fine.
 *    - JSON: an array of objects with those keys, OR the array GitHub returns
 *      for `gh api "repos/<owner>/<repo>/issues?labels=uat&state=open"` — an
 *      issue object's form answers are read from its body's `### <label>`
 *      sections, and its html_url becomes the reference.
 *
 *  No dependencies beyond Node's standard library.
 *
 *      node tools/uat/feedback-to-defects.mjs findings.csv                 # dry run
 *      node tools/uat/feedback-to-defects.mjs findings.csv --write
 *      node tools/uat/feedback-to-defects.mjs issues.json --ledger /tmp/DEFECTS.json --write
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const DEFAULT_LEDGER = resolve(HERE, '../../project-control/DEFECTS.json')

/** DEF-090..DEF-099 belong to the integrator; this script never allocates there. */
export const RESERVED_RANGE = Object.freeze({ from: 90, to: 99 })

export const SCRIPT_IDS = Object.freeze([
  ...Array.from({ length: 23 }, (_, i) => `UAT-${String(i + 1).padStart(2, '0')}`),
  'other',
])

/** The roles the UAT tenant generator creates (server/scripts/uat-tenant.ts),
 *  plus the platform admin the coordinator holds for UAT-15's first step. */
export const ROLES = Object.freeze([
  'owner',
  'manager',
  'advisor',
  'technician',
  'qc',
  'parts',
  'accountant',
  'hr',
  'frontdesk',
  'callcenter',
  'procurement',
  'supplier',
  'customer',
  'superadmin',
  'public (not signed in)',
])

export const LANGUAGES = Object.freeze(['AR', 'EN', 'Both'])
export const SEVERITIES = Object.freeze(['P0', 'P1', 'P2', 'P3'])

const REQUIRED = Object.freeze(['title', 'script', 'step', 'expected', 'actual', 'severity', 'role', 'language'])

/** Issue-form labels → field ids. The labels are the English half of each
 *  bilingual label in uat-feedback.yml; GitHub renders a form answer as
 *  `### <label>` followed by the value. */
const ISSUE_LABELS = Object.freeze({
  'uat script': 'script',
  'step number': 'step',
  'expected result': 'expected',
  'actual result': 'actual',
  'severity (your best guess)': 'severity',
  'role used': 'role',
  'device and browser': 'device',
  language: 'language',
  screenshots: 'screenshots',
})

/* ------------------------------------------------------------------ parsing */

/** RFC 4180 CSV → array of string arrays. Handles quoted commas, doubled
 *  quotes, CR/LF line breaks inside quotes and a leading UTF-8 BOM. */
export function parseCsvRows(text) {
  const src = text.replace(/^﻿/, '')
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += ch
      continue
    }
    if (ch === '"' && field === '') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\r') {
      /* CRLF or a bare CR both end the record. */
      if (src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (quoted) throw new Error('CSV ends inside a quoted field — an opening quote is never closed.')
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''))
}

/** CSV with a header row → array of objects keyed by the header names. */
export function parseCsv(text) {
  const rows = parseCsvRows(text)
  if (rows.length === 0) return []
  const header = rows[0].map((h) => h.trim())
  return rows.slice(1).map((cells) => Object.fromEntries(header.map((h, i) => [h, (cells[i] ?? '').trim()])))
}

/** A GitHub issue-form body → field map. `_No response_` is GitHub's
 *  rendering of an empty optional field. */
export function parseIssueBody(body) {
  const out = {}
  const sections = String(body ?? '').split(/^###\s+/m).slice(1)
  for (const section of sections) {
    const newline = section.indexOf('\n')
    const rawLabel = (newline === -1 ? section : section.slice(0, newline)).trim()
    /* Labels are bilingual ("UAT script / سيناريو الاختبار"): the English half
     * before the slash is the key. */
    const label = rawLabel.split(' / ')[0].trim().toLowerCase()
    const key = ISSUE_LABELS[label]
    if (!key) continue
    const value = (newline === -1 ? '' : section.slice(newline + 1)).trim()
    out[key] = value === '_No response_' ? '' : value
  }
  return out
}

/** Any accepted input shape → plain finding objects. */
export function readFindings(text, filename = '') {
  const trimmed = text.replace(/^﻿/, '').trimStart()
  if (filename.toLowerCase().endsWith('.json') || trimmed.startsWith('[')) {
    const data = JSON.parse(trimmed)
    if (!Array.isArray(data)) throw new Error('JSON input must be an array of findings (or of GitHub issues).')
    return data.map((item) => {
      if (item && typeof item === 'object' && typeof item.body === 'string' && item.script === undefined) {
        return { title: String(item.title ?? '').replace(/^\[UAT\]\s*/i, ''), reference: item.html_url ?? '', ...parseIssueBody(item.body) }
      }
      return item
    })
  }
  return parseCsv(text)
}

/* --------------------------------------------------------------- validation */

const PHONE_SHAPE = /(?:\+|00)?966[\s-]?5\d(?:[\s-]?\d){7}|\b05\d(?:[\s-]?\d){7}\b/g
const EMAIL_SHAPE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
const SYNTHETIC_EMAIL = /@(?:[a-z0-9-]+\.)*(?:example\.test|uat\.salisauto\.test|example\.com|example\.sa)$/i
const NATIONAL_ID = /\b[12]\d{9}\b/

/** Something in `text` that looks like a real person's data, or null. */
export function personalDataIn(text) {
  const value = String(text ?? '')
  for (const match of value.match(PHONE_SHAPE) ?? []) {
    /* +966 50 000 0123, 00966500000123 and 0500000123 are the same synthetic
     * number; anything else shaped like a Saudi mobile is treated as real. */
    const local = match.replace(/\D/g, '').replace(/^00/, '').replace(/^966/, '0')
    if (!/^0500000\d{3}$/.test(local)) return 'a mobile number outside the synthetic +966 50 000 0xxx range'
  }
  for (const match of value.match(EMAIL_SHAPE) ?? []) {
    if (!SYNTHETIC_EMAIL.test(match)) return 'an email address outside the synthetic UAT domains'
  }
  if (NATIONAL_ID.test(value)) return 'a 10-digit number shaped like a national id or iqama'
  return null
}

function severityOf(value) {
  const match = /^\s*(P[0-3])\b/i.exec(String(value ?? ''))
  return match ? match[1].toUpperCase() : null
}

function scriptOf(value) {
  const raw = String(value ?? '').trim()
  const match = /^(UAT-\d{2})\b/i.exec(raw)
  if (match) return match[1].toUpperCase()
  return raw.toLowerCase().startsWith('other') ? 'other' : raw
}

function languageOf(value) {
  const raw = String(value ?? '').trim().toLowerCase()
  if (raw.startsWith('both') || raw.includes('كلت')) return 'Both'
  if (raw.startsWith('ar') || raw.includes('عرب')) return 'AR'
  if (raw.startsWith('en') || raw.includes('إنجل') || raw.includes('انجل')) return 'EN'
  return String(value ?? '').trim()
}

/** "advisor / مستشار الخدمة" → "advisor"; the dropdown carries both halves. */
function roleOf(value) {
  const raw = String(value ?? '').trim().toLowerCase()
  if (raw.startsWith('public')) return 'public (not signed in)'
  return raw.split(' / ')[0].trim()
}

/** One raw finding → `{ finding }` normalised, or `{ errors }`. */
export function validateFinding(raw) {
  const errors = []
  const get = (key) => String(raw?.[key] ?? '').trim()
  for (const key of REQUIRED) if (!get(key)) errors.push(`missing required field "${key}"`)

  const script = scriptOf(get('script'))
  if (get('script') && !SCRIPT_IDS.includes(script)) errors.push(`unknown script "${get('script')}" (UAT-01..UAT-23 or other)`)
  const step = get('step')
  if (step && script !== 'other' && !/^\d{1,3}$/.test(step)) errors.push(`step must be a step number from the script, got "${step}"`)
  const severity = severityOf(get('severity'))
  if (get('severity') && !severity) errors.push(`severity must be one of ${SEVERITIES.join(', ')}, got "${get('severity')}"`)
  const triage = get('triageSeverity')
  const triageSeverity = triage ? severityOf(triage) : null
  if (triage && !triageSeverity) errors.push(`triageSeverity must be one of ${SEVERITIES.join(', ')}, got "${triage}"`)
  const role = roleOf(get('role'))
  if (get('role') && !ROLES.includes(role)) errors.push(`unknown role "${get('role')}"`)
  const language = languageOf(get('language'))
  if (get('language') && !LANGUAGES.includes(language)) errors.push(`language must be AR, EN or Both, got "${get('language')}"`)

  for (const key of ['title', 'expected', 'actual', 'device', 'screenshots', 'step']) {
    const hit = personalDataIn(get(key))
    if (hit) errors.push(`"${key}" contains ${hit} — redact it (UAT runs on synthetic data only) and re-submit`)
  }
  if (errors.length) return { errors }
  return {
    finding: {
      title: get('title'),
      script,
      step,
      expected: get('expected'),
      actual: get('actual'),
      severityGuess: severity,
      severity: triageSeverity ?? severity,
      role,
      device: get('device'),
      language,
      screenshots: get('screenshots'),
      reference: get('reference'),
    },
  }
}

/* ------------------------------------------------------------------- ledger */

/** The next `count` free DEF ids above the ledger's highest, skipping 090–099. */
export function nextDefectIds(defects, count) {
  const used = new Set()
  let highest = 0
  for (const d of defects ?? []) {
    const match = /^DEF-(\d+)$/.exec(String(d.id))
    if (!match) continue
    const n = Number(match[1])
    used.add(n)
    if (n < RESERVED_RANGE.from || n > RESERVED_RANGE.to) highest = Math.max(highest, n)
  }
  const ids = []
  let n = highest
  while (ids.length < count) {
    n += 1
    if (n >= RESERVED_RANGE.from && n <= RESERVED_RANGE.to) n = RESERVED_RANGE.to + 1
    if (used.has(n)) continue
    ids.push(`DEF-${String(n).padStart(3, '0')}`)
  }
  return ids
}

/** A validated finding → a ledger entry in the ledger's own schema. */
export function toDefect(finding, id, opened) {
  const where = finding.script === 'other' ? 'outside the scripted steps' : `${finding.script} step ${finding.step}`
  const evidence = [
    `UAT feedback (${where}), role ${finding.role}, language ${finding.language}` +
      (finding.device ? `, device ${finding.device}` : '') +
      '.',
    `Expected: ${finding.expected}`,
    `Actual: ${finding.actual}`,
    finding.severity !== finding.severityGuess ? `Tester's severity guess ${finding.severityGuess}; triaged to ${finding.severity}.` : '',
    finding.reference ? `Report: ${finding.reference}` : '',
    finding.screenshots ? `Screenshots: ${finding.screenshots}` : '',
  ]
    .filter(Boolean)
    .join(' ')
  const closeWhen =
    finding.script === 'other'
      ? `The behaviour reported is corrected on a build containing the fix and the UAT coordinator re-checks it in the ${finding.language === 'Both' ? 'AR and EN' : finding.language} interface as role ${finding.role}, with the expected result: ${finding.expected}`
      : `${finding.script} step ${finding.step} passes when the UAT coordinator re-executes it as role ${finding.role} in the ${finding.language === 'Both' ? 'AR and EN' : finding.language} interface on a build containing the fix, with the expected result: ${finding.expected}`
  return {
    id,
    severity: finding.severity,
    status: 'open',
    opened,
    title: `[UAT] ${finding.title}`,
    evidence,
    closeWhen,
    source: 'UAT',
    uat: {
      script: finding.script,
      step: finding.step,
      role: finding.role,
      language: finding.language,
      device: finding.device || null,
      reference: finding.reference || null,
      severityGuess: finding.severityGuess,
    },
  }
}

/** The whole import, as data: what would be added, rejected and skipped. */
export function planImport(ledger, rawFindings, opened) {
  if (!ledger || !Array.isArray(ledger.defects)) throw new Error('The ledger has no `defects` array — is this DEFECTS.json?')
  const knownReferences = new Set(
    ledger.defects.map((d) => d?.uat?.reference).filter((r) => typeof r === 'string' && r.length > 0),
  )
  const accepted = []
  const rejected = []
  const duplicates = []
  rawFindings.forEach((raw, index) => {
    const row = index + 1
    const result = validateFinding(raw)
    if (result.errors) {
      rejected.push({ row, errors: result.errors })
      return
    }
    const ref = result.finding.reference
    if (ref && (knownReferences.has(ref) || accepted.some((a) => a.finding.reference === ref))) {
      duplicates.push({ row, reference: ref })
      return
    }
    accepted.push({ row, finding: result.finding })
  })
  const ids = nextDefectIds(ledger.defects, accepted.length)
  const entries = accepted.map((a, i) => toDefect(a.finding, ids[i], opened))
  return { entries, rejected, duplicates }
}

/* ---------------------------------------------------------------------- cli */

function parseArgs(argv) {
  const args = { input: null, ledger: DEFAULT_LEDGER, write: false, opened: new Date().toISOString().slice(0, 10) }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--write') args.write = true
    else if (a === '--dry-run') args.write = false
    else if (a === '--ledger') args.ledger = resolve(argv[++i] ?? '')
    else if (a.startsWith('--ledger=')) args.ledger = resolve(a.slice('--ledger='.length))
    else if (a === '--opened') args.opened = argv[++i] ?? ''
    else if (a.startsWith('--opened=')) args.opened = a.slice('--opened='.length)
    else if (a === '--help' || a === '-h') args.help = true
    else if (a.startsWith('--')) throw new Error(`Unknown option ${a}`)
    else if (!args.input) args.input = resolve(a)
    else throw new Error(`Unexpected argument ${a}`)
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(args.opened)) throw new Error(`--opened must be YYYY-MM-DD, got "${args.opened}"`)
  return args
}

const USAGE =
  'Usage: node tools/uat/feedback-to-defects.mjs <findings.csv|findings.json> [--ledger <path>] [--write] [--opened YYYY-MM-DD]\n' +
  'Dry run unless --write is given.\n'

/** Runs the import. Returns an exit code; never calls process.exit, so the
 *  tests can drive it. */
export function main(argv, out = process.stdout, err = process.stderr) {
  let args
  try {
    args = parseArgs(argv)
  } catch (e) {
    err.write(`${e.message}\n${USAGE}`)
    return 2
  }
  if (args.help || !args.input) {
    ;(args.help ? out : err).write(USAGE)
    return args.help ? 0 : 2
  }
  const ledgerText = readFileSync(args.ledger, 'utf8')
  const ledger = JSON.parse(ledgerText)
  const findings = readFindings(readFileSync(args.input, 'utf8'), args.input)
  const { entries, rejected, duplicates } = planImport(ledger, findings, args.opened)

  out.write(`${args.write ? 'IMPORT' : 'DRY RUN'}: ${findings.length} finding(s) read from ${args.input}\n`)
  out.write(`  ledger: ${args.ledger}\n`)
  for (const entry of entries) {
    out.write(`  + ${entry.id} ${entry.severity} ${entry.uat.script}${entry.uat.script === 'other' ? '' : ` #${entry.uat.step}`} ${entry.title}\n`)
  }
  for (const d of duplicates) out.write(`  = row ${d.row} skipped, already in the ledger: ${d.reference}\n`)
  for (const r of rejected) out.write(`  ! row ${r.row} rejected: ${r.errors.join('; ')}\n`)
  out.write(`  ${entries.length} to add, ${duplicates.length} duplicate(s), ${rejected.length} rejected\n`)

  if (!args.write) {
    if (entries.length) out.write(`\n${JSON.stringify(entries, null, 2)}\n\nNothing written. Re-run with --write to append these entries.\n`)
    return rejected.length ? 1 : 0
  }
  if (entries.length === 0) {
    out.write('Nothing to write.\n')
    return rejected.length ? 1 : 0
  }
  ledger.defects.push(...entries)
  ledger.updatedAt = args.opened
  writeFileSync(args.ledger, `${JSON.stringify(ledger, null, 2)}\n`)
  out.write(`Wrote ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'} to ${args.ledger}.\n`)
  return rejected.length ? 1 : 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (e) {
    process.stderr.write(`feedback-to-defects: ${e.message}\n`)
    process.exitCode = 2
  }
}
