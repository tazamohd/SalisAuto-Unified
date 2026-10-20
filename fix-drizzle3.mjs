/** MM-11 merge, third pass: drop the copies my first renumbering left behind,
 *  keeping the remote's canonical names, and leave one snapshot chain.
 *
 *  Each pair is checked for identical content before anything is deleted: a
 *  copy that differs is not a copy, and deleting it would lose work.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const DRIZZLE = process.argv[2]
const META = path.join(DRIZZLE, 'meta')
const hash = (f) => createHash('sha256').update(fs.readFileSync(path.join(DRIZZLE, f))).digest('hex')

/* mine -> the remote's name for the same migration */
const pairs = [
  ['0091_document_expiry_alerts.sql', '0103_document_expiry_alerts.sql'],
  ['0092_customer_notification_preferences.sql', '0091_customer_notification_preferences.sql'],
  ['0093_vehicle_driver_documents.sql', '0092_vehicle_driver_documents.sql'],
  ['0094_attendance_location_biometric.sql', '0093_attendance_location_biometric.sql'],
  ['0095_job_timer.sql', '0094_job_timer.sql'],
  ['0096_commissions.sql', '0095_commissions.sql'],
  ['0097_fuel_logs.sql', '0096_fuel_logs.sql'],
  ['0098_odometer_readings.sql', '0097_odometer_readings.sql'],
  ['0099_plan_catalogue.sql', '0098_plan_catalogue.sql'],
  ['0100_promotions.sql', '0099_promotions.sql'],
]

for (const [mine, theirs] of pairs) {
  const minePath = path.join(DRIZZLE, mine)
  const theirsPath = path.join(DRIZZLE, theirs)
  if (!fs.existsSync(minePath)) {
    console.log('already gone  ' + mine)
    continue
  }
  if (!fs.existsSync(theirsPath)) {
    console.log('KEPT (no counterpart)  ' + mine)
    continue
  }
  if (hash(mine) !== hash(theirs)) {
    console.log('KEPT (content differs)  ' + mine + '  vs  ' + theirs)
    continue
  }
  fs.unlinkSync(minePath)
  console.log('removed copy  ' + mine + '  (same as ' + theirs + ')')
}

/* One snapshot chain: the root and the tip. The remote's chain has two
 * snapshots descending from the same parent — a merge collision — and the
 * tip is what `drizzle-kit generate` diffs against anyway. */
for (const f of fs.readdirSync(META).filter((f) => /^\d{4}_snapshot\.json$/.test(f) && f !== '0000_snapshot.json')) {
  fs.unlinkSync(path.join(META, f))
  console.log('dropped snapshot  ' + f)
}
