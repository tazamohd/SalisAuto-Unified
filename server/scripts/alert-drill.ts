/** `npm run ops:alert-drill` (MVP-26 · C050) — prove a controlled failure
 *  reaches the actual named responder, or record exactly why it could not.
 *
 *      npm run ops:alert-drill -- --check-routing --roster deploy/monitoring/oncall-roster.json
 *      npm run ops:alert-drill -- --class db --roster <file> [--escalate] [--locale ar] [--dry]
 *      npm run ops:alert-drill -- --alert backups-freshness --roster <file> --record project-control/MONITORING_ALERT_DRILL.json
 *
 *  The drill is the acceptance test of the monitoring deployment: it takes an
 *  alert from the catalogue (the same code the posture endpoint serves), a
 *  roster the operator owns, resolves the named person for that class, and
 *  pages them over the deployment's real email transport. Unconfigured SMTP
 *  is a first-class outcome — the record says `refused` with the keys that
 *  would turn it on, and the exit code is 1, because a page that did not
 *  happen is not a pass. A mock transport records `mock: true` and reaches
 *  no mailbox: it proves the routing, never the relay.
 *
 *  The record is a file, not a table, for the same reason the backup status
 *  is (`server/src/ops/backup/status.ts`): it must be writable when the
 *  database is the thing that is broken. It carries the responder's name and
 *  address as the roster gave them — committing it to the repository is the
 *  owner's decision [H], like the restore-drill record, not the drill's.
 */
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDb } from '../src/db/client'
import { loadDotEnvFile, loadEnv } from '../src/env'
import { emailSenderFor } from '../src/integrations/email'
import { loadIntegrationConfig } from '../src/integrations/config'
import { createMessageLedger } from '../src/integrations/messaging'
import { ALERT_CATALOGUE, REQUIRED_CLASSES, catalogueAlert } from '../src/ops/monitoring/catalogue'
import { checkRouting, loadRoster, resolveResponder, type Rung } from '../src/ops/monitoring/oncall'
import { pageResponder } from '../src/ops/monitoring/paging'
import { observabilityClass, type ObservabilityClass } from '@salis/contract'

const USAGE = [
  'usage: npm run ops:alert-drill --',
  '  --check-routing [--roster <file>]     validate the roster covers every class; no page is sent',
  '  --class <api|auth|jobs|payments|zatca|backups|db>',
  '  --alert <catalogue id>                drill one catalogue alert (overrides --class)',
  '  --roster <file>                       the operator roster (default deploy/monitoring/oncall-roster.json)',
  '  --record <file>                       where the drill record is written (default project-control/MONITORING_ALERT_DRILL.json)',
  '  --escalate                            page the secondary responder instead of the primary',
  '  --locale <ar|en>                      the page language (default en)',
  '  --dry                                 resolve the responder and render the record; send nothing',
].join('\n')

/** `deploy/…` and `project-control/…` are repository-relative paths, but npm
 *  runs this script with `server/` as the working directory. Resolving them
 *  against the process cwd put the roster at `server/deploy/…` — a path the
 *  operator never created — so the documented `--roster
 *  deploy/monitoring/oncall-roster.json` could never find the file. Resolve
 *  against the repository root instead; an absolute path is left alone. */
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const fromRepoRoot = (path: string): string => (isAbsolute(path) ? path : resolve(REPO_ROOT, path))

interface Args {
  checkRouting: boolean
  cls: ObservabilityClass | null
  alertId: string | null
  roster: string
  record: string
  escalate: boolean
  locale: 'ar' | 'en'
  dry: boolean
}

function parseArgs(argv: string[]): Args {
  const args: Args = {
    checkRouting: false,
    cls: null,
    alertId: null,
    roster: 'deploy/monitoring/oncall-roster.json',
    record: 'project-control/MONITORING_ALERT_DRILL.json',
    escalate: false,
    locale: 'en',
    dry: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    const next = argv[i + 1]
    switch (arg) {
      case '--check-routing':
        args.checkRouting = true
        break
      case '--class': {
        const parsed = observabilityClass.safeParse(next)
        if (!parsed.success) {
          process.stderr.write(`--class must be one of ${REQUIRED_CLASSES.join(', ')}.\n${USAGE}\n`)
          process.exit(2)
        }
        args.cls = parsed.data
        i += 1
        break
      }
      case '--alert':
        args.alertId = next ?? ''
        i += 1
        break
      case '--roster':
        args.roster = next ?? ''
        i += 1
        break
      case '--record':
        args.record = next ?? ''
        i += 1
        break
      case '--escalate':
        args.escalate = true
        break
      case '--locale':
        if (next !== 'ar' && next !== 'en') {
          process.stderr.write(`--locale must be ar or en.\n${USAGE}\n`)
          process.exit(2)
        }
        args.locale = next
        i += 1
        break
      case '--dry':
        args.dry = true
        break
      default:
        process.stderr.write(`unknown argument ${arg}\n${USAGE}\n`)
        process.exit(2)
    }
  }
  return args
}

export interface DrillRecord {
  schemaVersion: 1
  ranAt: string
  /** `drill` in every record this script writes: a drill must never be
   *  readable as a real incident, in the record or in the page itself. */
  mode: 'drill'
  alertId: string
  alertClass: ObservabilityClass
  severity: string
  responderRole: string
  rosterFile: string
  locale: 'ar' | 'en'
  responder: { name: string; email: string; rung: Rung }
  page:
    | { outcome: 'delivered'; transport: string; mock: boolean; messageId: string | null }
    | { outcome: 'refused'; transport: string; requires: string[] }
    | { outcome: 'failed'; transport: string; reason: string }
    | { outcome: 'not-attempted'; reason: string }
}

