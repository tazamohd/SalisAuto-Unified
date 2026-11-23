/** Builds the Vercel Function bundle: `src/vercel.ts` and everything it
 *  imports from `src/` and `../packages/contract` into one `dist/vercel.mjs`,
 *  with every package left external so Vercel traces it from `node_modules`
 *  (the argon2 native binary and xmllint's worker file included).
 *
 *      node scripts/vercel-bundle.mjs      # Vercel's build command for server/
 *
 *  Why a bundle at all: the server runs from TypeScript through `tsx`, which
 *  honours the tsconfig `paths` that map `@salis/contract` onto
 *  `../packages/contract/src`. Vercel's function tracer does not, and the
 *  contract lives outside the project's root directory, so the one reliable
 *  way to ship it is to inline it. esbuild is what `tsx` itself compiles with,
 *  so no new dependency is involved.
 *
 *  `src/zatca/xsd` is copied next to the bundle: `src/zatca/xsd.ts` reads the
 *  schemas relative to its own module URL, which after bundling is `dist/`.
 */
import { build } from 'esbuild'
import { cp, mkdir, rm } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist')

await rm(dist, { recursive: true, force: true })
await mkdir(dist, { recursive: true })

await build({
  entryPoints: [resolve(root, 'src/vercel.ts')],
  outfile: resolve(dist, 'vercel.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  tsconfig: resolve(root, 'tsconfig.json'),
  logLevel: 'info',
})

await cp(resolve(root, 'src/zatca/xsd'), resolve(dist, 'xsd'), { recursive: true })
