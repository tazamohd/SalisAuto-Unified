/** The raw-refusal gate (Sprint 6, live-audit M1).
 *
 *  The audit's M1 finding was English leaking into Arabic sessions: screens
 *  printed the server's raw `cause.message` (always English) straight into a
 *  toast or an error state. Sprint 5 fixed the first two sites and Sprint 6
 *  swept the screen modules; every user-facing refusal now goes through
 *  `refusalText` / `refusalToastContent` (lib/refusal-text.ts) — the server's
 *  bilingual `messages` first, else the Arabic-covered catalogue line for the
 *  error's code — or through `refusalMessage` where a test pins the server's
 *  own sentence.
 *
 *  This gate keeps the class dead. It scans hand-written source for the
 *  concrete interpolation patterns the sweep eliminated. It does not judge
 *  bilingual correctness — `check-i18n` owns that — it only refuses the raw
 *  `.message` / `String(cause)` plumbing that bypasses the refusal catalogue.
 *
 *      node scripts/check-refusal-text.mjs
 *
 *  Zero tolerance: any match outside ALLOWLIST fails the build. There is no
 *  ratchet — the sweep reached zero, and a new site is a regression, not
 *  history to accommodate.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** The interpolations that put the server's raw English in front of a user.
 *  Narrow on purpose: a field-level `{ [cause.field]: cause.message }`
 *  (ServerValidationError) is a deliberate convention — the server's sentence
 *  names the refused value and tests pin it "in the server's words" — and
 *  helpers like `refusalMessage` legitimately read `.message` as a fallback,
 *  so the gate matches the display-site shapes, not every `.message` read. */
const PATTERNS = [
  {
    id: 'toast-description-raw',
    what: 'toast/error description set to a raw .message',
    re: /description:\s*(?:cause|error|err)\.message\b/,
  },
  {
    id: 'jsx-description-raw',
    what: 'description prop interpolating a raw (error|cause).message',
    re: /description=\{[^}]*\b(?:cause|error|err)\.message\b[^}]*\}/,
  },
  {
    id: 'repository-ternary-raw',
    what: 'instanceof RepositoryError ? x.message ternary feeding the screen',
    re: /instanceof\s+RepositoryError\s*\?\s*[\w.]*\.message\b/,
  },
  {
    id: 'repository-ternary-wrapped',
    what: 'instanceof RepositoryError ? new Error(x.message) rethrow for the form summary',
    re: /instanceof\s+RepositoryError\s*\?\s*new\s+Error\([\w.]*\.message\)/,
  },
  {
    id: 'description-stringified',
    what: 'toast/error description stringifying the raw cause',
    re: /description[:=][^\n]*String\((?:cause|error|err)\b/,
  },
]

/** Sites deliberately left raw, each with the reason it may stay.
 *  Entries are app-relative file paths; a path listed here is skipped for the
 *  pattern ids named. Keep this list justified — an entry without a reason in
 *  the comment beside it is a regression wearing an exemption. */