async function writeRecord(file: string, record: DrillRecord): Promise<void> {
  await mkdir(dirname(file), { recursive: true })
  const partial = `${file}.partial`
  await writeFile(partial, `${JSON.stringify(record, null, 2)}\n`, 'utf8')
  await rename(partial, file)
}

async function main(): Promise<number> {
  const args = parseArgs(process.argv.slice(2))

  const alert = args.alertId ? catalogueAlert(args.alertId) : args.cls ? ALERT_CATALOGUE.find((a) => a.class === args.cls) ?? null : null
  if (!alert && !args.checkRouting) {
    process.stderr.write(`pick an alert with --alert <id> or --class <class>.\n${USAGE}\n`)
    return 2
  }

  /* The roster is a file: reading it needs neither an environment nor a
   * database, so the routing check and a dry run work on a laptop. The
   * environment is loaded only when a page is actually going out. */
  const roster = await loadRoster(fromRepoRoot(args.roster))

  if (args.checkRouting) {
    const routing = checkRouting(roster)
    for (const route of routing.routes) {
      process.stdout.write(`${route.cls}: primary ${route.primary}, secondary ${route.secondary} — ${route.alerts.join(', ')}\n`)
    }
    process.stdout.write('routing ok: every class resolves to a named primary and secondary.\n')
    return 0
  }

  /* The alert is pinned above; tell TypeScript what main already proved. */
  const chosen = alert as NonNullable<typeof alert>
  const rung: Rung = args.escalate ? 'secondary' : 'primary'
  const responder = resolveResponder(roster, chosen.class, rung)

  const record: DrillRecord = {
    schemaVersion: 1,
    ranAt: new Date().toISOString(),
    mode: 'drill',
    alertId: chosen.id,
    alertClass: chosen.class,
    severity: chosen.severity,
    responderRole: chosen.responderRole,
    rosterFile: args.roster,
    locale: args.locale,
    responder: { name: responder.name, email: responder.email, rung },
    page: { outcome: 'not-attempted', reason: args.dry ? 'dry run: no page was sent' : '' },
  }

  if (!args.dry) {
    /* The environment and the database are needed only when a page is
     * actually sent: the transport is the deployment's own SMTP relay, and
     * its budget row lives in `message_deliveries`. */
    loadDotEnvFile()
    const env = loadEnv()
    const config = loadIntegrationConfig()
    /* The ledger wants a database only when SMTP will actually reserve a
     * budget row; the client is lazy, so an unconfigured or mock drill never
     * connects. */
    const db = createDb(env.DATABASE_URL, 1)
    try {
      const sender = emailSenderFor(config, createMessageLedger(db.db, config.MESSAGING_PER_NUMBER_PER_HOUR))
      const result = await pageResponder(sender, {
        responder,
        rung,
        alert: chosen,
        locale: args.locale,
        at: new Date(),
        drill: true,
      })
      record.page =
        result.outcome === 'delivered'
          ? { outcome: 'delivered', transport: result.transport, mock: result.mock, messageId: result.messageId }
          : result.outcome === 'refused'
            ? { outcome: 'refused', transport: result.transport, requires: [...result.requires] }
            : { outcome: 'failed', transport: result.transport, reason: result.reason }
    } finally {
      await db.close().catch(() => {})
    }
  }

  await writeRecord(fromRepoRoot(args.record), record)
  process.stdout.write(`${JSON.stringify(record, null, 2)}\n`)

  const page = record.page
  switch (page.outcome) {
    case 'not-attempted':
      process.stdout.write(`dry run: ${responder.name} would be paged for ${chosen.id}; nothing was sent.\n`)
      return 0
    case 'delivered':
      if (page.mock) {
        process.stdout.write(`routing proven against the mock transport; no mailbox was reached. Configure SMTP for a live drill.\n`)
      } else {
        process.stdout.write(`page delivered to ${responder.name} (${responder.email}) via ${page.transport}.\n`)
      }
      return 0
    case 'refused':
      process.stderr.write(`the page did not happen: paging unconfigured — set ${page.requires.join(', ')}. This is not a pass.\n`)
      return 1
    case 'failed':
      process.stderr.write(`the page did not happen: the transport refused the page: ${page.reason}. This is not a pass.\n`)
      return 1
  }
}

/** True only when this file is the process's entry point.
 *
 *  The drill is also **imported** — `tests/alert-drill-paths.test.ts` needs
 *  `fromRepoRoot` — and running `main()` on import read vitest's argv, found
 *  no `--alert` or `--class`, printed the usage and called `process.exit(2)`.
 *  Vitest reports that as an unhandled error, so the whole server suite exited
 *  1 while all 4894 assertions passed. A module that is imported must not
 *  decide the process's fate, so the drill runs only when it is the command
 *  the operator typed. */
function isCommandLineEntry(): boolean {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return resolve(fileURLToPath(import.meta.url)) === resolve(entry)
  } catch {
    return false
  }
}

if (isCommandLineEntry()) {
  main().then(
    (code) => {
      process.exit(code)
    },
    (error) => {
      process.stderr.write(`ops:alert-drill: ${error instanceof Error ? error.message : String(error)}\n`)
      process.exit(1)
    },
  )
}
