import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/* The Phase 6 route sweep: every registry route, rendered, and read back.
 *
 *  One browser, one context per worker, one page per route. The context is
 *  reused because making one per route exhausts the renderer on a long walk
 *  (the same failure the November audit recorded); the page is not, because
 *  one page carrying a worker through seventy routes runs the renderer out of
 *  memory part-way and every route after the crash reads as broken.
 *
 *  The browser is relaunched when it dies, so one crash costs one route rather
 *  than the whole sweep. */

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

const BASE = process.env.SMOKE_BASE ?? 'http://localhost:4173'
const LANG = flag('--lang') === 'en' ? 'en' : 'ar'
const ROLE = flag('--role') ?? 'owner'
const WIDTH = Number(flag('--width') ?? 1280)
const HEIGHT = Number(flag('--height') ?? 800)
const LIMIT = Number(flag('--limit') ?? 0)
const OUT = flag('--json')
const THEME = flag('--theme') ?? 'light'
const WORKERS = Number(flag('--workers') ?? 2)

function loadRegistry() {
  const source = fs.readFileSync(path.join(APP, 'src/data/generated/master-registry.ts'), 'utf8')
  const open = source.indexOf('= [', source.indexOf('export const REGISTRY'))
  return JSON.parse(source.slice(open + 2, source.lastIndexOf(']') + 1))
}

const registry = loadRegistry()
const routes = [...new Map(registry.filter((e) => !e.route.includes(':')).map((e) => [e.route, e])).values()]
const selected = LIMIT ? routes.slice(0, LIMIT) : routes

const { chromium } = await import('playwright')
let browser = null
async function liveBrowser() {
  if (browser && browser.isConnected()) return browser
  if (browser) await browser.close().catch(() => {})
  browser = await chromium.launch({
    channel: 'chromium',
    args: ['--disable-crash-reporter', '--disable-breakpad', '--disk-cache-size=1', '--disable-dev-shm-usage'],
  })
  return browser
}

const results = []

async function sweep(entry) {
  const record = {
    route: entry.route,
    category: entry.category,
    headings: [],
    consoleErrors: [],
    pageErrors: [],
    badResponses: [],
    failedRequests: [],
    overflow: false,
    leaks: [],
    misses: [],
    error: null,
  }
  let context = null
  let page = null
  try {
    const b = await liveBrowser()
    context = await b.newContext({
      viewport: { width: WIDTH, height: HEIGHT },
      serviceWorkers: 'block',
    })
    await context.addInitScript(([role, lang, theme]) => {
      window.localStorage.setItem('salis-role', role)
      window.localStorage.setItem('salis-lang', lang)
      window.localStorage.setItem('salis-theme', theme)
      window.__salisI18nMisses = new Set()
    }, [ROLE, LANG, THEME])
    page = await context.newPage()
    const consoleErrors = []
    const pageErrors = []
    const badResponses = []
    const failedRequests = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 300))
    })
    page.on('pageerror', (err) => pageErrors.push(String(err.message).slice(0, 300)))
    page.on('response', (res) => {
      const url = res.url()
      if (!url.startsWith(BASE)) return
      if (res.status() >= 400) badResponses.push(res.status() + ' ' + url.slice(url.length - 120))
    })
    page.on('requestfailed', (req) => {
      const url = req.url()
      if (!url.startsWith(BASE)) return
      failedRequests.push((req.failure()?.errorText ?? '') + ' ' + url.slice(url.length - 120))
    })
    await page.goto(BASE + entry.route, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch((e) => {
      record.error = 'goto: ' + String(e.message).slice(0, 160)
    })
    await page.waitForFunction(() => !document.querySelector('[data-route-loader]'), null, { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(350)
    const seen = await page.evaluate((lang) => {
      const LATIN = /[A-Za-z]{2,}/
      const ARABIC = /[\u0600-\u06FF]/
      const EXEMPT =
        lang === 'en'
          ? '[translate="no"],[lang="ar"],code,kbd,pre'
          : '[translate="no"],[lang="en"],code,kbd,pre'
      const FOREIGN = lang === 'en' ? ARABIC : LATIN
      const OWN = lang === 'en' ? LATIN : ARABIC
      const visible = (el) => {
        if (el.closest('.sr-only')) return true
        if (!el.getClientRects().length) return false
        const cs = getComputedStyle(el)
        return cs.visibility !== 'hidden' && cs.display !== 'none'
      }
      const headings = []
      for (const el of document.querySelectorAll('h1, h2')) {
        const text = (el.innerText || '').replace(/\s+/g, ' ').trim()
        if (text) headings.push(text.slice(0, 120))
      }
      const leaks = []
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      for (let node; (node = walker.nextNode()); ) {
        const text = node.nodeValue.replace(/\s+/g, ' ').trim()
        const el = node.parentElement
        if (!el || !FOREIGN.test(text) || OWN.test(text)) continue
        if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName) || el.closest(EXEMPT) || !visible(el)) continue
        leaks.push({ kind: 'text', text: text.slice(0, 160) })
      }
      for (const attr of ['placeholder', 'aria-label', 'title', 'alt']) {
        for (const el of document.body.querySelectorAll('[' + attr + ']')) {
          const text = el.getAttribute(attr).trim()
          if (!FOREIGN.test(text) || OWN.test(text) || el.closest(EXEMPT)) continue
          leaks.push({ kind: attr, text: text.slice(0, 160) })
        }
      }
      const overflow =
        document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
      return { headings, leaks, overflow, misses: [...(window.__salisI18nMisses ?? [])] }
    }, LANG)
    record.headings = seen.headings
    record.overflow = seen.overflow
    record.leaks = seen.leaks
    record.misses = seen.misses.filter((m) => !/[\u0600-\u06FF]/.test(m)).sort()
    record.consoleErrors = [...new Set(consoleErrors)].slice(0, 10)
    record.pageErrors = [...new Set(pageErrors)].slice(0, 10)
    record.badResponses = [...new Set(badResponses)].slice(0, 10)
    record.failedRequests = [...new Set(failedRequests)].slice(0, 10)
  } catch (err) {
    record.error = String(err.message ?? err).slice(0, 200)
  } finally {
    await page?.close().catch(() => {})
    await context?.close().catch(() => {})
  }
  return record
}

