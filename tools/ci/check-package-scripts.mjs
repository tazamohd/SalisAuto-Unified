#!/usr/bin/env node
/** Fails when a package.json script points at a file that does not exist.
 *
 *  `ops:record-backup` shipped pointing at `scripts/record-backup-run.ts`,
 *  a file the commit that added them both then lost in a later merge — for
 *  weeks `npm run ops:record-backup` failed with a module-not-found while
 *  every gate stayed green, because no gate reads the scripts block. This is
 *  that gate, for all three packages.
 *
 *  Scope: values whose runner is `tsx` or `node` (with or without `npx`),
 *  checking that the file argument exists relative to the package. Runners
 *  that resolve their own arguments (`vite`, `drizzle-kit`, `playwright`,
 *  composite `npm run a && npm run b`, shell lines with `&&`, env prefixes
 *  kept) are skipped — this catches the missing-file class, not every typo.
 *
 *  Run: node tools/ci/check-package-scripts.mjs            (repo root, all 3)
 *       node tools/ci/check-package-scripts.mjs <package.json>
 *                                                    (single file — tests)
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const PACKAGES = ['server', 'app', 'packages/contract']

/** `tsx scripts/x.ts`, `npx tsx scripts/x.ts`, `node tools/x.mjs` — the file
 *  argument is the second token once an `npx` prefix is stripped. */
const FILE_RUNNER = /^(?:npx\s+)?(?:tsx|node)\s+(\.\/[^\s&;]+|[^\s&;]+\.mjs|[^\s&;]+\.cjs|[^\s&;]+\.ts)(?:\s|$)/

const failures = []
const packages = process.argv[2] ? [resolve(process.argv[2])] : PACKAGES.map((p) => join(ROOT, p, 'package.json'))

for (const pkgPath of packages) {
  const pkgDir = dirname(pkgPath)
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
  for (const [name, value] of Object.entries(pkg.scripts ?? {})) {
    if (typeof value !== 'string') continue
    const first = value.trim().split(/\s+/)[0]
    // Composite and env-prefixed lines have their own grammar; skip them.
    if (first.includes('=') || value.includes('&&') || value.includes('|')) continue
    const match = value.match(FILE_RUNNER)
    if (!match) continue
    const target = isAbsolute(match[1]) ? match[1] : resolve(pkgDir, match[1])
    if (!existsSync(target)) {
      failures.push(`${pkgPath}: "${name}" runs ${match[1]} — the file does not exist`)
    }
  }
}

if (failures.length > 0) {
  console.error('Package scripts point at files that do not exist:')
  for (const line of failures) console.error(`  - ${line}`)
  console.error('\nAdd the file, or drop the script — a command that cannot run is worse than none.')
  process.exit(1)
}
console.log(
  `check-package-scripts: OK — every tsx/node script in ${packages.length} package(s) points at an existing file.`,
)
