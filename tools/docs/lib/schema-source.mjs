/** The Drizzle schema as one text, for the extractors that parse it.
 *
 *  `server/src/db/schema/` holds one file per domain, re-exported by
 *  `index.ts`. The shared builders (`_*.ts`) come first so the `tenant`
 *  spread and the column-builder aliases are defined before any table, then
 *  the domain files in the order `index.ts` re-exports them.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { P } from './paths.mjs'

/** How generated documents name the schema as their source. */
export const SCHEMA_SOURCE = 'server/src/db/schema/'

export function schemaFiles() {
  const index = readFileSync(join(P.schemaDir, 'index.ts'), 'utf8')
  const domains = [...index.matchAll(/^export \* from '\.\/([\w-]+)'/gm)].map((m) => `${m[1]}.ts`)
  const shared = readdirSync(P.schemaDir)
    .filter((f) => f.startsWith('_') && f.endsWith('.ts'))
    .sort()
  return [...shared, ...domains].map((f) => join(P.schemaDir, f))
}

export function readSchemaSource() {
  return schemaFiles()
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n')
}
