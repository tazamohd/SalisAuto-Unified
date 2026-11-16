/* lane02 audit helper: counts the generated collection surface from the live registry. */
import { writeFileSync } from 'node:fs'
const { COLLECTIONS } = await import('../../../server/src/registry.ts')
const defs = COLLECTIONS as any[]
const live = defs.filter((d) => !d.bespoke)
const writable = live.filter((d) => d.writable).length
const deletable = live.filter((d) => d.deletable !== false).length
const generated = live.length * 3 + writable * 3 + deletable * 2
const modules: Record<string, number> = {}
for (const d of live) modules[d.module] = (modules[d.module] ?? 0) + 1
const flags = new Set<string>()
for (const d of defs) for (const k of Object.keys(d)) flags.add(k)
const summary = { total: defs.length, bespoke: defs.length - live.length, live: live.length, writable, deletable, generated, modules, flags: [...flags].sort(),
  bespokeKeys: defs.filter((d) => d.bespoke).map((d) => d.key),
  noWriterButWritable: [] as string[],
  paths: live.map((d) => `${d.key} ${d.path} ${d.module} w=${!!d.writable} d=${d.deletable !== false}`) }
writeFileSync(process.argv[2]!, JSON.stringify(summary, null, 1))
console.log(JSON.stringify({ ...summary, paths: undefined, modules: Object.keys(modules).length }))
process.exit(0)
