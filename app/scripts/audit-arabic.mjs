// Runtime Arabic audit: every registry route, rendered in Arabic, read back.
//
// `check-i18n` proves every *literal* `t('…')` key has Arabic. It cannot see
// the ~1000 call sites that pass a variable, and it cannot see English that
// never goes through `t()` at all — a hardcoded `aria-label`, a table cell, a
// date formatted with `en-US`. Both render English on an Arabic page and both
// fail silently. This script asks the only question that catches them: with
// the app in Arabic, what English is actually on screen?
//
// For each route it reports two lists:
//
//   misses  — strings that reached `t()` and had no Arabic entry. The fix is a
//             dictionary line — `src/data/ar-supplement.ts` for a key passed by
//             variable, `src/data/ar-overrides.ts` for a literal. Collected through
//             the `__salisI18nMisses` hook in PreferencesProvider.
//   leaks   — Latin text in the rendered DOM (text nodes and the placeholder,
//             aria-label, title and alt attributes) that is none of the
//             exemptions below. The fix is at the render site.
//
// Exempt, because translating them would be wrong rather than incomplete:
//   - text that already contains Arabic (an embedded acronym: "مهام CRM");
//   - anything inside `translate="no"`, <code>, <kbd> or <pre> — identifiers
//     and literal code. Deliberately NOT `dir="ltr"`: dates used to sit in
//     LTR spans formatted `en-US`, and exempting the span hid the English;
//   - brand and product names, demo record data (people, vehicles, companies,
//     catalogue parts) and data shapes (codes, amounts, emails, readings), as
//     defined once in `scripts/lib/arabic-exempt.mjs` for this audit and
//     `check-i18n` alike.
//
// Every registry route gates the run, reference galleries included: their
// identifiers render inside `translate="no"` or <code>, their demo rows
// through the same dictionaries as product copy (Sprint 3, PR-10), so a
// gallery showing English fails like any other route.
//
//   npm run build && npx vite preview --port 4173 &
//   node scripts/audit-arabic.mjs            # report; exit 1 on any product gap
//   node scripts/audit-arabic.mjs --json out.json
//   node scripts/audit-arabic.mjs --only /customer   # routes containing the text
//   node scripts/audit-arabic.mjs --mobile            # 390px: the card layouts (default 1280px)
//   node scripts/audit-arabic.mjs --role technician  # another role's view
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BASE, launchBrowser, newContext } from './lib/browser.mjs'
import { isExempt } from './lib/arabic-exempt.mjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

function loadRegistry() {
  const source = fs.readFileSync(path.join(APP, 'src/data/generated/master-registry.ts'), 'utf8')
  const open = source.indexOf('= [', source.indexOf('export const REGISTRY'))
  return JSON.parse(source.slice(open + 2, source.lastIndexOf(']') + 1))
}

const registry = loadRegistry()
const onlyText = flag('--only')
const MOBILE = args.includes('--mobile')
const ROLE = flag('--role') ?? 'owner'
const routes = [...new Map(registry.filter((e) => !e.route.includes(':') || e.sampleRoute).map((e) => [e.route, e])).values()]
  .filter((e) => !onlyText || e.route.includes(onlyText))

let browser = await launchBrowser()
const results = []

/** A crash can take the whole browser process with it, not only a renderer:
 *  then every context is gone and a new one cannot be opened. The six workers
 *  share one relaunch, so a dead browser is replaced once, not six times. */
let relaunching = null
async function liveBrowser() {
  if (browser.isConnected()) return browser
  relaunching ??= (async () => {
    await browser.close().catch(() => {})
    browser = await launchBrowser()
    relaunching = null
  })()
  await relaunching
  return browser
}

async function audit(page, entry) {
  await page.goto(BASE + (entry.sampleRoute ?? entry.route), { waitUntil: 'networkidle' }).catch(() => {})
  // A fresh page fetches its route's chunk cold. Until it lands the route
  // shows only the Suspense loader, so auditing then would pass the route on
  // a spinner; wait for the screen itself.
  await page.waitForFunction(() => !document.querySelector('[data-route-loader]'), null, { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(200)
  const found = await page.evaluate(() => {
    const LATIN = /[A-Za-z]{2,}/
    const ARABIC = /[؀-ۿ]/
    // `[lang="en"]`: the Workshop Flow design pairs every Arabic label with
    // its English under it (master §3). That line is English on purpose and
    // declares itself so; it is not a translation gap.
    const EXEMPT = '[translate="no"],[lang="en"],code,kbd,pre'
    const visible = (el) => {
      if (el.closest('.sr-only')) return true
      if (!el.getClientRects().length) return false
      const cs = getComputedStyle(el)
      return cs.visibility !== 'hidden' && cs.display !== 'none'
    }
    const leaks = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node; (node = walker.nextNode()); ) {
      const text = node.nodeValue.replace(/\s+/g, ' ').trim()
      const el = node.parentElement
      if (!el || !LATIN.test(text) || ARABIC.test(text)) continue
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName) || el.closest(EXEMPT) || !visible(el)) continue
      leaks.push({ kind: 'text', text })
    }
    for (const attr of ['placeholder', 'aria-label', 'title', 'alt']) {
      for (const el of document.body.querySelectorAll(`[${attr}]`)) {
        const text = el.getAttribute(attr).trim()
        if (!LATIN.test(text) || ARABIC.test(text) || el.closest(EXEMPT)) continue
        leaks.push({ kind: attr, text })
      }
    }
    return { leaks, misses: [...(window.__salisI18nMisses ?? [])] }
  })
  const keep = (text) => !isExempt(text)
  const leaks = new Map()
  for (const l of found.leaks) if (keep(l.text)) leaks.set(l.kind + '\u0000' + l.text, l)
  return {
    route: entry.route,
    category: entry.category,
    misses: found.misses.filter((m) => !/[\u0600-\u06FF]/.test(m)).filter(keep).sort(),
    leaks: [...leaks.values()],
  }
}

