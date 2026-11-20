import { chromium } from '../app/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'https://www.salisauto.app'
const args = Object.fromEntries(process.argv.slice(2).map((arg) => {
  const [key, value = 'true'] = arg.replace(/^--/, '').split('=')
  return [key, value]
}))
const start = Number(args.start ?? 0)
const limit = Number(args.limit ?? 99)
const outDir = path.resolve('qa-reports')
const results = []
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const clean = (value = '') => value.replace(/\s+/g, ' ').trim()
const clip = (value = '', n = 1800) => clean(value).slice(0, n)
const browser = await chromium.launch({ headless: true })

async function run(name, role, fn) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true })
  await context.addInitScript(({ role, lang }) => {
    localStorage.setItem('salis-role', role)
    localStorage.setItem('salis-lang', lang)
    window.print = () => { window.__qaPrintCalled = true }
  }, { role: role || 'owner', lang: name === 'mobile-arabic' ? 'ar' : 'en' })
  await context.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const salis = url.hostname === 'salisauto.app' || url.hostname.endsWith('.salisauto.app')
    if (request.method() !== 'GET' && !salis) return route.abort()
    return route.continue()
  })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  const report = { name, role: role || 'owner', startedAt: new Date().toISOString(), steps: [], errors: [], blockedExternalRequests: [] }
  results.push(report)
  page.on('pageerror', (error) => report.errors.push({ type: 'pageerror', message: error.message }))
  page.on('console', (message) => {
    if (message.type() === 'error') report.errors.push({ type: 'console', message: message.text().slice(0, 1200) })
  })
  page.on('dialog', async (dialog) => {
    report.steps.push({ name: `native-${dialog.type()}`, message: dialog.message() })
    if (dialog.type() === 'beforeunload') await dialog.accept().catch(() => {})
    else await dialog.dismiss().catch(() => {})
  })
  const api = {
    page,
    report,
    async step(label, fn) {
      try {
        const details = await fn()
        report.steps.push({ name: label, ok: true, ...(details ? { details } : {}) })
      } catch (error) {
        report.steps.push({ name: label, ok: false, error: error.message.slice(0, 1000) })
      }
    },
    async go(route) {
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 })
      await page.waitForFunction(() => {
        const value = document.body.innerText.trim()
        return value.length > 20 && value !== 'Loading...'
      }, null, { timeout: 20000 }).catch(() => {})
      await sleep(300)
      return page.url()
    },
    async text() {
      const main = page.locator('main')
      if (await main.count()) return clip(await main.last().innerText().catch(() => ''), 5000)
      return clip(await page.locator('body').innerText().catch(() => ''), 5000)
    },
    async notices() {
      const alerts = await page.locator('[role="alert"], [role="status"]').allTextContents().catch(() => [])
      return alerts.map((x) => clean(x)).filter(Boolean).slice(-8)
    },
    async buttonStates(root = page) {
      return root.locator('button:visible').evaluateAll((buttons) => buttons.map((b) => ({
        label: (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim(),
        disabled: b.disabled || b.getAttribute('aria-disabled') === 'true',
      })))
    },
  }
  try {
    console.log(`START ${name}`)
    await fn(api)
    report.status = report.steps.some((s) => s.ok === false) ? 'completed-with-step-errors' : 'completed'
  } catch (error) {
    report.status = 'failed'
    report.fatal = error.stack || error.message
  }
  report.finishedAt = new Date().toISOString()
  report.finalUrl = page.url()
  report.finalText = await api.text()
  fs.writeFileSync(path.join(outDir, `targeted-flow-${start}-partial.json`), JSON.stringify({ results }, null, 2))
  console.log(`DONE ${name}: ${report.status}`)
  await context.close()
}

