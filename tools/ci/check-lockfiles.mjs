#!/usr/bin/env node
/**
 * Lockfile integrity, for every workspace in the repository.
 *
 * This exists because of a specific failure, and the shape of that failure is
 * what the check is designed around. Commit 69521c01 ("promotions and discount
 * codes") changed `server/package-lock.json` by 458 deletions and no
 * insertions, dropping `esbuild@0.28.2` and its 23 `@esbuild/*` platform
 * packages — the subtree `tsx` depends on. Nothing about discount codes needed
 * the lockfile touched. `main` was red for a day, and so was every branch cut
 * from it.
 *
 * It went unnoticed for one reason worth stating plainly: **`npm ci` is the
 * only command that reads a lockfile strictly, and it is the one command
 * nobody runs locally.** Everyone already has `node_modules`, so `npm run
 * test`, `npm run build` and `tsc` all pass on a lockfile that cannot install.
 *
 * CI did catch it, but only as the install step the real jobs depend on, so
 * every failure read as "the install broke" — five jobs dying in 20 to 60
 * seconds with an npm usage message. That is why this is a named check rather
 * than a tighter `npm ci`: the point is the *diagnosis*, so that the next
 * accidental lockfile edit is reported as an accidental lockfile edit, with the
 * entries that went missing and the one command that puts them back.
 *
 * Two checks per workspace, and they catch different mistakes:
 *
 *  1. **Declared ranges agree** (offline, deterministic). Every `dependencies`
 *     and `devDependencies` entry in `package.json` appears in the lockfile's
 *     own root entry with an identical range, and nothing extra appears there.
 *     This catches a `package.json` edited without regenerating — the lockfile
 *     is then describing a different project.
 *  2. **`npm ci` would succeed** (`--dry-run`). This is the one that catches
 *     69521c01: the root ranges were *perfectly* in step, because the hole was
 *     in a nested subtree three levels down. Only resolving the whole tree
 *     finds that, which is exactly what `npm ci` does and nothing else does.
 *
 * Deliberately NOT done: regenerating with `npm install --package-lock-only`
 * and failing on any diff. That sounds stricter and is worse — a dependency
 * range like `^0.25.4` legitimately resolves to a newer patch as the registry
 * moves, so the check would fail on commits that changed nothing, and a gate
 * that cries wolf gets switched off. `npm ci --dry-run` is decided by the
 * lockfile alone, so it fails only when the lockfile is genuinely unusable.
 *
 *   node tools/ci/check-lockfiles.mjs [workspace ...]
 *
 * With no arguments it checks every workspace listed in WORKSPACES. Exit 0
 * when every lockfile installs, 1 when one does not, 2 when the check itself
 * could not run.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Every directory with its own `package.json` and lockfile.
 *
 *  There is no root workspace here (AGENTS.md: "run npm commands inside each
 *  package"), so the three are independent and all three must be listed. The
 *  `security` job's audit step learned this the hard way: it covered `app`
 *  alone for months while `server` — the one with the database driver and the
 *  ORM — was never looked at. A check that covers one of three reports the
 *  same colour as one that covers all three. */
const WORKSPACES = ['app', 'server', 'packages/contract']

const requested = process.argv.slice(2).filter((a) => !a.startsWith('-'))
const workspaces = requested.length > 0 ? requested : WORKSPACES

/** The ranges `package.json` declares, against the ones the lockfile's root
 *  entry records. Offline and exact — no resolution, just the two manifests'
 *  own words. */
function compareDeclaredRanges(dir) {
  const pkgPath = join(REPO, dir, 'package.json')
  const lockPath = join(REPO, dir, 'package-lock.json')
  const absent = []
  if (!existsSync(pkgPath)) absent.push(`${dir}/package.json does not exist`)
  if (!existsSync(lockPath)) absent.push(`${dir}/package-lock.json does not exist`)
  /* A workspace that is not there is a different problem from one whose
   * lockfile has drifted, and regenerating is not the remedy — the list in
   * WORKSPACES is stale, or the checkout is incomplete. */
  if (absent.length > 0) return { kind: 'absent', problems: absent }

  let pkg
  let lock
  try {
    pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
    lock = JSON.parse(readFileSync(lockPath, 'utf8'))
  } catch (error) {
    return {
      kind: 'absent',
      problems: [`could not parse: ${error instanceof Error ? error.message : String(error)}`],
    }
  }

  /* lockfileVersion 2 and 3 both carry the project's own manifest at
   * `packages[""]`. Version 1 did not, and nothing here uses it; say so rather
   * than silently checking nothing. */
  const root = lock.packages?.['']
  if (!root) {
    return {
      kind: 'absent',
      problems: [
        `lockfileVersion ${lock.lockfileVersion ?? '?'} has no packages[""] entry, so the declared ranges cannot be compared`,
      ],
    }
  }

  const problems = []
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    const declared = pkg[field] ?? {}
    const locked = root[field] ?? {}
    for (const [name, range] of Object.entries(declared)) {
      if (!(name in locked)) {
        problems.push(`${field}: ${name}@${range} is in package.json but not in the lockfile's root entry`)
      } else if (locked[name] !== range) {
        problems.push(
          `${field}: ${name} is ${range} in package.json but ${locked[name]} in the lockfile`,
        )
      }
    }
    for (const name of Object.keys(locked)) {
      if (!(name in declared)) {
        problems.push(`${field}: ${name} is in the lockfile's root entry but not in package.json`)
      }
    }
  }
  return { kind: 'ranges', problems }
}

/** `npm ci --dry-run`: resolves the whole tree from the lockfile and installs
 *  nothing. The check that finds a hole in a nested subtree. */
