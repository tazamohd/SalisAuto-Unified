import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined }
const BASE = process.env.SMOKE_BASE ?? 'http://localhost:4173'
const LANG = flag('--lang') === 'en' ? 'en' : 'ar'
const ROLE = flag('--role') ?? 'owner'
const WIDTH = Number(flag('--width') ?? 1280)
const ONLY = flag('--only')

const source = fs.readFileSync(path.join(APP, 'src/data/generated/master-registry.ts'), 'utf8')
const open = source.indexOf('= [', source.indexOf('export const REGISTRY'))
const registry = JSON.parse(source.slice(open + 2, source.lastIndexOf(']') + 1))
let routes = [...new Map(registry.filter((e) => !e.route.includes(':')).map((e) => [e.route, e])).values()]
if (ONLY) routes = routes.filter((e) => ONLY.split(',').some((part) => e.route.includes(part)))

const { chromium } = await import('playwright')
const browser = await chromium.launch({ channel: 'chromium', args: ['--disable-crash-reporter', '--disable-breakpad', '--disk-cache-size=1'] })
for (const entry of routes) {
  const context = await browser.newContext({ viewport: { width: WIDTH, height: 1000 }, serviceWorkers: 'block' })
  await context.addInitScript(([role, lang]) => {
    window.localStorage.setItem('salis-role', role)
    window.localStorage.setItem('salis-lang', lang)
  }, [ROLE, LANG])
  const page = await context.newPage()
  const errs = []
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)) })
  page.on('pageerror', (e) => errs.push('pageerror: ' + String(e.message).slice(0, 160)))
  await page.goto(BASE + entry.route, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {})
  await page.waitForTimeout(2500)
  const h1 = await page.locator('h1').first().innerText().catch(() => '(no h1)')
  console.log(entry.route + ' @' + WIDTH + 'px  h1=' + JSON.stringify(h1.replace(/\s+/g, ' ').trim().slice(0, 60)) + '  errors=' + errs.length)
  for (const e of errs.slice(0, 3)) console.log('    ' + e)
  await context.close()
}
await browser.close()