const scenarios = [
  ['root-and-directory', 'owner', async ({ go, page, step, text }) => {
    await step('bare-origin-redirect', async () => ({ finalUrl: await go(''), text: await text() }))
    await step('find-a-garage', async () => {
      await go('/find-a-garage')
      const mainCount = await page.locator('main').count()
      const duplicateIds = await page.locator('#main-content').count()
      const fields = page.locator('main').last().locator('input, select, textarea')
      for (let i = 0; i < await fields.count(); i += 1) {
        const field = fields.nth(i)
        if (await field.isVisible().catch(() => false) && await field.isEditable().catch(() => false)) await field.fill('Riyadh')
      }
      return { mainCount, duplicateIds, text: await text(), buttons: await page.locator('main').last().locator('button').allTextContents() }
    })
  }],

  ['customer-create-edit-persistence', 'owner', async ({ go, page, step, text, notices }) => {
    await go('/customers')
    const stamp = Date.now()
    await step('create-customer', async () => {
      await page.getByRole('button', { name: 'Add Customer', exact: true }).click()
      const dialog = page.getByRole('dialog').last()
      await dialog.getByLabel(/Full Name/).fill(`QA Target ${stamp}`)
      await dialog.getByLabel(/Phone/).fill('+966500000000')
      await dialog.getByLabel(/Email/).fill(`qa.target.${stamp}@example.com`)
      await dialog.getByRole('button', { name: 'Add Customer', exact: true }).last().click()
      await sleep(400)
      return { notices: await notices(), visible: (await text()).includes(`QA Target ${stamp}`) }
    })
    await step('created-customer-after-reload', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await sleep(500)
      return { visible: (await text()).includes(`QA Target ${stamp}`) }
    })
    await step('edit-seeded-customer', async () => {
      await page.getByRole('button', { name: 'Edit Ahmed Al-Rashid', exact: true }).click()
      const dialog = page.getByRole('dialog').last()
      await dialog.getByRole('button', { name: /Save Changes/ }).click()
      await sleep(350)
      return { notices: await notices(), dialogText: clip(await dialog.innerText().catch(() => '')) }
    })
  }],

  ['vehicle-create-edit-persistence', 'owner', async ({ go, page, step, text, notices }) => {
    await go('/vehicles')
    const plate = `QA ${String(Date.now()).slice(-6)}`
    await step('create-vehicle', async () => {
      await page.getByRole('button', { name: 'Add New Vehicle', exact: true }).click()
      const dialog = page.getByRole('dialog').last()
      await dialog.getByLabel(/Plate/).fill(plate)
      await dialog.getByLabel(/Make & Model/).fill('Toyota Camry 2026')
      await dialog.getByLabel(/Mileage/).fill('1200')
      await dialog.getByLabel(/VIN/).fill('JTNBE46K273012845')
      await dialog.getByRole('button', { name: 'Add Vehicle', exact: true }).last().click()
      await sleep(350)
      return { notices: await notices(), visible: (await text()).includes(plate) }
    })
    await step('created-vehicle-after-reload', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await sleep(500)
      return { visible: (await text()).includes(plate) }
    })
    await step('edit-seeded-vehicle', async () => {
      await page.getByRole('button', { name: 'Edit RUH 4821', exact: true }).click()
      const dialog = page.getByRole('dialog').last()
      await dialog.getByRole('button', { name: /Save Changes/ }).click()
      await sleep(350)
      return { notices: await notices(), dialogText: clip(await dialog.innerText().catch(() => '')) }
    })
  }],

  ['new-job-card', 'owner', async ({ go, page, step, notices }) => {
    await go('/job-cards')
    await step('fill-complete-job-card', async () => {
      await page.getByRole('button', { name: 'New Job Card', exact: true }).click()
      const dialog = page.getByRole('dialog').last()
      await dialog.locator('input[name="customerName"]').fill('QA Target Customer')
      await dialog.locator('select[name="vehicleBrand"]').selectOption('toyota')
      await dialog.locator('input[name="vehicleSeries"]').fill('Camry')
      await dialog.locator('input[name="vehicleModel"]').fill('SE')
      await dialog.locator('select[name="vehicleYear"]').selectOption('2024')
      await dialog.locator('input[name="odometerKm"]').fill('48100')
      await dialog.locator('select[name="service"]').selectOption('repair')
      await dialog.locator('select[name="priority"]').selectOption('high')
      const issues = dialog.locator('textarea')
      if (await issues.count()) await issues.first().fill('QA audit: rattling noise on cold start.')
      const canvas = dialog.locator('canvas').first()
      if (await canvas.isVisible().catch(() => false)) {
        const box = await canvas.boundingBox()
        await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5)
        await page.mouse.down()
        await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.55, { steps: 8 })
        await page.mouse.up()
      }
      const submit = dialog.getByRole('button', { name: 'New Job Card', exact: true }).last()
      const disabled = await submit.isDisabled()
      if (!disabled) await submit.click()
      await sleep(350)
      return { submitDisabled: disabled, notices: await notices(), dialogText: clip(await dialog.innerText()) }
    })
  }],

  ['six-stage-workshop', 'owner', async ({ go, page, step, text, notices, buttonStates }) => {
    const id = '?id=A3F8B2C1'
    await step('check-in', async () => {
      await go(`/workshop-check-in${id}`)
      await page.locator('#odometer').fill('48213')
      await page.getByRole('radio', { name: 'Full', exact: true }).click()
      await page.getByRole('checkbox', { name: 'Documents', exact: true }).click()
      await page.locator('#issues').fill('QA audit: rattling noise on cold start.')
      const complete = page.getByRole('button', { name: /Complete Check-In/ })
      return { submitDisabled: await complete.isDisabled(), text: await text() }
    })
    await step('inspection', async () => {
      await go(`/workshop-inspection${id}`)
      return { buttons: await buttonStates(), text: await text() }
    })
    await step('estimate', async () => {
      await go(`/workshop-estimate${id}`)
      return { buttons: await buttonStates(), text: await text() }
    })
    await step('quality-check', async () => {
      await go(`/workshop-qc${id}`)
      return { buttons: await buttonStates(), text: await text() }
    })
    await step('customer-signature', async () => {
      await go(`/workshop-signature${id}`)
      const canvas = page.locator('main canvas').first()
      if (await canvas.isVisible().catch(() => false)) {
        const box = await canvas.boundingBox()
        await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5)
        await page.mouse.down()
        await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.45, { steps: 8 })
        await page.mouse.up()
      }
      return { canvasVisible: await canvas.isVisible().catch(() => false), buttons: await buttonStates(), text: await text() }
    })
    await step('delivery-and-gate-pass', async () => {
      await go(`/workshop-delivery${id}`)
      const issue = page.getByRole('button', { name: /Issue Gate Pass/ })
      if (await issue.isEnabled().catch(() => false)) await issue.click()
      await sleep(300)
      return { notices: await notices(), buttons: await buttonStates(), text: await text() }
    })
  }],

  ['estimate-approval-and-signature', 'owner', async ({ go, page, step, text, notices }) => {
    await step('advisor-estimate-approval', async () => {
      await go('/estimate-detail')
      const approve = page.getByRole('button', { name: 'Approve', exact: true })
      if (await approve.isVisible().catch(() => false)) await approve.click()
      await sleep(350)
      return { notices: await notices(), text: await text() }
    })
    await step('customer-approval-without-estimate', async () => {
      await go('/customer-approval')
      return { text: await text(), buttons: await page.locator('button').allTextContents() }
    })
    await step('public-token-boundary', async () => {
      await go('/estimate-approval')
      return { url: page.url(), text: await text() }
    })
  }],

  ['invoice-payment', 'accountant', async ({ go, page, step, text, notices }) => {
    await step('invoice-line-recalculation', async () => {
      await go('/invoice-create')
      const before = await text()
      const remove = page.getByRole('button', { name: /Remove/ }).first()
      if (await remove.isVisible().catch(() => false)) await remove.click()
      await sleep(250)
      const after = await text()
      return { before: before.slice(-1800), after: after.slice(-1800), buttons: await page.locator('main button:visible').evaluateAll((bs) => bs.map((b) => ({ label: b.textContent.trim(), disabled: b.disabled }))) }
    })
    await step('valid-invoice-save-and-send', async () => {
      await go('/invoice-create')
      const customer = page.getByRole('combobox', { name: /Customer/ }).first()
      await customer.fill('Ahmed Al-Rashid')
      await customer.press('ArrowDown')
      await customer.press('Enter')
      await page.getByRole('button', { name: 'Save Draft', exact: true }).click()
      await sleep(350)
      const saveNotices = await notices()
      const saveText = await text()
      const send = page.getByRole('button', { name: 'Send Invoice', exact: true })
      if (await send.isVisible().catch(() => false)) await send.click()
      await sleep(350)
      return { saveNotices, saveText: saveText.slice(-1600), sendNotices: await notices(), finalText: (await text()).slice(-1600) }
    })
    await step('paid-invoice-actions', async () => {
      await go('/invoices')
      const paid = page.locator('tr').filter({ hasText: 'Paid' })
      const rows = []
      for (let i = 0; i < await paid.count(); i += 1) rows.push({
        text: clean(await paid.nth(i).innerText()),
        recordPayment: await paid.nth(i).getByRole('button', { name: /Record payment/ }).count(),
        cancelInvoice: await paid.nth(i).getByRole('button', { name: /Cancel invoice/ }).count(),
      })
      return { rows }
    })
    await step('record-payment-attempt', async () => {
      await page.getByRole('button', { name: /Record payment/ }).first().click()
      const dialog = page.getByRole('dialog').last()
      await dialog.getByLabel(/Amount received/).fill('100')
      await dialog.getByLabel(/Reference/).fill('QA-DEMO-REF')
      await dialog.getByLabel(/Note/).fill('QA audit demo payment attempt')
      const submit = dialog.locator('button[type="submit"]').last()
      const disabled = await submit.isDisabled()
      if (!disabled) await submit.click()
      await sleep(350)
      return { submitDisabled: disabled, notices: await notices(), dialogText: clip(await dialog.innerText()) }
    })
    await step('cancel-invoice-attempt', async () => {
      await go('/invoices')
      await page.getByRole('button', { name: /Cancel invoice/ }).first().click()
      const dialog = page.getByRole('dialog').last()
      const confirm = dialog.getByRole('button', { name: /Cancel invoice|Confirm|Yes/ }).last()
      if (await confirm.isVisible().catch(() => false)) await confirm.click()
      await sleep(350)
      return { notices: await notices(), dialogText: clip(await dialog.innerText().catch(() => '')) }
    })
  }],

  ['inventory-receiving-and-stock', 'owner', async ({ go, page, step, text, notices }) => {
    await go('/inventory')
    const stamp = Date.now()
    await step('add-part', async () => {
      await page.getByRole('button', { name: 'Add Part', exact: true }).click()
      const dialog = page.getByRole('dialog').last()
      await dialog.getByLabel(/Part Name/).fill(`QA Target Part ${stamp}`)
      await dialog.getByLabel(/SKU/).fill(`QA-${stamp}`)
      await dialog.getByLabel(/Sell Price/).fill('125')
      await dialog.getByLabel(/Reorder At/).fill('5')
      await dialog.getByLabel(/Opening Quantity/).fill('10')
      const submit = dialog.locator('button[type="submit"]').last()
      if (await submit.isEnabled()) await submit.click()
      await sleep(350)
      return { notices: await notices(), visible: (await text()).includes(`QA Target Part ${stamp}`), dialogText: clip(await dialog.innerText().catch(() => '')) }
    })
    await step('inventory-tabs', async () => {
      await go('/inventory')
      const states = []
      for (const label of ['Overview', 'By Branch', 'Alerts', 'Auto-Reorder', 'Transfers', 'Pricing', 'Audit']) {
        const tab = page.getByRole('tab', { name: label, exact: true })
        if (await tab.isVisible().catch(() => false)) {
          await tab.click()
          await sleep(150)
          states.push({ label, text: await text() })
        }
      }
      return { states }
    })
  }],

  ['crm-lead-conversion', 'owner', async ({ go, page, step, text, notices }) => {
    await step('create-lead', async () => {
      await go('/lead-pipeline')
      await page.getByRole('button', { name: 'New Lead', exact: true }).click()
      const dialog = page.getByRole('dialog').last()
      await dialog.getByLabel(/^Name/).fill('QA Target Lead')
      await dialog.getByLabel(/Company/).fill('QA Target Company')
      await dialog.getByLabel(/Score/).fill('85')
      await dialog.getByRole('button', { name: 'Add Lead', exact: true }).last().click()
      await sleep(350)
      return { notices: await notices(), visible: (await text()).includes('QA Target Lead') }
    })
    await step('convert-existing-lead', async () => {
      await go('/lead-detail?name=Tariq%20Al-Dosari')
      const before = await text()
      await page.getByRole('button', { name: /Convert to Opportunity/ }).click()
      await sleep(400)
      return { notices: await notices(), before: before.slice(0, 1000), after: (await text()).slice(0, 1000) }
    })
  }],

  ['procurement-purchase-order', 'owner', async ({ go, page, step, text, notices }) => {
    await step('requisition-boundary', async () => {
      await go('/procurement-portal/requisitions')
      await page.getByRole('button', { name: 'New Requisition', exact: true }).click()
      return { text: await text(), notices: await notices() }
    })
    await step('add-purchase-order-line', async () => {
      await go('/purchase-order')
      await page.getByRole('button', { name: 'Add Item', exact: true }).click()
      const dialog = page.getByRole('dialog').last()
      await dialog.getByLabel(/Description/).fill('QA procurement item')
      await dialog.getByLabel(/Order Qty/).fill('2')
      await dialog.getByLabel(/Unit Cost/).fill('50')
      await dialog.locator('button[type="submit"]').last().click()
      await sleep(350)
      return { notices: await notices(), text: await text(), dialogText: clip(await dialog.innerText().catch(() => '')) }
    })
    await step('purchase-order-submit-boundary', async () => ({
      supplierDisabled: await page.getByLabel(/Supplier/).first().isDisabled().catch(() => null),
      saveDraftDisabled: await page.getByRole('button', { name: /Save Draft/ }).isDisabled().catch(() => null),
      raiseOrderDisabled: await page.getByRole('button', { name: /Raise Order/ }).isDisabled().catch(() => null),
      text: await text(),
    }))
  }],

  ['kiosk-check-in', 'frontdesk', async ({ go, page, step, text }) => {
    await go('/kiosk-check-in')
    await step('identify-by-plate', async () => {
      const field = page.locator('#kiosk-plate')
      const target = await field.count() ? field : page.locator('main input:visible').first()
      await target.fill('ABC 1234')
      const find = page.getByRole('button', { name: /Find My Vehicle/ })
      const disabled = await find.isDisabled()
      if (!disabled) await find.click()
      return { value: await target.inputValue(), findDisabled: disabled, text: await text() }
    })
  }],

  ['customer-feedback', 'owner', async ({ go, page, step, text, notices }) => {
    await go('/customer-feedback')
    await step('submit-five-star-feedback', async () => {
      await page.getByRole('radiogroup', { name: 'Overall rating' }).getByRole('radio', { name: '5 stars' }).click()
      for (const group of ['Work Quality', 'Timeliness', 'Communication', 'Value for Money']) {
        const radio = page.getByRole('radio', { name: `${group}: 5 stars`, exact: true })
        if (await radio.isVisible().catch(() => false)) await radio.click()
      }
      const comments = page.locator('textarea')
      if (await comments.count()) await comments.first().fill('QA audit feedback submission.')
      const submit = page.getByRole('button', { name: /Submit Feedback/ })
      const disabled = await submit.isDisabled()
      if (!disabled) await submit.click()
      await sleep(400)
      return { submitDisabled: disabled, notices: await notices(), text: await text() }
    })
    await step('feedback-after-reload', async () => {
      await go('/customer-feedback')
      return { text: await text() }
    })
  }],

  ['call-center-logging', 'owner', async ({ go, page, step, text, notices }) => {
    await go('/call-center')
    await step('complete-call-log-form', async () => {
      const inbound = page.getByRole('button', { name: 'Inbound', exact: true })
      if (await inbound.isVisible().catch(() => false)) await inbound.click({ force: true })
      const fields = page.locator('main input, main textarea')
      for (let i = 0; i < await fields.count(); i += 1) {
        const field = fields.nth(i)
        if (!await field.isVisible().catch(() => false) || !await field.isEditable().catch(() => false)) continue
        const type = await field.getAttribute('type')
        const label = `${await field.getAttribute('name')} ${await field.getAttribute('placeholder')} ${await field.getAttribute('aria-label')}`.toLowerCase()
        let value = 'QA call note'
        if (type === 'tel' || /phone/.test(label)) value = '+966500000000'
        else if (type === 'datetime-local') value = '2026-11-11T10:00'
        else if (type === 'date') value = '2026-11-11'
        else if (type === 'time') value = '10:00'
        else if (/customer/.test(label)) value = 'Ahmed Al-Rashid'
        await field.fill(value)
      }
      const submit = page.getByRole('button', { name: /Log call/ })
      const disabled = await submit.isDisabled()
      if (!disabled) await submit.click()
      await sleep(350)
      return { submitDisabled: disabled, notices: await notices(), text: await text() }
    })
  }],

  ['isolated-deferred-pages', 'owner', async ({ go, step, text, page }) => {
    for (const route of ['/register', '/staff-directory', '/technician-portal/job-detail?id=A3F8B2C1']) {
      await step(`load-${route}`, async () => ({ finalUrl: await go(route), mainCount: await page.locator('main').count(), text: await text() }))
    }
  }],

  ['workflow-and-print-pages', 'owner', async ({ go, step, text, page }) => {
    for (const route of ['/invoice-preview', '/invoice-print?id=INV-2026-0142', '/estimate-print', '/job-card-print?id=A3F8B2C1', '/parts-network/requests', '/parts-network/quotations', '/parts-network/orders', '/parts-network/members', '/waiting-room']) {
      await step(`load-${route}`, async () => ({ finalUrl: await go(route), text: await text(), mainCount: await page.locator('main').count() }))
    }
  }],

  ['mobile-arabic', 'owner', async ({ page, go, step, text }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await step('arabic-job-cards-layout', async () => {
      await go('/job-cards')
      const metrics = await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        dir: document.documentElement.dir,
        lang: document.documentElement.lang,
      }))
      const search = page.locator('main input').first()
      return { metrics, placeholder: await search.getAttribute('placeholder'), text: await text() }
    })
    await step('mobile-navigation', async () => {
      const menu = page.getByRole('button', { name: /Open navigation|فتح|القائمة|Menu/ }).first()
      if (await menu.isVisible().catch(() => false)) await menu.click()
      await sleep(200)
      const sidebarVisible = await page.locator('[data-shell-nav="sidebar"]').isVisible().catch(() => false)
      await page.keyboard.press('Escape')
      return { menuVisible: await menu.isVisible().catch(() => false), sidebarVisible }
    })
  }],

  ['authorization-states', 'owner', async ({ go, page, step, text, browserContext }) => {
    for (const route of ['/organizations', '/super-admin']) {
      await step(`owner-${route}`, async () => ({ finalUrl: await go(route), text: await text() }))
    }
    await step('signed-out-protected-route', async () => {
      const fresh = await browser.newContext({ viewport: { width: 1280, height: 800 } })
      await fresh.addInitScript(() => localStorage.setItem('salis-lang', 'en'))
      const anonymous = await fresh.newPage()
      await anonymous.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 30000 })
      await sleep(500)
      const result = { url: anonymous.url(), text: clip(await anonymous.locator('body').innerText()) }
      await fresh.close()
      return result
    })
    await step('technician-qc-segregation', async () => {
      const fresh = await browser.newContext({ viewport: { width: 1280, height: 800 } })
      await fresh.addInitScript(() => { localStorage.setItem('salis-role', 'technician'); localStorage.setItem('salis-lang', 'en') })
      const technician = await fresh.newPage()
      await technician.goto(`${BASE}/workshop-qc?id=A3F8B2C1`, { waitUntil: 'domcontentloaded', timeout: 30000 })
      await sleep(500)
      const approve = technician.getByRole('button', { name: /Approve QC/ })
      const result = { disabled: await approve.isDisabled().catch(() => null), text: clip(await technician.locator('body').innerText()) }
      await fresh.close()
      return result
    })
  }],
]

for (const [name, role, fn] of scenarios.slice(start, start + limit)) await run(name, role, fn)
const outputPath = path.join(outDir, `targeted-flow-${start}.json`)
fs.writeFileSync(outputPath, JSON.stringify({ generatedAt: new Date().toISOString(), start, limit, results }, null, 2))
console.log(`Saved ${outputPath}`)
await browser.close()