let next = 0
await Promise.all(
  Array.from({ length: WORKERS }, async () => {
    while (next < selected.length) {
      const entry = selected[next++]
      results.push(await sweep(entry))
    }
  }),
)
if (browser) await browser.close().catch(() => {})
results.sort((a, b) => a.route.localeCompare(b.route))
if (OUT) fs.writeFileSync(OUT, JSON.stringify(results, null, 1))

const bad = results.filter((r) => r.leaks.length || r.misses.length || r.error || r.overflow)
console.log('Route sweep — ' + LANG + ' mode, ' + WIDTH + 'px, role ' + ROLE + ', theme ' + THEME)
console.log('  routes swept       : ' + results.length)
console.log('  routes with issues : ' + bad.length)
console.log('  console errors     : ' + new Set(results.flatMap((r) => r.consoleErrors)).size + ' unique')
console.log('  page errors        : ' + new Set(results.flatMap((r) => r.pageErrors)).size + ' unique')
console.log('  4xx/5xx responses  : ' + new Set(results.flatMap((r) => r.badResponses)).size + ' unique')
console.log('  horizontal overflow : ' + results.filter((r) => r.overflow).length + ' routes')
console.log('  language leaks     : ' + new Set(results.flatMap((r) => r.leaks.map((l) => l.kind + ':' + l.text))).size + ' unique')
console.log('  untranslated keys  : ' + new Set(results.flatMap((r) => r.misses)).size + ' unique')
if (bad.length) {
  console.log('')
  for (const r of bad.slice(0, 40)) {
    console.log('  ' + r.route)
    if (r.error) console.log('      error: ' + r.error)
    if (r.overflow) console.log('      horizontal overflow')
    for (const e of r.consoleErrors.slice(0, 3)) console.log('      console: ' + e)
    for (const e of r.pageErrors.slice(0, 3)) console.log('      pageerror: ' + e)
    for (const e of r.badResponses.slice(0, 3)) console.log('      http: ' + e)
    for (const l of r.leaks.slice(0, 6)) console.log('      ' + l.kind + ': ' + JSON.stringify(l.text))
    for (const m of r.misses.slice(0, 4)) console.log('      t(): ' + JSON.stringify(m))
  }
}
