import { chromium } from '../app/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'https://www.salisauto.app'
const args = Object.fromEntries(process.argv.slice(2).map((arg) => {
  const [key, value = 'true'] = arg.replace(/^--/, '').split('=')
  return [key, value]
}))
const start = Number(args.start ?? 0)
const limit = Number(args.limit ?? 25)
const mode = args.mode ?? 'sidebar'
const outDir = path.resolve('qa-reports')
fs.mkdirSync(outDir, { recursive: true })
const stamp = Date.now()
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const clean = (value = '') => value.replace(/\s+/g, ' ').trim()
const snippet = (value = '', length = 5000) => clean(value).slice(0, length)
const now = () => new Date().toISOString()

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
  ignoreHTTPSErrors: false,
})
await context.addInitScript(() => {
  localStorage.setItem('salis-lang', 'en')
  window.print = () => { window.__qaPrintCalled = true }
})
const page = await context.newPage()
page.setDefaultTimeout(5000)
let currentReport = null
const blockedRequests = []
page.on('pageerror', (error) => currentReport?.errors.push({ type: 'pageerror', message: error.message }))
page.on('console', (message) => {
  if (message.type() === 'error') currentReport?.errors.push({ type: 'console', message: message.text().slice(0, 1000) })
})
page.on('requestfailed', (request) => {
  const failure = request.failure()?.errorText ?? ''
  if (!failure.includes('ERR_ABORTED')) currentReport?.errors.push({ type: 'requestfailed', url: request.url(), failure })
})
page.on('dialog', async (dialog) => {
  currentReport?.interactions.push({ kind: 'native-dialog', dialogType: dialog.type(), message: dialog.message(), at: now() })
  if (dialog.type() === 'beforeunload') await dialog.accept().catch(() => {})
  else await dialog.dismiss().catch(() => {})
})
page.on('download', async (download) => {
  const fileName = download.suggestedFilename()
  const target = path.join(outDir, 'downloads', `${stamp}-${fileName}`)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  await download.saveAs(target).catch(() => {})
  currentReport?.interactions.push({ kind: 'download', fileName, saved: fs.existsSync(target), bytes: fs.existsSync(target) ? fs.statSync(target).size : 0 })
})

await context.route('**/*', async (route) => {
  const request = route.request()
  const url = new URL(request.url())
  const salisHost = url.hostname === 'salisauto.app' || url.hostname.endsWith('.salisauto.app')
  if (request.method() !== 'GET' && !salisHost) {
    blockedRequests.push({ method: request.method(), url: request.url(), reason: 'External non-GET blocked during QA' })
    await route.abort()
    return
  }
  await route.continue()
})

async function visibleText() {
  return snippet(await page.locator('main').innerText().catch(() => ''), 12000)
}

async function settle() {
  await page.waitForLoadState('domcontentloaded').catch(() => {})
  await sleep(350)
}

async function closeDialog() {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const dialog = page.getByRole('dialog').last()
    if (!await dialog.isVisible().catch(() => false)) return true
    const cancel = dialog.getByRole('button', { name: /^(Cancel|Close|Dismiss|Not now|Discard|Leave|Yes)$/i }).last()
    if (await cancel.isVisible().catch(() => false)) await cancel.click({ timeout: 800, force: true }).catch(() => {})
    await page.keyboard.press('Escape').catch(() => {})
    await sleep(100)
  }
  return !await page.getByRole('dialog').last().isVisible().catch(() => false)
}

