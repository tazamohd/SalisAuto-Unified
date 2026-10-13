#!/usr/bin/env node
/** Judges a ZAP report against the recorded triage (RC1, Batch 12 S14-T2).
 *
 *  ZAP's own exit code treats every rule as a warning unless a config file
 *  says otherwise, so "the scan passed" can mean "the scan found High alerts
 *  and nobody configured them to fail". This reads the JSON report (`-J`) and
 *  decides for itself:
 *
 *  - An alert at **High or Medium** risk fails the job unless
 *    `project-control/DAST_TRIAGE.json` records it as a false positive or an
 *    accepted risk, with a reason and who decided. A triage entry matches on
 *    the ZAP plugin id, optionally narrowed to URLs containing `urlContains`.
 *  - Low and Informational alerts are listed, never failed.
 *  - A triage entry that matched nothing in this report is listed as stale, so
 *    the file does not silently keep excusing an alert that no longer exists.
 *
 *  Usage: node tools/security/zap-triage.mjs <report.json> [<report.json> …]
 *  Exit 1 on any untriaged High/Medium alert, 2 on an unreadable report.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const RISK = { 0: 'Informational', 1: 'Low', 2: 'Medium', 3: 'High' }

/** Flattens ZAP's `site[].alerts[]` into one row per alert and URL. */
export function alertsOf(report) {
  const rows = []
  for (const site of report.site ?? []) {
    for (const alert of site.alerts ?? []) {
      const risk = Number(alert.riskcode ?? 0)
      const urls = (alert.instances ?? []).map((instance) => String(instance.uri ?? ''))
      rows.push({
        pluginId: String(alert.pluginid ?? alert.alertRef ?? ''),
        name: String(alert.name ?? alert.alert ?? ''),
        risk,
        riskName: RISK[risk] ?? String(risk),
        site: String(site['@name'] ?? ''),
        urls: urls.length > 0 ? urls : [String(site['@name'] ?? '')],
      })
    }
  }
  return rows
}

/** A triage entry may suppress a High/Medium alert only when it records the
 *  decision the file promises: why it is excused (a false positive or an
 *  accepted risk) and who decided. A bare `{ pluginId }` is an undocumented
 *  acceptance, so it does not suppress — the alert stays a failure. */
const isDecided = (entry) =>
  String(entry.reason ?? '').trim() !== '' && String(entry.decidedBy ?? '').trim() !== ''

export function judge(reports, triage) {
  const entries = (triage.entries ?? []).map((entry, index) => ({ ...entry, index, used: false }))
  const failures = []
  const triaged = []
  const informational = []
  for (const alert of reports.flatMap(alertsOf)) {
    if (alert.risk < 2) {
      informational.push(alert)
      continue
    }
    const open = alert.urls.filter((url) => {
      const match = entries.find(
        (entry) =>
          isDecided(entry) && String(entry.pluginId) === alert.pluginId && (!entry.urlContains || url.includes(entry.urlContains)),
      )
      if (match) match.used = true
      return !match
    })
    if (open.length > 0) failures.push({ ...alert, urls: open })
    else triaged.push(alert)
  }
  const stale = entries.filter((entry) => !entry.used).map(({ used, index, ...entry }) => entry)
  return { verdict: failures.length === 0 ? 'PASS' : 'FAIL', failures, triaged, informational, stale }
}

function main(paths) {
  if (paths.length === 0) {
    process.stderr.write('usage: node tools/security/zap-triage.mjs <report.json> [...]\n')
    return 2
  }
  let reports
  try {
    reports = paths.map((path) => JSON.parse(readFileSync(resolve(path), 'utf8')))
  } catch (error) {
    process.stderr.write(`Could not read a ZAP report: ${error.message}\n`)
    return 2
  }
  const triage = JSON.parse(readFileSync(join(ROOT, 'project-control', 'DAST_TRIAGE.json'), 'utf8'))
  const result = judge(reports, triage)
  for (const alert of result.failures) {
    process.stdout.write(`::error::ZAP ${alert.riskName} ${alert.pluginId} ${alert.name} — ${alert.urls.slice(0, 5).join(', ')}\n`)
  }
  for (const alert of result.triaged) {
    process.stdout.write(`triaged ${alert.riskName} ${alert.pluginId} ${alert.name}\n`)
  }
  for (const alert of result.informational) {
    process.stdout.write(`info ${alert.riskName} ${alert.pluginId} ${alert.name}\n`)
  }
  for (const entry of result.stale) {
    process.stdout.write(`::warning::DAST_TRIAGE entry for plugin ${entry.pluginId} matched nothing in this run — remove it if the alert is gone\n`)
  }
  process.stdout.write(`DAST: ${result.verdict} (${result.failures.length} untriaged High/Medium, ${result.triaged.length} triaged, ${result.informational.length} Low/Info)\n`)
  return result.verdict === 'PASS' ? 0 : 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)))
}
