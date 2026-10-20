/** MM-11 merge surgery, run inside the isolated merge worktree. */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const REPO = process.argv[2]
const DRIZZLE = path.join(REPO, 'server/drizzle')
const META = path.join(DRIZZLE, 'meta')

const duplicates = [
  '0014_emerging_tech.sql',
  '0077_rbac_matrix.sql',
  '0078_emerging_technologies.sql',
  '0079_next_gen_technologies.sql',
  '0080_quality_control.sql',
  '0081_workflow_builder.sql',
  '0082_rbac_matrix_self_deny.sql',
  '0083_external_deny_new_tables.sql',
  '0084_push_user_fk_restrict.sql',
]
for (const name of duplicates) {
  const full = path.join(DRIZZLE, name)
  if (fs.existsSync(full)) {
    fs.unlinkSync(full)
    console.log('deleted duplicate  ' + name)
  }
}

const renames = [
  ['0088_appointment_series', '0090_appointment_series'],
  ['0088_document_expiry_alerts', '0091_document_expiry_alerts'],
  ['0089_customer_notification_preferences', '0092_customer_notification_preferences'],
  ['0090_vehicle_driver_documents', '0093_vehicle_driver_documents'],
  ['0091_attendance_location_biometric', '0094_attendance_location_biometric'],
  ['0092_job_timer', '0095_job_timer'],
  ['0093_commissions', '0096_commissions'],
  ['0094_fuel_logs', '0097_fuel_logs'],
  ['0095_odometer_readings', '0098_odometer_readings'],
  ['0096_plan_catalogue', '0099_plan_catalogue'],
  ['0097_promotions', '0100_promotions'],
]
for (const [from, to] of renames) {
  const src = path.join(DRIZZLE, from + '.sql')
  const dst = path.join(DRIZZLE, to + '.sql')
  if (fs.existsSync(src)) {
    fs.renameSync(src, dst)
    console.log('renamed  ' + from + ' -> ' + to)
  }
}

const remoteJournal = JSON.parse(
  execFileSync('git', ['show', 'origin/main:server/drizzle/meta/_journal.json'], { cwd: REPO, encoding: 'utf8' }),
)
const entries = remoteJournal.entries.map((e) => ({ ...e }))
let when = entries[entries.length - 1].when
for (const [, to] of renames) {
  when += 1000
  entries.push({ idx: entries.length, version: '7', when, tag: to, breakpoints: true })
}
fs.writeFileSync(path.join(META, '_journal.json'), JSON.stringify({ ...remoteJournal, entries }, null, 2) + '\n')
console.log('journal rebuilt: ' + entries.length + ' entries, tip ' + entries[entries.length - 1].tag)

for (const f of fs.readdirSync(META).filter((f) => /^\d{4}_snapshot\.json$/.test(f) && f !== '0000_snapshot.json')) {
  fs.unlinkSync(path.join(META, f))
  console.log('dropped snapshot  ' + f)
}
console.log('done')
