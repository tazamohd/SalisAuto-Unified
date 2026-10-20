/** MM-11 merge, second pass: adopt origin/main's migration numbering and
 *  repair the history on top of it.
 *
 *    1. The remote's `server/drizzle/` is taken wholesale — its journal, its
 *       file names, its three MM-06 migrations at the tip.
 *    2. The nine files that are a second copy of a migration the remote
 *       already has under another number are deleted (the same seven
 *       byte-identical twins, the one that differed only in its comment
 *       header, and the superseded combined `emerging_tech` draft whose
 *       CREATE POLICY would collide with the split 0080 + 0081).
 *    3. `0088_document_expiry_alerts.sql` — real work that was never
 *       journalled — takes the next number instead of colliding with
 *       `0088_saas_plans`.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const REPO = process.argv[2]
const DRIZZLE = path.join(REPO, 'server/drizzle')
const META = path.join(DRIZZLE, 'meta')

/* 1 — the remote's drizzle directory, verbatim. */
execFileSync('git', ['checkout', 'origin/main', '--', 'server/drizzle/'], { cwd: REPO })

/* 2 — the second copies. */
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

/* 3 — the expiry migration, properly numbered. */
const expiryFrom = path.join(DRIZZLE, '0088_document_expiry_alerts.sql')
const expiryTo = path.join(DRIZZLE, '0103_document_expiry_alerts.sql')
if (fs.existsSync(expiryFrom)) {
  fs.renameSync(expiryFrom, expiryTo)
  console.log('renamed  0088_document_expiry_alerts -> 0103_document_expiry_alerts')
}

const journalPath = path.join(META, '_journal.json')
const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'))
const entries = journal.entries.filter((e) => e.tag !== '0103_document_expiry_alerts')
entries.push({
  idx: entries.length,
  version: '7',
  when: entries[entries.length - 1].when + 1000,
  tag: '0103_document_expiry_alerts',
  breakpoints: true,
})
fs.writeFileSync(journalPath, JSON.stringify({ ...journal, entries }, null, 2) + '\n')
console.log('journal rebuilt: ' + entries.length + ' entries, tip ' + entries[entries.length - 1].tag)
