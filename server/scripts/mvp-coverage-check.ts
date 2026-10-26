/** MVP endpoint verification gate — `npm run check:mvp-coverage`.
 *
 *  The MVP journey manifest (`project-control/mvp/MVP_JOURNEY_MANIFEST.json`)
 *  names the endpoints each journey step calls. `API_REGISTRY.json` links each
 *  of those to a test *by name*, and a name is not a run: a suite can mention
 *  `POST /invoices/:id/checkout` in a comment, or only ever call it without a
 *  token, and both read as "covered" in the registry while proving nothing
 *  about the handler. That is the gap `BL-GAP-PR12` records.
 *
 *  `scripts/endpoint-coverage.ts` already measures the thing that matters —
 *  which registered route patterns a real request matched, and with which
 *  status — by instrumenting `onRoute`/`onResponse` for one instrumented run.
 *  This gate reads that output and answers a narrower question:
 *
 *    is every endpoint named by an MVP journey step reached past the auth hook?
 *
 *  Verdicts, per endpoint:
 *
 *    HANDLER_REACHED  at least one request matched the pattern and answered with
 *                     a status other than 401. The route's own guards ran.
 *    AUTH_ONLY        the pattern was matched, but every answer was 401 — the
 *                     authentication hook refused before the handler. Counts as
 *                     covered in the raw percentage; it proves nothing here.
 *    UNTOUCHED        no request matched the pattern at all.
 *
 *  A `REFUSAL_MISSING` note (not a failure) is added for write methods whose
 *  only observed statuses are 2xx: the handler ran, but no test recorded the
 *  refusal that proves its state machine or permission check actually refuses.
 *  It is reported rather than enforced because a GET has no refusal to show and
 *  a write can legitimately be exercised only on its happy path by the suite
 *  that owns it.
 *
 *  Usage:
 *
 *      npx tsx scripts/endpoint-coverage.ts         # produce the hits first
 *      npx tsx scripts/mvp-coverage-check.ts        # then judge them
 *      npx tsx scripts/mvp-coverage-check.ts --json
 *      npx tsx scripts/mvp-coverage-check.ts --dir path/to/.endpoint-coverage
 *
 *  Exit codes: 0 every MVP endpoint reached its handler; 1 at least one did not
 *  (the list is printed); 2 no instrumented run was found to judge. Nothing is
 *  guessed: with no measurement the gate says so instead of passing.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const serverDir = fileURLToPath(new URL('..', import.meta.url))
const repoRoot = join(serverDir, '..')

export type Verdict = 'HANDLER_REACHED' | 'AUTH_ONLY' | 'UNTOUCHED'

export interface MvpEndpoint {
  method: string
  path: string
  /** Journey/step ids that name this call, e.g. `GP-MVP-01/REG-07`. */
  steps: string[]
}

export interface EndpointResult extends MvpEndpoint {
  statuses: number[]
  verdict: Verdict
  /** Write method whose observed statuses are all 2xx — no refusal recorded. */
  refusalMissing: boolean
}

const WRITE_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE'])

/** The manifest in the shape the gate needs, tolerant of the file's own keys
 *  (`endpoints` per step is what the generator writes; `calls` is accepted
 *  because the markdown twin calls them calls). */
interface Manifest {
  journeys?: {
    id?: string
    steps?: { id?: string; endpoints?: string[]; calls?: string[] }[]
  }[]
}

export function loadMvpEndpoints(
  file = join(repoRoot, 'project-control/mvp/MVP_JOURNEY_MANIFEST.json'),
): MvpEndpoint[] {
  const manifest = JSON.parse(readFileSync(file, 'utf8')) as Manifest
  const seen = new Map<string, MvpEndpoint>()
  for (const journey of manifest.journeys ?? []) {
    for (const step of journey.steps ?? []) {
      const calls = step.endpoints ?? step.calls ?? []
      for (const call of calls) {
        /* `POST /api/v1/x` — the method is the first token, the rest is the
         * path, which may itself contain spaces in a future manifest. */
        const [method, ...rest] = call.trim().split(/\s+/)
        if (!method || rest.length === 0) continue
        const path = rest.join(' ')
        const key = `${method.toUpperCase()} ${path}`
        const entry = seen.get(key) ?? { method: method.toUpperCase(), path, steps: [] }
        const stepId = `${journey.id ?? '?'}/${step.id ?? '?'}`
        if (!entry.steps.includes(stepId)) entry.steps.push(stepId)
        seen.set(key, entry)
      }
    }
  }
  return [...seen.values()].sort(
    (a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method),
  )
}

/** Statuses per matched pattern, merged across every hits file in the directory
 *  (one file per test file, written by `tests/endpoint-coverage.setup.ts`). */
