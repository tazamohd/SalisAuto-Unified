/** Rewrites only `src/data/generated/i18n-coverage.ts`, using the exact writer
 *  `npm run registry` uses for that file.
 *
 *  `build-registry.mjs` cannot run in this tree — it dies parsing a JSON-ish
 *  object literal in `src/data/generated/rbac.ts` that another task left with a
 *  `//` comment inside it — and that file it would also have written is the one
 *  `tests/unit/i18n-coverage.test.ts` compares against a fresh measurement. So
 *  the coverage snapshot is refreshed here on its own, with no other generated
 *  file touched, and `npm run registry` still owns it once the parse error is
 *  gone.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeI18nCoverage, renderI18nCoverage } from './lib/i18n-coverage.mjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const target = path.join(APP, 'src/data/generated/i18n-coverage.ts')
fs.writeFileSync(target, renderI18nCoverage(computeI18nCoverage(APP)))
console.log('i18n-coverage — rewritten')