async function describeControls(root, includeFields = true) {
  return root.evaluate((container, include) => {
    const clean = (s = '') => s.replace(/\s+/g, ' ').trim()
    const labelFor = (el) => clean(el.getAttribute('aria-label') || el.getAttribute('title') || el.labels?.[0]?.textContent || el.textContent || el.getAttribute('placeholder') || el.getAttribute('name') || '')
    const selector = 'a[href], button, [role="tab"], [role="switch"], [role="menuitem"]' + (include ? ', input, textarea, select, [contenteditable="true"], canvas, form' : '')
    return Array.from(container.querySelectorAll(selector)).map((el, index) => ({
      index,
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute('type') || '',
      role: el.getAttribute('role') || '',
      label: labelFor(el).slice(0, 300),
      href: el.getAttribute('href') || '',
      disabled: Boolean(el.disabled) || el.getAttribute('aria-disabled') === 'true',
      visible: Boolean(el.getBoundingClientRect().width && el.getBoundingClientRect().height),
      required: Boolean(el.required) || el.getAttribute('aria-required') === 'true',
      value: el.tagName === 'INPUT' && el.type === 'password' ? '[redacted]' : (el.value ?? ''),
      checked: el.checked ?? el.getAttribute('aria-checked') ?? undefined,
      selected: el.getAttribute('aria-selected') ?? undefined,
      options: el.tagName === 'SELECT' ? Array.from(el.options).map((o) => ({ value: o.value, label: clean(o.textContent) })).slice(0, 250) : undefined,
    }))
  }, includeFields)
}

async function fillFields(root, report) {
  const fields = root.locator('input, textarea, select, [contenteditable="true"]')
  const count = await fields.count()
  const filled = []
  for (let i = 0; i < count; i += 1) {
    const field = fields.nth(i)
    if (!await field.isVisible().catch(() => false) || !await field.isEnabled().catch(() => false)) continue
    const meta = await field.evaluate((el) => ({
      tag: el.tagName.toLowerCase(), type: el.type || '', name: el.name || '', id: el.id || '',
      label: el.getAttribute('aria-label') || el.labels?.[0]?.textContent || el.placeholder || el.name || '',
      accept: el.getAttribute('accept') || '', min: el.getAttribute('min') || '',
    }))
    const key = `${meta.name} ${meta.id} ${meta.label}`.toLowerCase()
    try {
      if (meta.tag === 'select') {
        const options = await field.locator('option').evaluateAll((opts) => opts.map((o) => ({ value: o.value, label: o.textContent.trim(), disabled: o.disabled })))
        const preferred = options.find((o) => /toyota|maintenance|medium|owner|email|riyadh|independent/i.test(`${o.value} ${o.label}`) && !o.disabled)
          || options.find((o) => o.value && !o.disabled)
          || options.find((o) => !o.disabled)
        if (preferred) await field.selectOption(preferred.value)
        filled.push({ ...meta, action: 'select', selected: preferred })
      } else if (meta.type === 'checkbox') {
        await field.check()
        filled.push({ ...meta, action: 'check' })
      } else if (meta.type === 'radio') {
        if (!await field.isChecked()) await field.check()
        filled.push({ ...meta, action: 'radio' })
      } else if (meta.type === 'file') {
        const isImage = /image|png|jpe?g/i.test(meta.accept)
        const fileName = isImage ? 'qa-image.png' : 'qa-upload.txt'
        const target = path.join(outDir, fileName)
        if (isImage && !fs.existsSync(target)) fs.writeFileSync(target, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'))
        if (!isImage && !fs.existsSync(target)) fs.writeFileSync(target, 'SALIS AUTO QA demo upload\n')
        await field.setInputFiles(target)
        filled.push({ ...meta, action: 'upload', fileName })
      } else if (meta.tag === 'textarea' || meta.tag !== 'input' && meta.type !== 'button') {
        const value = /message|notes|issue|comment|description/.test(key)
          ? 'QA audit demo submission. This is test data and may be discarded.'
          : 'QA Audit demo text'
        await field.fill(value)
        filled.push({ ...meta, action: 'fill', value })
      } else if (!['hidden', 'submit', 'button', 'reset'].includes(meta.type)) {
        let value = 'QA Audit'
        if (meta.type === 'email' || /email/.test(key)) value = `qa.audit.${stamp}@example.com`
        else if (meta.type === 'password' || /password/.test(key)) value = 'QA-Demo-2026!'
        else if (meta.type === 'tel' || /phone|mobile/.test(key)) value = '+966500000000'
        else if (meta.type === 'date') value = '2026-12-01'
        else if (meta.type === 'time') value = '10:00'
        else if (meta.type === 'url') value = 'https://example.com'
        else if (meta.type === 'number' || /odometer|mileage|amount|price|qty|quantity|year|branches|technicians|hours/.test(key)) value = /year/.test(key) ? '2026' : /odometer|mileage/.test(key) ? '48100' : (meta.min || '10')
        else if (/plate/.test(key)) value = `QA ${String(stamp).slice(-6)}`
        else if (/vin/.test(key)) value = 'JTNBE46K273012845'
        else if (/customer|fullname|full name|name/.test(key)) value = `QA Audit ${stamp}`
        else if (/search|phone number or license/.test(key)) value = 'Ahmed'
        await field.fill(value)
        filled.push({ ...meta, action: 'fill', value: meta.type === 'password' ? '[redacted]' : value })
      }
    } catch (error) {
      filled.push({ ...meta, action: 'fill-failed', error: error.message.slice(0, 500) })
    }
  }
  const canvases = root.locator('canvas')
  for (let i = 0; i < await canvases.count(); i += 1) {
    const canvas = canvases.nth(i)
    if (!await canvas.isVisible().catch(() => false)) continue
    const box = await canvas.boundingBox()
    if (box) {
      await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.55)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.45, { steps: 8 })
      await page.mouse.up()
      filled.push({ tag: 'canvas', action: 'signature-drawn' })
    }
  }
  report.filled = filled
  return filled
}

