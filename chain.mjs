import fs from 'node:fs'
import path from 'node:path'

const META = process.argv[2]
const files = fs.readdirSync(META).filter((f) => /^\d{4}_snapshot\.json$/.test(f)).sort()
const seen = new Map()
const parents = new Map()
const ids = new Set()
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(path.join(META, f), 'utf8'))
  console.log(f + '  id=' + j.id.slice(0, 8) + '  prev=' + j.prevId.slice(0, 8))
  if (ids.has(j.id)) console.log('   !! reuses id')
  ids.add(j.id)
  if (parents.has(j.prevId)) console.log('   !! shares prevId with ' + parents.get(j.prevId))
  parents.set(j.prevId, f)
}
console.log('\nfiles: ' + files.length)
