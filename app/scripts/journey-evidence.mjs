#!/usr/bin/env node
/** Write and read the provenance-stamped journey evidence record.
 *
 *  `npm run evidence:journeys -- --lane live-e2e --report test-results/live.json`
 *
 *  Reads a Playwright JSON report whose `config.metadata` was stamped by
 *  `playwright.config.ts` or `playwright.live.config.ts`, checks that the stamp
 *  names the current release and the lane being judged, and writes a record
 *  naming the SHA, mode, roles, projects, dataset reset policy, timestamp and
 *  every required assertion with its own result. Exits non-zero when a required
 *  persistence, session, harness or role assertion is missing, skipped or
 *  failed, or when any test failed.
 *
 *  Three read modes, all of which refuse a record from another SHA or lane:
 *
 *    --verify <record.json> --lane <lane>     judge a record already written
 *    --verify-golden <GOLDEN_PATHS.json>      judge the fixture-lane record
 *    --list                                   the lanes and what they require
 *
 *  There is deliberately no way to "accept" a mismatched record. A green run
 *  belongs to the commit it ran on; another commit has to run it again.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  LANES,
  REQUIREMENTS,
  buildEvidenceRecord,
  currentRelease,
  verifyGoldenRecord,
  verifyRecord,
  verifyReportProvenance,
} from './lib/journey-evidence.mjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

function fail(lines) {
  for (const line of [].concat(lines)) console.error(`journey-evidence: ${line}`)
  process.exitCode = 1
}

function readJson(file) {
  const resolved = path.resolve(APP, file)
  if (!fs.existsSync(resolved)) throw new Error(`${file} does not exist`)
  try {
    return { resolved, body: JSON.parse(fs.readFileSync(resolved, 'utf8')) }
  } catch (error) {
    throw new Error(`${file} is not valid JSON â€” ${error.message}`)
  }
}

function laneDefinition(lane) {
  const definition = LANES[lane]
  if (!definition) throw new Error(`unknown lane ${JSON.stringify(lane)}; known: ${Object.keys(LANES).join(', ')}`)
  return definition
}

function printRecord(record) {
  const kinds = record.requiredKinds.length ? record.requiredKinds.join(', ') : 'none'
  console.log(
    `journey-evidence: ${record.lane} (${record.mode}) at ${record.releaseSha.slice(0, 12)}` +
      `${record.releaseDirty ? '+dirty' : ''} Â· ${record.totals.passed}/${record.totals.tests} passed Â· ` +
      `verdict ${record.verdict}`,
  )
  console.log(`  roles required: ${record.roles.length ? record.roles.join(', ') : 'none'} Â· assertion kinds: ${kinds}`)
  console.log(`  projects: ${record.projects.length ? record.projects.join(', ') : 'none'} Â· recorded ${record.evidenceTimestamp}`)
  for (const entry of record.required) {
    console.log(`  ${entry.status === 'passed' ? 'ok  ' : 'FAIL'} ${entry.kind.padEnd(11)} ${entry.id} (${entry.detail})`)
  }
  for (const reason of record.failureReasons) console.error(`  - ${reason}`)
}

function main() {
  if (args.includes('--list')) {
    for (const [lane, definition] of Object.entries(LANES)) {
      console.log(`${lane} (mode ${definition.mode})`)
      console.log(`  dataset: ${definition.dataset.policy}`)
      console.log(`  reset: ${definition.dataset.reset}`)
      const requirements = REQUIREMENTS[lane] ?? []
      if (!requirements.length) console.log('  required assertions: none (the golden-path record is the evidence)')
      for (const entry of requirements) {
        console.log(`  - ${entry.kind} [${entry.role}] ${entry.file} Â· ${entry.title}`)
      }
    }
    return
  }

  const release = currentRelease(APP)

  if (args.includes('--verify-golden')) {
    const file = flag('--verify-golden') ?? path.join('..', 'project-control', 'GOLDEN_PATHS.json')
    const { resolved, body } = readJson(file)
    const reasons = verifyGoldenRecord(body, { sha: release.sha })
    if (reasons.length) {
      fail([`${path.relative(APP, resolved)} is not evidence for this checkout:`, ...reasons])
      return
    }
    console.log(
      `journey-evidence: golden record ${path.relative(APP, resolved)} is for this checkout ` +
        `(${release.sha.slice(0, 12)}) and the fixture lane; generated ${body.generatedAt}`,
    )
    return
  }

  if (args.includes('--verify')) {
    const file = flag('--verify')
    const lane = flag('--lane')
    if (!file || !lane) {
      fail('--verify needs --lane <lane> and a record path')
      return
    }
    const definition = laneDefinition(lane)
    const { resolved, body } = readJson(file)
    const reasons = verifyRecord(body, { sha: release.sha, lane: definition.lane, mode: definition.mode })
    if (reasons.length) {
      fail([`${path.relative(APP, resolved)} cannot stand as evidence for this run:`, ...reasons])
      return
    }
    printRecord(body)
    return
  }

  const lane = flag('--lane')
  const reportFile = flag('--report')
  if (!lane || !reportFile) {
    fail(
      'usage: --lane <fixture|live-e2e|e2e-live> --report <playwright.json> [--out <record.json>]\n' +
        '       --verify <record.json> --lane <lane>\n' +
        '       --verify-golden [GOLDEN_PATHS.json]\n' +
        '       --list',
    )
    return
  }
  const definition = laneDefinition(lane)
  if (lane === 'fixture') {
    fail(
      'the fixture lane record is written by the golden-path runner, not this CLI: run `npm run golden` in app/ and verify it with --verify-golden.',
    )
    return
  }

  let report
  try {
    report = readJson(reportFile)
  } catch (error) {
    fail(error.message)
    return
  }
  const provenance = verifyReportProvenance(report.body, { sha: release.sha, lane: definition.lane })
  if (provenance.length) {
    fail([`${path.relative(APP, report.resolved)} cannot be attributed to this run:`, ...provenance])
    return
  }

  const record = buildEvidenceRecord({ lane, report: report.body, release })
  const out = path.resolve(APP, flag('--out') ?? reportFile.replace(/\.json$/i, '') + '.evidence.json')
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, JSON.stringify(record, null, 2) + '\n')
  printRecord(record)
  console.log(`  wrote ${path.relative(APP, out)}`)
  if (record.verdict !== 'pass') process.exitCode = 1
}

main()