export function readHits(dir: string): Map<string, Set<number>> {
  const hits = new Map<string, Set<number>>()
  if (!existsSync(dir)) return hits
  for (const file of readdirSync(dir)) {
    if (!file.startsWith('hits-')) continue
    const data = JSON.parse(readFileSync(join(dir, file), 'utf8')) as {
      hits?: Record<string, number[]>
    }
    for (const [key, statuses] of Object.entries(data.hits ?? {})) {
      const set = hits.get(key) ?? new Set<number>()
      for (const status of statuses) set.add(status)
      hits.set(key, set)
    }
  }
  return hits
}

export function evaluate(
  endpoints: MvpEndpoint[],
  hits: Map<string, Set<number>>,
): EndpointResult[] {
  return endpoints.map((endpoint) => {
    const key = `${endpoint.method} ${endpoint.path}`
    const statuses = [...(hits.get(key) ?? new Set<number>())].sort((a, b) => a - b)
    const verdict: Verdict =
      statuses.length === 0
        ? 'UNTOUCHED'
        : statuses.every((status) => status === 401)
          ? 'AUTH_ONLY'
          : 'HANDLER_REACHED'
    const refusalMissing =
      verdict === 'HANDLER_REACHED' &&
      WRITE_METHODS.has(endpoint.method) &&
      statuses.every((status) => status < 400)
    return { ...endpoint, statuses, verdict, refusalMissing }
  })
}

function main(): void {
  const args = process.argv.slice(2)
  const asJson = args.includes('--json')
  const dirFlag = args.indexOf('--dir')
  const dir =
    dirFlag >= 0 && args[dirFlag + 1]
      ? args[dirFlag + 1]
      : process.env.ENDPOINT_COVERAGE_DIR ?? join(serverDir, '.endpoint-coverage')

  const endpoints = loadMvpEndpoints()
  const hits = readHits(dir)

  if (hits.size === 0) {
    console.error(
      `No instrumented run found in ${dir}.\n` +
        'Produce one first, then judge it:\n' +
        '  cd server && npx tsx scripts/endpoint-coverage.ts\n' +
        '  cd server && npx tsx scripts/mvp-coverage-check.ts\n' +
        'This gate does not pass on an absent measurement.',
    )
    process.exit(2)
  }

  const results = evaluate(endpoints, hits)
  const reached = results.filter((r) => r.verdict === 'HANDLER_REACHED')
  const authOnly = results.filter((r) => r.verdict === 'AUTH_ONLY')
  const untouched = results.filter((r) => r.verdict === 'UNTOUCHED')
  const missingRefusal = results.filter((r) => r.refusalMissing)

  if (asJson) {
    console.log(
      JSON.stringify(
        {
          measuredDir: dir,
          endpoints: results.length,
          handlerReached: reached.length,
          authOnly: authOnly.length,
          untouched: untouched.length,
          refusalMissing: missingRefusal.length,
          results,
        },
        null,
        2,
      ),
    )
  } else {
    console.log(
      `MVP endpoint verification: ${reached.length}/${results.length} reached their handler ` +
        `(${authOnly.length} auth-only, ${untouched.length} untouched)`,
    )
    if (authOnly.length > 0) {
      console.log(`\nmatched only with 401 — the handler never ran (${authOnly.length}):`)
      for (const r of authOnly) console.log(`  ${r.method.padEnd(6)} ${r.path}`)
    }
    if (untouched.length > 0) {
      console.log(`\nnever matched by any request (${untouched.length}):`)
      for (const r of untouched) console.log(`  ${r.method.padEnd(6)} ${r.path}`)
    }
    if (missingRefusal.length > 0) {
      console.log(
        `\nreached, but no refusal recorded for the write (${missingRefusal.length}) — reported, not enforced:`,
      )
      for (const r of missingRefusal) {
        console.log(`  ${r.method.padEnd(6)} ${r.path.padEnd(56)} ${r.statuses.join(',')}`)
      }
    }
  }

  if (authOnly.length > 0 || untouched.length > 0) process.exit(1)
}

/* `main` runs only when executed, so the helpers stay importable by a test.
 * Windows reports `process.argv[1]` as a drive path while `import.meta.url` is
 * a `file://` URL, and the drive letter may differ in case, so both sides are
 * normalised through `pathToFileURL` before they are compared. */
function executedDirectly(): boolean {
  const entry = process.argv[1]
  if (!entry) return false
  const normalise = (value: string): string =>
    process.platform === 'win32' ? value.toLowerCase() : value
  try {
    return (
      normalise(fileURLToPath(import.meta.url)) ===
      normalise(fileURLToPath(pathToFileURL(entry).href))
    )
  } catch {
    return false
  }
}

if (executedDirectly()) main()
