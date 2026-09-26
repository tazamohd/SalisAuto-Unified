// Bundle-budget gate. Fails the build if a chunk grows past its budget, which is
// how a stray static import that re-collapses the app back into one monolithic
// chunk gets caught in CI rather than in a user's first paint.
//
// Run after `vite build`. No dependencies — reads dist/ and gzips with the
// built-in zlib so the number matches what the browser actually downloads.
//
// It judges the ENTRY chunk, not the largest one. Those were the same thing when
// this gate was written and stopped being the same thing the moment a large lazy
// chunk appeared: the Arabic dictionary is bigger than the entry, so "largest
// chunk" reported the dictionary every run and said nothing whatever about the
// first paint — which is the only thing the route split was protecting. The
// entry drifted 331.9 kB -> 378.1 kB behind that reading (F-047).
//
// Every other chunk still has a ceiling, because a lazy chunk nobody watches is
// how the next monolith gets built. Where one is legitimately over it, it is
// named in ALLOWANCES with a reason and a number of its own — never by widening
// the budget for everything.
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { dirname, join, basename } from 'node:path'

// The entry is what every first paint downloads before anything renders. It sits
// at ~248 kB since the feature-map definitions moved behind React.lazy; the
// budget leaves room for a screen or two and trips well before a re-monolith.
// May fall, never rise — the same convention the other gates use.
const ENTRY_BUDGET_KB = 300

// Anything arriving on a navigation. Higher, because paying for a domain when
// you open it is the whole point of the split, but not unbounded.
const CHUNK_BUDGET_KB = 375

// Chunks allowed past CHUNK_BUDGET_KB, each with its own ceiling and its reason.
// A name here is a decision somebody made and wrote down, not a silent pass.
const ALLOWANCES = {
  'ar-overrides': {
    // 520 → 600 for BLK-013 wave 2 part II, which wired 35 screens onto real
    // data and added ~770 checked Arabic strings for them (576 kB built). The
    // ceiling sits ~24 kB above that on purpose, so the next wave trips it and
    // has to shard rather than raise it again.
    kb: 600,
    why: 'The hand-authored MSA supplement: checked Arabic strings, one file, no code. '
      + 'PreferencesProvider imports it dynamically, so it costs nothing until a reader '
      + 'switches to Arabic and then costs them ~175 kB gzip once. Shrinking it means '
      + 'sharding the dictionary by surface (agent 20), not deleting translations.',
  },
}

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const distDir = join(appDir, 'dist')
const assetsDir = join(distDir, 'assets')

if (!existsSync(assetsDir)) {
  console.error(`check-bundle: ${assetsDir} not found — run \`npm run build\` first.`)
  process.exit(1)
}

/** The entry is whichever module script index.html loads. Reading it from the
 *  built HTML means the gate cannot drift out of step with the real entry the
 *  way a hardcoded filename or a "largest chunk" guess does. */
function entryFile() {
  const html = join(distDir, 'index.html')
  if (!existsSync(html)) return null
  const m = readFileSync(html, 'utf8').match(/<script[^>]+type="module"[^>]+src="([^"]+\.js)"/)
  return m ? basename(m[1]) : null
}

const entry = entryFile()
if (!entry) {
  console.error('check-bundle: no module script in dist/index.html — did the build succeed?')
  process.exit(1)
}

const allowanceFor = (file) => {
  const hit = Object.entries(ALLOWANCES).find(([name]) => file.startsWith(name + '-'))
  return hit ? { name: hit[0], ...hit[1] } : null
}

const chunks = readdirSync(assetsDir)
  .filter((f) => f.endsWith('.js'))
  .map((f) => {
    const raw = readFileSync(join(assetsDir, f))
    const isEntry = f === entry
    const allowance = isEntry ? null : allowanceFor(f)
    return {
      file: f,
      raw: raw.length,
      gzip: gzipSync(raw).length,
      isEntry,
      allowance,
      budgetKb: isEntry ? ENTRY_BUDGET_KB : allowance ? allowance.kb : CHUNK_BUDGET_KB,
    }
  })
  .sort((a, b) => b.raw - a.raw)

if (chunks.length === 0) {
  console.error('check-bundle: no .js chunks in dist/assets — did the build succeed?')
  process.exit(1)
}
if (!chunks.some((c) => c.isEntry)) {
  console.error(`check-bundle: index.html names ${entry}, which is not in dist/assets.`)
  process.exit(1)
}

const kb = (n) => (n / 1024).toFixed(1)
const over = chunks.filter((c) => c.raw > c.budgetKb * 1024)

console.log(
  `Bundle chunks (${chunks.length}), largest first — entry budget ${ENTRY_BUDGET_KB} kB, `
  + `every other chunk ${CHUNK_BUDGET_KB} kB raw:\n`,
)
for (const c of chunks) {
  const tag = c.isEntry ? '  <-- ENTRY' : c.allowance ? `  <-- allowed ${c.allowance.kb} kB` : ''
  const flag = c.raw > c.budgetKb * 1024 ? '  <-- OVER BUDGET' : ''
  console.log(`  ${kb(c.raw).padStart(8)} kB raw   ${kb(c.gzip).padStart(7)} kB gzip   ${c.file}${tag}${flag}`)
}

for (const [name, a] of Object.entries(ALLOWANCES)) {
  const c = chunks.find((x) => x.allowance?.name === name)
  if (c) console.log(`\n  allowance · ${name} (${kb(c.raw)} kB of ${a.kb} kB): ${a.why}`)
}

if (over.length) {
  const lines = over.map((c) =>
    `  ${c.file} is ${kb(c.raw)} kB, over its ${c.budgetKb} kB budget`
    + (c.isEntry ? ' (the entry chunk — every first paint downloads this)' : ''))
  console.error(
    `\ncheck-bundle: FAIL — ${over.length} chunk${over.length > 1 ? 's' : ''} over budget:\n`
    + lines.join('\n')
    + (over.some((c) => c.isEntry)
      ? '\n\nSomething is pulling a large module into the entry. Check for a static import'
        + '\nof a screen, a domain or a generated data table that should be lazy'
        + '\nin src/routes/index.tsx — see src/routes/FeatureScreenRoute.tsx for the pattern.'
      : '\n\nIf this chunk is meant to be this big, add it to ALLOWANCES in this file with'
        + '\na ceiling and a reason. Do not raise the shared budget to cover one chunk.'),
  )
  process.exit(1)
}

const e = chunks.find((c) => c.isEntry)
console.log(
  `\ncheck-bundle: OK — entry ${e.file} is ${kb(e.raw)} kB of ${ENTRY_BUDGET_KB} kB `
  + `(${kb(e.gzip)} kB gzip); ${chunks.length - 1} lazy chunks all within budget.`,
)