const WORKERS = 6

/** A renderer crash or a lazy chunk that failed to load says nothing about
 *  the route's Arabic: the first is the runner running short of memory, the
 *  second is the preview server under six parallel workers. Either gets one
 *  more attempt on a fresh page; a route that fails the same way twice is
 *  reported, never dropped. */
const TRANSIENT = /Page crashed|Target crashed|Target page, context or browser has been closed|Failed to fetch dynamically imported module/

/** Each route gets its own page. One page used to carry a worker through
 *  seventy-odd routes, and on a two-core CI runner its renderer ran out of
 *  memory part-way: every route after the crash then failed against the dead
 *  page, which read as 160 routes "still showing English" and hid the one
 *  route that actually crashed. */
async function openContext() {
  const context = await newContext(await liveBrowser(), {
    viewport: MOBILE ? { width: 390, height: 844 } : { width: 1280, height: 800 },
  })
  await context.addInitScript((role) => {
    window.localStorage.setItem('salis-role', role)
    window.localStorage.setItem('salis-lang', 'ar')
    window.__salisI18nMisses = new Set()
  }, ROLE)
  return context
}

/** After a crash nothing in the old context is trusted: it is closed and the
 *  retry starts from a new one — on a new browser if the old one died. */
async function recycle(state) {
  await state.context?.close().catch(() => {})
  state.context = null
}

async function auditFresh(state, entry) {
  let lastError = null
  for (let attempt = 0; attempt < 2; attempt++) {
    let page = null
    let crashed = false
    try {
      state.context ??= await openContext()
      page = await state.context.newPage()
      page.on('crash', () => { crashed = true })
      const record = await audit(page, entry)
      const transientLeak = record.leaks.some((l) => TRANSIENT.test(l.text))
      if ((!crashed && !transientLeak) || attempt === 1) {
        results.push(record)
        return
      }
      lastError = null
      if (crashed) await recycle(state)
    } catch (err) {
      lastError = String(err.message ?? err)
      if ((!crashed && !TRANSIENT.test(lastError)) || attempt === 1) break
      await recycle(state)
    } finally {
      await page?.close().catch(() => {})
    }
  }
  if (lastError) {
    results.push({ route: entry.route, category: entry.category, error: lastError, misses: [], leaks: [] })
  }
}

let next = 0
await Promise.all(
  Array.from({ length: WORKERS }, async () => {
    const state = { context: null }
    while (next < routes.length) {
      await auditFresh(state, routes[next++])
    }
    await state.context?.close().catch(() => {})
  })
)
await browser.close()
results.sort((a, b) => a.route.localeCompare(b.route))

const failing = results.filter((r) => r.misses.length || r.leaks.length || r.error)
const uniq = (rows, pick) => new Set(rows.flatMap(pick)).size

const out = flag('--json')
if (out) fs.writeFileSync(out, JSON.stringify(results, null, 1))

console.log(`Arabic runtime audit — ${MOBILE ? '390px' : '1280px'}, role ${ROLE}\n`)
console.log(`  routes rendered      : ${results.length}`)
console.log(`  routes clean         : ${results.length - failing.length}`)
console.log(`  untranslated t() keys: ${uniq(results, (r) => r.misses)} unique`)
console.log(`  English in the DOM   : ${uniq(results, (r) => r.leaks.map((l) => l.kind + ':' + l.text))} unique`)

if (!failing.length) {
  console.log('\n  OK — every route renders fully in Arabic.')
  process.exit(0)
}
if (!args.includes('--quiet')) {
  for (const r of failing) {
    console.log(`\n  ${r.route}`)
    if (r.error) console.log(`      error: ${r.error}`)
    for (const m of r.misses) console.log(`      t()  ${JSON.stringify(m)}`)
    for (const l of r.leaks) console.log(`      ${l.kind.padEnd(10)} ${JSON.stringify(l.text)}`)
  }
}
console.log(`\n  ${failing.length} route(s) still show English in Arabic mode.`)
process.exit(1)
