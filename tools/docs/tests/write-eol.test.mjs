/** The generator's write must not report a checkout's line endings as drift.
 *
 *  The generator writes LF. A document committed from a Windows checkout holds
 *  CRLF, and the CI checkout hands the generator that CRLF file. The two are
 *  the same document, so the write must treat them as equal: before this
 *  existed, the comparison was byte for byte and every generated file looked
 *  changed on a CI run — 148 files of pure CRLF, reported as
 *  `generated-docs-stale`, on a tree that `git diff` calls clean.
 *
 *  These are the two halves of that claim:
 *
 *  1. A file whose content differs only in line endings is not rewritten and
 *     is not counted as changed — and the file on disk keeps the endings it
 *     had, so a regeneration does not churn the tree.
 *  2. A file whose content really changed is rewritten and counted, because
 *     an EOL-tolerant comparison must not become a comparison that tolerates
 *     everything.
 *
 *  Run: `node --test tools/docs/tests/write-eol.test.mjs`.
 *
 *  Nothing here writes inside the repository: every file lives in the OS temp
 *  directory and is removed afterwards.
 */
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { write, written } from '../lib/write.mjs'

const CRLF = String.fromCharCode(13, 10)
const LF = String.fromCharCode(10)

const DOC = ['# Title', '', 'A paragraph.', 'A second paragraph.', ''].join(LF)

function scratch(name) {
  const dir = join(tmpdir(), `salis-write-eol-${process.pid}-${name}`)
  mkdirSync(dir, { recursive: true })
  return { dir, path: join(dir, 'doc.md') }
}

function lastEntry(path) {
  return written.filter((w) => w.path.endsWith(path.replace(/\\/g, '/').split('/').pop())).at(-1)
}

test('a CRLF file and its LF equivalent are the same document', () => {
  const { dir, path } = scratch('crlf-to-lf')
  try {
    writeFileSync(path, DOC.split(LF).join(CRLF), 'utf8')
    const before = readFileSync(path, 'utf8')

    const changed = write(path, DOC)

    assert.equal(changed, false, 'a CRLF file was rewritten for its line endings alone')
    assert.equal(readFileSync(path, 'utf8'), before, 'the file on disk was churned')
    assert.equal(lastEntry(path)?.changed, false, 'the write was counted as a change')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('an LF file and its CRLF equivalent are the same document', () => {
  const { dir, path } = scratch('lf-to-crlf')
  try {
    writeFileSync(path, DOC, 'utf8')
    const before = readFileSync(path, 'utf8')

    const changed = write(path, DOC.split(LF).join(CRLF))

    assert.equal(changed, false, 'an LF file was rewritten for its line endings alone')
    assert.equal(readFileSync(path, 'utf8'), before, 'the file on disk was churned')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a real content change is still written and counted', () => {
  const { dir, path } = scratch('real-change')
  try {
    writeFileSync(path, DOC, 'utf8')

    const changed = write(path, `${DOC}A new line.`)

    assert.equal(changed, true, 'a content change was not written')
    assert.match(readFileSync(path, 'utf8'), /A new line\./, 'the new content is not on disk')
    assert.equal(lastEntry(path)?.changed, true, 'the write was not counted as a change')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