async function submitRoot(root, report, allowEmptyProbe = true) {
  const submit = root.locator('button[type="submit"], input[type="submit"], button').filter({ hasText: /Submit|Save|Create|Add|Register|Send|Log call|Sign In|New Job Card|Book|Raise|Assign|Release|Complete|Request|Post|Receive|Issue|Invite|Run|Generate|Convert|Apply/i }).last()
  if (!await submit.isVisible().catch(() => false)) {
    report.submit = { result: 'no-visible-submit' }
    return
  }
  report.submitLabel = clean(await submit.innerText().catch(() => ''))
  if (allowEmptyProbe) {
    await submit.click({ timeout: 2500 }).catch((error) => { report.emptyProbeError = error.message.slice(0, 300) })
    await sleep(200)
    report.emptyValidation = await root.locator('[role="alert"], [aria-invalid="true"], .error, [data-error]').allTextContents().catch(() => [])
  }
  await fillFields(root, report)
  const before = await visibleText()
  await submit.click({ timeout: 2500 }).catch((error) => { report.submitError = error.message.slice(0, 500) })
  await sleep(450)
  report.after = {
    url: page.url(),
    alerts: await page.locator('[role="alert"]').allTextContents().catch(() => []),
    dialogVisible: await page.getByRole('dialog').isVisible().catch(() => false),
    changed: before !== await visibleText(),
    text: await visibleText(),
  }
}

async function auditDialog(report) {
  const dialog = page.getByRole('dialog').last()
  if (!await dialog.isVisible().catch(() => false)) return null
  const dialogReport = {
    title: clean(await dialog.getAttribute('aria-label') || await dialog.locator('h1,h2,h3').first().textContent().catch(() => '')),
    text: snippet(await dialog.innerText(), 8000),
    controls: await describeControls(dialog),
  }
  await submitRoot(dialog, dialogReport, true)
  report.dialogs.push(dialogReport)
  await closeDialog()
  if (await page.getByRole('dialog').last().isVisible().catch(() => false)) {
    await page.goto(`${BASE}${report.route}`, { waitUntil: 'domcontentloaded' })
    await settle()
  }
  return dialogReport
}

