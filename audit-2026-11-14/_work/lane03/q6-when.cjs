// Lane 03 — which journal entries a drizzle-orm incremental migrate() would skip.
const e = require('../../../server/drizzle/meta/_journal.json').entries
let max = -1, maxTag = ''
const bad = []
for (const x of e) { if (x.when <= max) bad.push(x.tag.slice(0, 4)); if (x.when > max) { max = x.when; maxTag = x.tag } }
console.log('max when', new Date(max).toISOString(), maxTag)
console.log('entries with when <= the running maximum of earlier entries:', bad.length)
console.log(bad.join(' '))
for (const tip of [136, 137, 142, 148, 149, 154]) {
  const applied = Math.max(...e.slice(0, tip + 1).map((x) => x.when))
  const pending = e.slice(tip + 1)
  const run = pending.filter((x) => x.when > applied).map((x) => x.tag.slice(0, 4))
  console.log(`database at tip ${e[tip].tag.slice(0, 4)} (max created_at ${new Date(applied).toISOString()}): ${pending.length} pending, ${run.length} would run, ${pending.length - run.length} skipped`)
}