function wouldInstall(dir) {
  const result = spawnSync('npm', ['ci', '--dry-run', '--no-audit', '--no-fund'], {
    cwd: join(REPO, dir),
    encoding: 'utf8',
    /* npm writes the diagnosis to stderr and the plan to stdout; both are
     * wanted, because the useful part of a failure is the "Missing:" list. */
    stdio: ['ignore', 'pipe', 'pipe'],
    /* On Windows `npm` is a shim (npm.cmd / npm.ps1), not an executable, so a
     * spawn without a shell cannot start it and fails with ENOENT — which
     * reads as "npm is missing" rather than "npm is a .cmd". The same call in
     * tools/ci/npm-audit.mjs already carries this. The arguments here are
     * fixed literals, never interpolated, so the shell adds no injection
     * surface. */
    shell: process.platform === 'win32',
  })

  if (result.error) {
    return { ok: false, fatal: true, detail: result.error.message, missing: [] }
  }
  if (result.status === 0) return { ok: true, missing: [] }

  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
  /* The one line worth lifting out of npm's wall of usage text. */
  const missing = [
    ...new Set(
      [...output.matchAll(/Missing:\s*(\S+)\s+from lock file/g)].map((match) => match[1]),
    ),
  ]
  /* Keep npm's own first error line for anything that is not a missing entry —
   * an integrity mismatch, an unreachable registry, an EBADPLATFORM. */
  const firstError =
    output
      .split('\n')
      .map((line) => line.replace(/^npm (error|ERR!)\s*/, '').trim())
      .find((line) => line && !/^Missing:/.test(line) && !/^Clean install a project/.test(line)) ??
    `npm ci exited ${result.status}`

  return { ok: false, missing, detail: firstError }
}

let failed = 0
let fatal = 0
/** Which kind of failure happened, so the summary can say the true thing
 *  rather than the dramatic one: a range mismatch does not always break
 *  `npm ci`, and claiming it does would teach people to distrust the check. */
let sawUninstallable = false

for (const dir of workspaces) {
  const declared = compareDeclaredRanges(dir)
  if (declared.kind === 'absent') {
    /* Not a drifted lockfile — a workspace this check cannot read at all. */
    fatal += 1
    process.stdout.write(`\ncheck-lockfiles could not check ${dir}:\n`)
    for (const problem of declared.problems) process.stdout.write(`  - ${problem}\n`)
    process.stdout.write(
      `\n  Either the checkout is incomplete, or WORKSPACES in this script names a\n` +
        `  directory that has moved. Nothing was verified for ${dir}.\n`,
    )
    continue
  }
  if (declared.problems.length > 0) {
    failed += 1
    process.stdout.write(`\ncheck-lockfiles FAILED — ${dir}: package.json and the lockfile disagree\n`)
    for (const problem of declared.problems) process.stdout.write(`  - ${problem}\n`)
    process.stdout.write(
      `\n  The lockfile is describing a different project. Regenerate it:\n` +
        `      cd ${dir} && npm install --package-lock-only\n`,
    )
    /* No point resolving a tree whose root manifest is already wrong. */
    continue
  }

  const install = wouldInstall(dir)
  if (install.fatal) {
    fatal += 1
    process.stdout.write(`\ncheck-lockfiles could not run for ${dir}: ${install.detail}\n`)
    continue
  }
  if (!install.ok) {
    failed += 1
    sawUninstallable = true
    process.stdout.write(`\ncheck-lockfiles FAILED — ${dir}: \`npm ci\` would refuse to install\n`)
    if (install.missing.length > 0) {
      process.stdout.write(
        `  ${install.missing.length} package${install.missing.length === 1 ? '' : 's'} the dependency tree needs ` +
          `${install.missing.length === 1 ? 'is' : 'are'} absent from the lockfile:\n`,
      )
      for (const name of install.missing.slice(0, 12)) process.stdout.write(`  - ${name}\n`)
      if (install.missing.length > 12) {
        process.stdout.write(`  … and ${install.missing.length - 12} more\n`)
      }
      process.stdout.write(
        `\n  This is usually a lockfile edited or partly reverted by a commit that had no\n` +
          `  reason to touch it — the entries were deleted rather than resolved differently.\n` +
          `  Check \`git log -p -- ${dir}/package-lock.json\` for a commit with deletions and\n` +
          `  no insertions. To restore them:\n` +
          `      cd ${dir} && npm install --package-lock-only\n` +
          `  That rewrites only the lockfile; it does not touch node_modules or package.json.\n`,
      )
    } else {
      process.stdout.write(`  npm said: ${install.detail}\n`)
    }
    continue
  }

  process.stdout.write(`check-lockfiles — ${dir}: ranges agree, \`npm ci\` would install\n`)
}

if (fatal > 0) {
  process.stdout.write(`\ncheck-lockfiles UNCHECKABLE — ${fatal} workspace(s) could not be checked\n`)
  process.exit(2)
}
if (failed > 0) {
  const what = sawUninstallable
    ? `${failed} of ${workspaces.length} lockfile(s) will not install`
    : `${failed} of ${workspaces.length} lockfile(s) are out of step with their package.json`
  const why = sawUninstallable
    ? `Every CI job that installs that workspace dies before it runs anything, so this is\n` +
      `reported here rather than as several unrelated "install failed" jobs.\n`
    : `Left alone, the next \`npm install\` in that workspace rewrites the lockfile as a side\n` +
      `effect of unrelated work, and the real change is buried in the diff.\n`
  process.stdout.write(`\ncheck-lockfiles FAILED — ${what}.\n${why}`)
  process.exit(1)
}

process.stdout.write(
  `\ncheck-lockfiles OK — ${workspaces.length} lockfile(s) in step with their package.json and installable with \`npm ci\`\n`,
)
