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
// REFERENCE_ONLY routes (the screen index and the component gallery, which
// list component identifiers) are measured but never fail the run.
//
//   npm run build && npx vite preview --port 4173 &
//   node scripts/audit-arabic.mjs            # report; exit 1 on any product gap
//   node scripts/audit-arabic.mjs --json out.json
//   node scripts/audit-arabic.mjs --only /customer   # routes containing the text
//   node scripts/audit-arabic.mjs --mobile            # 390px: the card layouts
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
const routes = [...new Map(registry.filter((e) => !e.route.includes(':')).map((e) => [e.route, e])).values()]
  .filter((e) => !onlyText || e.route.includes(onlyText))

const browser = await launchBrowser()
const results = []

async function audit(page, entry) {
  await page.goto(BASE + entry.route, { waitUntil: 'networkidle' }).catch(() => {})
  await page.waitForTimeout(200)
  const found = await page.evaluate(() => {
    const LATIN = /[A-Za-z]{2,}/
    const ARABIC = /[؀-ۿ]/
    const EXEMPT = '[translate="no"],code,kbd,pre'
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
  results.push({
    route: entry.route,
    category: entry.category,
    misses: found.misses.filter((m) => !/[\u0600-\u06FF]/.test(m)).filter(keep).sort(),
    leaks: [...leaks.values()],
  })
}

const WORKERS = 6
let next = 0
/* A renderer that crashes takes its page with it, and every route the worker
 * sends to that page afterwards fails with "Page crashed" — one crash on CI
 * read as a hundred-odd untranslated routes. So a crashed page is replaced
 * with a fresh context and the route tried once more; a route that crashes
 * the renderer twice is reported as the error it is. */
const openPage = async () => {
  const context = await newContext(browser, {
    viewport: MOBILE ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  })
  await context.addInitScript((role) => {
    window.localStorage.setItem('salis-role', role)
    window.localStorage.setItem('salis-lang', 'ar')
    window.__salisI18nMisses = new Set()
  }, ROLE)
  const page = await context.newPage()
  const state = { context, page, crashed: false }
  page.on('crash', () => {
    state.crashed = true
  })
  return state
}
await Promise.all(
  Array.from({ length: WORKERS }, async () => {
    let tab = await openPage()
    while (next < routes.length) {
      const entry = routes[next++]
      for (let attempt = 1; ; attempt++) {
        try {
          await audit(tab.page, entry)
          break
        } catch (err) {
          const crashed = tab.crashed || tab.page.isClosed()
          if (crashed) {
            await tab.context.close().catch(() => {})
            tab = await openPage()
          }
          if (crashed && attempt === 1) continue
          results.push({ route: entry.route, category: entry.category, error: String(err.message ?? err), misses: [], leaks: [] })
          break
        }
      }
    }
    await tab.context.close()
  })
)
await browser.close()
results.sort((a, b) => a.route.localeCompare(b.route))

const gated = (r) => r.category !== 'REFERENCE_ONLY'
const failing = results.filter((r) => gated(r) && (r.misses.length || r.leaks.length || r.error))
const uniq = (rows, pick) => new Set(rows.flatMap(pick)).size

const out = flag('--json')
if (out) fs.writeFileSync(out, JSON.stringify(results, null, 1))

console.log(`Arabic runtime audit — ${MOBILE ? '390px' : '1440px'}, role ${ROLE}\n`)
console.log(`  routes rendered      : ${results.length} (${results.filter(gated).length} product)`)
console.log(`  product routes clean : ${results.filter(gated).length - failing.length}`)
console.log(`  untranslated t() keys: ${uniq(results.filter(gated), (r) => r.misses)} unique`)
console.log(`  English in the DOM   : ${uniq(results.filter(gated), (r) => r.leaks.map((l) => l.kind + ':' + l.text))} unique`)

if (!failing.length) {
  console.log('\n  OK — every product route renders fully in Arabic.')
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
console.log(`\n  ${failing.length} product route(s) still show English in Arabic mode.`)
process.exit(1)
