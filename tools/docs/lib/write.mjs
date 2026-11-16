/** Writing helpers shared by every generator.
 *
 *  Two things matter here. First, every generated file carries a banner naming
 *  the generator and the sources it was derived from, so a reader who finds a
 *  surprising number knows exactly where to check it and an editor who is
 *  about to hand-edit the file is told not to. Second, writes are idempotent:
 *  a file whose content has not changed is not rewritten, so `git status`
 *  after `docs:generate` shows real drift rather than a timestamp churn on
 *  every file in the tree.
 *
 *  That second property used to hold only within a single day. See
 *  `withoutStamp` below.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative } from 'node:path'
import { P } from './paths.mjs'

export const written = []

export function banner(generator, sources, extra = '') {
  return [
    '<!-- GENERATED FILE — DO NOT EDIT BY HAND.',
    `     Generator: tools/docs/generators/${generator}`,
    '     Regenerate: node tools/docs/generate.mjs',
    '     Derived from:',
    ...sources.map((s) => `       - ${s}`),
    extra ? `     ${extra}` : null,
    '-->',
    '',
  ]
    .filter((l) => l !== null)
    .join('\n')
}

/** Two generators writing the same path overwrite each other on every pass and
 *  the run never settles — a failure that presents as "generation did not
 *  stabilise" and gives no hint which file is at fault. Catching the collision
 *  where it happens names the file immediately. */
function assertSingleOwner(rel) {
  if (written.some((w) => w.path === rel)) {
    throw new Error(
      `Two generators wrote ${rel} in the same pass. Exactly one generator may own a path; ` +
        'rename one of them.',
    )
  }
}

/** The generation stamp, blanked so two generations can be compared on content.
 *
 *  `stamp.mjs` derives the stamp from the newest commit touching a source path,
 *  which is deliberate and clock-independent. It still moves on its own, for a
 *  reason that has nothing to do with the documentation: the commit that merges
 *  a branch *is* a commit touching a source path, so it becomes the newest one
 *  and stamps its own date — a date the documentation inside it was generated
 *  before. Any branch generated on one day and merged on another lands with
 *  every generated file one date behind, and `docs:check` then reports the whole
 *  tree stale with nothing whatsoever changed. That happened four times in three
 *  days; each time the difference was 135 or 136 files of exactly one line, and
 *  every one of those lines was the date.
 *
 *  So the comparison ignores the stamp and nothing else. Two forms carry it, and
 *  both are `model.generatedAt` at every call site — 38 markdown banners and the
 *  two `generatedAt` keys. Bare dates are deliberately left alone. That matters
 *  twice over. DOCUMENTATION_GAP_REPORT.md says "The newest is `STATUS.json` at
 *  <date>", a fact about a register that is often the stamp's date by
 *  coincidence. And `generatedAt` in the registers this toolchain *reads*
 *  (STATUS.json, BLOCKERS.json, DEPENDENCIES.json and the rest) is input data
 *  the staleness table is computed from — blanking those would stop checking it.
 *  Only the eleven JSON files this toolchain writes carry `generatedAt` as their
 *  own stamp, and `write` is reached for those alone.
 *
 *  What this gives up is narrow and worth naming: a file whose content is
 *  unchanged keeps the stamp it was written with, so "Sources as of" answers
 *  "when was this content last derived" rather than "when did someone last run
 *  the generator". That is the more useful of the two answers, and it is the
 *  same principle the idempotent write already applies to content. */
function withoutStamp(text) {
  return text
    .replace(/(\*\*Sources as of:\*\* )\d{4}-\d{2}-\d{2}/g, '$1<stamp>')
    .replace(/("generatedAt": ")\d{4}-\d{2}-\d{2}(")/g, '$1<stamp>$2')
}

/** CRLF and LF, spelled without escape sequences so no editor or patch tool
 *  can turn them into literal control characters. */
const CRLF = String.fromCharCode(13, 10)
const LF = String.fromCharCode(10)

/** Line endings belong to the checkout, not to the document.
 *
 *  The generator writes LF. A file committed from a Windows checkout holds
 *  CRLF, and the CI checkout hands the generator that CRLF file: the two are
 *  the same document with different bytes. Comparing them byte for byte made
 *  every generated file look changed on a CI run — 148 files of pure CRLF,
 *  reported as drift, on a tree that `git diff` calls clean.
 *
 *  So the comparison is on the text with the endings normalised, and a file
 *  whose content has not changed keeps the endings it already had instead of
 *  being rewritten for the sake of them. */
function sameText(a, b) {
  if (a === b) return true
  const norm = (s) => s.split(CRLF).join(LF)
  return norm(a) === norm(b)
}

export function write(absPath, content) {
  mkdirSync(dirname(absPath), { recursive: true })
  const normalised = content.endsWith('\n') ? content : `${content}\n`
  let previous = null
  try {
    previous = readFileSync(absPath, 'utf8')
  } catch {
    /* new file */
  }
  const rel = relative(P.root, absPath).replace(/\\/g, '/')
  assertSingleOwner(rel)
  if (previous !== null && sameText(previous, normalised)) {
    written.push({ path: rel, changed: false })
    return false
  }
  if (previous !== null && sameText(withoutStamp(previous), withoutStamp(normalised))) {
    written.push({ path: rel, changed: false })
    return false
  }
  writeFileSync(absPath, normalised)
  written.push({ path: rel, changed: true })
  return true
}

export function writeJson(absPath, value) {
  return write(absPath, JSON.stringify(value, null, 2))
}

/** A Markdown table from rows of plain values. Pipes inside a cell are
 *  escaped; an empty table renders an explicit "none" line rather than a
 *  headerless skeleton that reads as an oversight. */
export function table(headers, rows, emptyNote = '_None._') {
  if (!rows.length) return emptyNote
  const cell = (v) =>
    v === null || v === undefined || v === ''
      ? '—'
      : String(Array.isArray(v) ? v.join(', ') : v).replace(/\|/g, '\\|').replace(/\n/g, ' ')
  return [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
  ].join('\n')
}

export function mermaid(body) {
  return ['```mermaid', body.trim(), '```'].join('\n')
}

/** A Mermaid-safe identifier. Node ids cannot contain punctuation Mermaid
 *  reads as syntax, and a label containing a quote breaks the diagram
 *  silently — it renders as an error box rather than failing the build. */
export function mid(value) {
  return String(value).replace(/[^A-Za-z0-9_]/g, '_')
}

export function mlabel(value) {
  return String(value).replace(/["\[\]{}()|]/g, ' ').replace(/\s+/g, ' ').trim()
}