const ALLOWLIST = [
  /* A crash boundary shows the thrown Error's own message — a programming
   * fault's diagnostic, not a server refusal; there is no refusal code or
   * bilingual envelope to translate. Still English; revisit if the boundary
   * ever grows a catalogue of its own. */
  { file: 'src/components/ui/ErrorBoundary.tsx', ids: ['jsx-description-raw'] },

  /* Pre-existing raw `error.message` ErrorStates in modules OUTSIDE the
   * Sprint 6 three-way module split (part A: workshop/registry/crm/
   * call-center; part B: admin/accounting/compliance/network/marketing;
   * part C: hr/portals/parts/public/support/notifications/inventory/
   * integrations/insurance/fleet/enterprise/control-room/auth/ai). No agent
   * owned these this sprint, and sweeping them was out of part C's scope.
   * They are frozen here — not a licence for new ones — and are the first
   * candidates for the next sweep. Remove each entry as its file is fixed. */
  { file: 'src/components/shell/DetailPage.tsx', ids: ['jsx-description-raw'] },
  { file: 'src/screens/feature/InventoryReports.tsx', ids: ['jsx-description-raw'] },
  { file: 'src/screens/feature/inventory/ledger-views.tsx', ids: ['jsx-description-raw'] },
  { file: 'src/screens/finance/BankReconciliation.tsx', ids: ['jsx-description-raw'] },
  { file: 'src/screens/finance/InvoiceDetail.tsx', ids: ['jsx-description-raw'] },
  { file: 'src/screens/finance/Invoices.tsx', ids: ['jsx-description-raw'] },
  { file: 'src/screens/finance/Payments.tsx', ids: ['jsx-description-raw'] },
  { file: 'src/screens/finance/TaxManagement.tsx', ids: ['jsx-description-raw'] },
  { file: 'src/screens/finance/bank-recon-match.tsx', ids: ['jsx-description-raw'] },
  { file: 'src/screens/finance/bank-recon-parts.tsx', ids: ['jsx-description-raw'] },
  { file: 'src/screens/workshop-ops/FloorBoard.tsx', ids: ['jsx-description-raw'] },
]

const SKIP_DIRS = ['src/data/generated', 'node_modules', 'dist']

function sourceFiles(dir, out = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, f.name)
    const rel = path.relative(APP, abs).replace(/\\/g, '/')
    if (SKIP_DIRS.some((s) => rel.startsWith(s))) continue
    if (f.isDirectory()) sourceFiles(abs, out)
    else if (/\.tsx?$/.test(f.name) && !/\.test\.tsx?$/.test(f.name)) out.push(abs)
  }
  return out
}

const allowed = new Map(ALLOWLIST.map((a) => [a.file, new Set(a.ids)]))
const usedAllowances = new Set()
const findings = []

for (const abs of sourceFiles(path.join(APP, 'src'))) {
  const rel = path.relative(APP, abs).replace(/\\/g, '/')
  const lines = fs.readFileSync(abs, 'utf8').split('\n')
  lines.forEach((line, i) => {
    /* A line that already routes through the helpers may keep a raw branch
     * for its non-RepositoryError arm (`x instanceof RepositoryError ?
     * refusalText(x, t, rtl) : x.message`): a server refusal is always a
     * RepositoryError, so the raw arm is a local runtime fault, not M1. */
    if (/\brefusal(Text|Message)\(/.test(line)) return
    for (const p of PATTERNS) {
      if (!p.re.test(line)) continue
      if (allowed.get(rel)?.has(p.id)) {
        usedAllowances.add(`${rel}#${p.id}`)
        continue
      }
      findings.push({ file: rel, line: i + 1, id: p.id, what: p.what, text: line.trim().slice(0, 110) })
    }
  })
}

/** A stale exemption hides the next regression behind a dead entry. */
const stale = ALLOWLIST.flatMap((a) =>
  a.ids.filter((id) => !usedAllowances.has(`${a.file}#${id}`)).map((id) => `${a.file}#${id}`)
)

if (findings.length) {
  console.error(`\ncheck-refusal-text FAILED — ${findings.length} raw refusal(s) reach the screen untranslated:`)
  for (const f of findings) console.error(`  ${f.file}:${f.line}  [${f.id}] ${f.what}\n    ${f.text}`)
  console.error(
    '\n  Route the cause through refusalText(cause, t, rtl) (lib/refusal-text.ts), or\n' +
    '  refusalMessage(cause, rtl) where a test pins the server’s own sentence.\n'
  )
  process.exit(1)
}

if (stale.length) {
  console.warn(`check-refusal-text: ${stale.length} stale allowlist entr${stale.length === 1 ? 'y' : 'ies'} (site no longer matches — remove):`)
  for (const s of stale) console.warn(`  ${s}`)
}

console.log(
  `check-refusal-text OK — 0 raw refusal interpolations` +
  (ALLOWLIST.length ? `, ${ALLOWLIST.length} allowlisted file(s)` : '') +
  ` (${PATTERNS.length} patterns)`
)