async function signIn() {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await sleep(500)
  const english = page.getByRole('button', { name: 'English', exact: true })
  if (await english.isVisible().catch(() => false)) await english.click()
  const owner = page.getByRole('button', { name: /Owner \/ CEO.*Abdullah Al-Salis/ })
  await owner.click()
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await page.waitForURL(/\/dashboard/, { timeout: 15000 })
  await page.waitForFunction(() => document.querySelectorAll('nav[aria-label="Main navigation"] a[href]').length >= 90, null, { timeout: 15000 })
  await sleep(700)
}

await signIn()
let routes = await page.locator('nav[aria-label="Main navigation"] a[href]').evaluateAll((links) => links.map((a) => ({
  label: a.textContent.replace(/\s+/g, ' ').trim(), path: new URL(a.href).pathname + new URL(a.href).search,
})))
if (mode === 'extra') {
  routes = JSON.parse(fs.readFileSync(path.join(outDir, 'extra-routes.json'), 'utf8'))
}
const selected = routes.slice(start, start + limit)
const results = []
const extraRoutes = new Map()

for (let routeIndex = 0; routeIndex < selected.length; routeIndex += 1) {
  const route = selected[routeIndex]
  const report = currentReport = {
    route: route.path, label: route.label, startedAt: now(), status: 'running', interactions: [], forms: [], dialogs: [], errors: [], discovered: [], tabStates: [],
  }
  results.push(report)
  console.log(`[${start + routeIndex + 1}/${routes.length}] ${route.path}`)
  try {
    await page.goto(`${BASE}${route.path}`, { waitUntil: 'domcontentloaded', timeout: 20000 })
    await settle()
    report.url = page.url()
    report.title = await page.title()
    report.h1 = clean(await page.locator('main h1').first().textContent().catch(() => ''))
    report.text = await visibleText()
    report.controls = await describeControls(page.locator('main'))
    report.apiBlocked = /no API|needs the live API|needs the API|no data source yet|VITE_API_URL|not connected yet|external service this deployment does not have/i.test(report.text)

    // Every internal main link is queued as a reachable subpage; external links are recorded but never opened.
    const links = await page.locator('main a[href]').evaluateAll((anchors) => anchors.map((a) => ({ text: a.textContent.replace(/\s+/g, ' ').trim(), href: a.href })))
    report.links = links
    for (const link of links) {
      const url = new URL(link.href)
      if (url.origin === BASE) {
        const key = url.pathname + url.search
        report.discovered.push(key)
        if (!routes.some((r) => r.path === key)) extraRoutes.set(key, { label: link.text, path: key })
      }
    }

    // Visit every tab state and capture its content and newly exposed controls.
    const tabs = page.locator('main [role="tab"]')
    const tabCount = await tabs.count()
    for (let i = 0; i < tabCount; i += 1) {
      const tab = tabs.nth(i)
      const label = clean(await tab.textContent().catch(() => ''))
      if (!await tab.isVisible().catch(() => false)) continue
      await tab.click({ timeout: 2000 }).catch(() => {})
      await sleep(180)
      report.tabStates.push({ index: i, label, selected: await tab.getAttribute('aria-selected'), text: await visibleText(), controls: await describeControls(page.locator('main')) })
    }

    // Click each uniquely identified visible main button. Dynamic states are re-scanned after every action.
    const seenButtons = new Set()
    for (let step = 0; step < 60; step += 1) {
      if (page.url() !== `${BASE}${route.path}` && new URL(page.url()).pathname !== new URL(`${BASE}${route.path}`).pathname) {
        await page.goto(`${BASE}${route.path}`, { waitUntil: 'domcontentloaded' })
        await settle()
      }
      await closeDialog()
      const buttons = page.locator('main button:visible')
      const count = await buttons.count()
      let chosen = null
      let chosenIndex = -1
      for (let i = 0; i < count; i += 1) {
        const button = buttons.nth(i)
        const meta = await button.evaluate((el) => ({ label: (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim(), type: el.type || '', disabled: el.disabled || el.getAttribute('aria-disabled') === 'true' }))
        const key = `${meta.label}|${meta.type}`
        if (!seenButtons.has(key)) { chosen = button; chosenIndex = i; chosen.meta = meta; seenButtons.add(key); break }
      }
      if (!chosen) break
      const interaction = { kind: 'button', index: chosenIndex, ...chosen.meta, beforeUrl: page.url() }
      report.interactions.push(interaction)
      if (chosen.meta.disabled) { interaction.result = 'disabled'; continue }
      if (chosen.meta.type === 'submit' || /^(Submit|Save|Register|Send|Sign In)/i.test(chosen.meta.label)) { interaction.result = 'covered-in-form-pass'; continue }
      await chosen.click({ timeout: 2500 }).catch((error) => { interaction.error = error.message.slice(0, 500) })
      await sleep(250)
      interaction.afterUrl = page.url()
      interaction.printCalled = await page.evaluate(() => Boolean(window.__qaPrintCalled)).catch(() => false)
      interaction.alerts = await page.locator('[role="alert"]').allTextContents().catch(() => [])
      interaction.dialogVisible = await page.getByRole('dialog').isVisible().catch(() => false)
      interaction.changedText = (await visibleText()).slice(0, 800)
      if (interaction.dialogVisible) await auditDialog(report)
      if (interaction.afterUrl !== interaction.beforeUrl) {
        const url = new URL(interaction.afterUrl)
        if (url.origin === BASE) {
          const key = url.pathname + url.search
          report.discovered.push(key)
          if (!routes.some((r) => r.path === key)) extraRoutes.set(key, { label: chosen.meta.label, path: key })
        }
        await page.goto(`${BASE}${route.path}`, { waitUntil: 'domcontentloaded' })
        await settle()
      }
    }

    // Fill and attempt every standalone main form after exercising its empty validation.
    const formCount = await page.locator('main form').count()
    for (let i = 0; i < formCount; i += 1) {
      const form = page.locator('main form').nth(i)
      const formReport = { index: i, controls: await describeControls(form), beforeUrl: page.url() }
      report.forms.push(formReport)
      await submitRoot(form, formReport, true)
      await closeDialog()
      if (page.url() !== formReport.beforeUrl) {
        const url = new URL(page.url())
        if (url.origin === BASE) extraRoutes.set(url.pathname + url.search, { label: `Form ${i} on ${route.label}`, path: url.pathname + url.search })
        await page.goto(`${BASE}${route.path}`, { waitUntil: 'domcontentloaded' })
        await settle()
      }
    }
    report.finalControls = await describeControls(page.locator('main'))
    report.status = report.errors.length ? 'completed-with-errors' : 'completed'
  } catch (error) {
    report.status = 'failed'
    report.fatal = error.stack || error.message
    console.error(`FAILED ${route.path}: ${error.message}`)
  }
  report.finishedAt = now()
  const partial = path.join(outDir, `live-audit-${mode}-${start}-partial.json`)
  fs.writeFileSync(partial, JSON.stringify({ generatedAt: now(), results, extraRoutes: [...extraRoutes.values()], blockedRequests }, null, 2))
}

const output = {
  generatedAt: now(), base: BASE, mode, start, limit,
  routeCount: results.length,
  summary: results.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1
    acc.buttons = (acc.buttons || 0) + r.interactions.filter((i) => i.kind === 'button').length
    acc.forms = (acc.forms || 0) + r.forms.length + r.dialogs.length
    acc.errors = (acc.errors || 0) + r.errors.length
    return acc
  }, {}),
  results,
  extraRoutes: [...extraRoutes.values()],
  blockedRequests,
}
const outputPath = path.join(outDir, `live-audit-${mode}-${start}.json`)
fs.writeFileSync(outputPath, JSON.stringify(output, null, 2))
console.log(`Saved ${outputPath}`)
console.log(JSON.stringify(output.summary))
await browser.close()
