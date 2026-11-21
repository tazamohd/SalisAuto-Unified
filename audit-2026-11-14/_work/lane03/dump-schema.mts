// Read-only: serialises server/src/db/schema.ts exactly as drizzle-kit would and
// writes the JSON to this lane's scratch directory. Run from server/:
//   npx tsx ../audit-2026-11-14/_work/lane03/dump-schema.mts
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const server = process.cwd()
const req = createRequire(path.join(server, 'package.json'))
const { generateDrizzleJson } = req('drizzle-kit/api')
const schema = await import(pathToFileURL(path.join(server, 'src/db/schema.ts')).href)
const snap = generateDrizzleJson(schema, '00000000-0000-0000-0000-000000000000')
const out = path.join(server, '..', 'audit-2026-11-14', '_work', 'lane03', 'schema-current.json')
fs.writeFileSync(out, JSON.stringify(snap, null, 2))
console.log('tables', Object.keys(snap.tables).length, 'enums', Object.keys(snap.enums ?? {}).length)
