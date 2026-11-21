#!/usr/bin/env node
/** Gives the registry's component-test detector the import form it reads.
 *
 *  For every COMPONENT_TEST_QUEUE row marked REWRITE_IMPORT, a vitest+RTL
 *  test already mounts the screen — through `await import('@/screens/…')`,
 *  which `VITEST_SCREEN_TESTS` in app/scripts/build-registry.mjs does not
 *  match on purpose. This adds the static named import to that same file. The
 *  test keeps its dynamic form: `await import` returns the very module
 *  instance the static import bound, and `vi.mock` is hoisted above both, so
 *  every seam a file installs is still registered before the screen module is
 *  evaluated.
 *
 *  Tests are outside app/tsconfig.json's `include`, so a static import the
 *  file does not otherwise reference is not a `noUnusedLocals` error.
 *
 *  Usage:
 *    node tools/tests/add-named-screen-imports.mjs --module <group> [--write]
 *    node tools/tests/add-named-screen-imports.mjs --all [--write]
 */

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const HERE = path.dirname(url.fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const QUEUE = path.join(ROOT, 'project-control/mvp/COMPONENT_TEST_QUEUE.json')

const args = process.argv.slice(2)
const write = args.includes('--write')
const all = args.includes('--all')
const moduleArg = (() => {
  const i = args.indexOf('--module')
  return i === -1 ? null : args[i + 1]
})()

if (!all && !moduleArg) {
  console.error('say which: --module <group> or --all')
  process.exit(2)
}

const queue = JSON.parse(fs.readFileSync(QUEUE, 'utf8'))
const rows = queue.rows.filter(
  (r) => r.action === 'REWRITE_IMPORT' && (all || r.moduleGroup === moduleArg),
)

/** One edit per test file, carrying every screen that file has to name. */
const perFile = new Map()
const unplaceable = []

for (const row of rows) {
  /* The detector only reads `.test.tsx`; a `.test.ts` unit file cannot credit
   * a component test however it imports. Prefer a file already under
   * tests/component, then any other RTL file. */
  const candidates = row.existingTests.filter((t) => t.rtl)
  const chosen =
    candidates.find((t) => t.file.includes('/tests/component/')) ?? candidates[0] ?? null
  if (!chosen) {
    unplaceable.push(row)
    continue
  }
  if (!perFile.has(chosen.file)) perFile.set(chosen.file, [])
  perFile.get(chosen.file).push(row)
}

const NOTE =
  "/* Static named imports so the registry's component-test detector credits this\n" +
  ' * suite for the screens below (build-registry.mjs reads this exact form).\n' +
  ' * The dynamic `await import` forms in the tests return the same module\n' +
  ' * instances, and `vi.mock` is hoisted above all of them. */'

let changed = 0
const report = []

for (const [relFile, fileRows] of [...perFile.entries()].sort()) {
  const abs = path.join(ROOT, relFile)
  if (!fs.existsSync(abs)) {
    unplaceable.push(...fileRows)
    continue
  }
  let src = fs.readFileSync(abs, 'utf8')
  const eol = src.includes('\r\n') ? '\r\n' : '\n'

  /* Group the screens by module, so one import line serves a module that
   * exports several screens. */
  const bySpecifier = new Map()
  for (const row of fileRows) {
    if (!row.specifier) continue
    const already = new RegExp(
      'import\\s*\\{[^}]*\\b' + row.component + '\\b[^}]*\\}\\s*from\\s*[\'"]' +
        row.specifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\'"]',
    )
    if (already.test(src)) continue
    if (!bySpecifier.has(row.specifier)) bySpecifier.set(row.specifier, new Set())
    bySpecifier.get(row.specifier).add(row.component)
  }
  if (bySpecifier.size === 0) continue

  const lines = [...bySpecifier.entries()]
    .sort()
    .map(([specifier, names]) => `import { ${[...names].sort().join(', ')} } from '${specifier}'`)

  /* After the file's last top-level import, so the added lines sit with the
   * imports rather than above the file's own header comment. */
  const importLine = /^import\s[^\r\n]*$/gm
  let end = -1
  for (const m of src.matchAll(importLine)) end = m.index + m[0].length
  if (end === -1) {
    unplaceable.push(...fileRows)
    continue
  }

  const block = eol + NOTE.split('\n').join(eol) + eol + lines.join(eol)
  src = src.slice(0, end) + block + src.slice(end)

  if (write) fs.writeFileSync(abs, src)
  changed += 1
  report.push({ file: relFile, added: lines, screens: fileRows.map((r) => r.screenId) })
}

console.log(
  JSON.stringify(
    {
      module: moduleArg ?? 'ALL',
      rows: rows.length,
      files: changed,
      write,
      report,
      unplaceable: unplaceable.map((r) => r.screenId),
    },
    null,
    2,
  ),
)
