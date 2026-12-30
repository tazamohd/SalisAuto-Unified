/** Live lane: a vehicle, a job card for it, and a stage move all persist.
 *
 *  The customer is created through the API (setup only — the customer form is
 *  customer-persistence.spec's subject). The vehicle and job card go through
 *  their real forms, and the stage moves through the real check-in screen,
 *  which posts POST /jobs/:id/transition to the server's state machine. The
 *  assertion reads the job card back after a reload: the stepper and status
 *  badge are whatever the server now says, not what the click set locally. */
import { apiCreateCustomer, apiToken, expect, test, uniq, uniquePhone } from './fixtures'

test.describe('Live API — vehicle, job card and stage persist', () => {
  test('add a vehicle and a job card, complete check-in, and read the stage back', async ({ page, signIn }, testInfo) => {
    const stamp = uniq(testInfo)
    const customerName = `Live Workshop ${stamp}`
    // Plates are 3–16 characters and unique per organisation.
    const plate = `LV ${stamp.slice(-6)}`

    const token = await apiToken(page.request)
    await apiCreateCustomer(page.request, token, { name: customerName, phone: uniquePhone(stamp) })

    await signIn(page)

    /* ---- Vehicle, through the UI. The owner select's options are the
     *      customers the API returned; its value is the customer's id. */
    await page.goto('/vehicles')
    // The header button reads "Add New Vehicle"; the dialog's submit reads
    // "Add Vehicle" (its sr-only Enter-submit twin is aria-hidden).
    await page.getByRole('button', { name: 'Add New Vehicle' }).click()
    const vehicleDialog = page.getByRole('dialog')
    await vehicleDialog.locator('[name=plate]').fill(plate)
    // More digits than a Saudi plate has, so the plate stays unique per run.
    await vehicleDialog.getByRole('checkbox', { name: /Other plate/ }).check()
    await vehicleDialog.locator('[name=makeModel]').fill('Toyota Camry 2024')
    await vehicleDialog.locator('[name=ownerRef]').selectOption({ label: customerName })
    await vehicleDialog.getByRole('button', { name: 'Add Vehicle', exact: true }).click()
    await expect(vehicleDialog).toBeHidden()

    await page.reload()
    /* Searched for, not read off the first page: every card the other specs
     * open registers its car now, so the list runs past one page. */
    await page.getByRole('main').getByRole('searchbox').fill(plate)
    await expect(page.getByRole('table')).toContainText(plate)

    /* ---- Job card, through the UI. The form's sr-only submit button is not
     *      aria-hidden, so "New Job Card" names two buttons in the dialog;
     *      Enter in a field is the path that button exists for. */
    await page.goto('/job-cards')
    // Before the dialog opens, the header button is the only one so named.
    await page.getByRole('button', { name: 'New Job Card', exact: true }).click()
    const jobDialog = page.getByRole('dialog')
    await jobDialog.locator('[name=customerName]').fill(customerName)
    /* The vehicle is brand / series / model / year (0052). The brand picker
     * keeps a native select behind its visual control — the no-JS and
     * screen-reader path — and that is the one a test drives; the series is
     * a combobox that takes typing; the odometer at check-in is required. */
    await jobDialog.locator('select[name=vehicleBrand]').selectOption('toyota')
    await jobDialog.locator('[name=vehicleSeries]').fill('Camry')
    await jobDialog.locator('[name=vehicleModel]').fill(plate)
    await jobDialog.locator('select[name=vehicleYear]').selectOption('2024')
    /* A new card says which car it is for: the one just added, by its plate. */
    await jobDialog.locator('[name=vehiclePlate]').fill(plate)
    await jobDialog.getByRole('checkbox', { name: /Other plate/ }).check()
    await jobDialog.locator('[name=odometerKm]').fill('48100')
    await jobDialog.locator('[name=odometerKm]').press('Enter')

    await expect(page).toHaveURL(/\/job-card-detail\?id=/)
    const code = new URL(page.url()).searchParams.get('id')
    expect(code, 'the server-issued job card code').toBeTruthy()
    await expect(page.locator('[aria-current="step"]')).toContainText('Check-In')

    /* ---- Move a stage: check-in → inspection through the check-in screen. */
    await page.goto(`/workshop-check-in?id=${encodeURIComponent(code!)}`)
    await page.locator('#odometer').fill('48213')
    await page.getByRole('radio', { name: '1/2' }).click()
    await page.getByLabel('Reported Issues').fill('Grinding when braking')
    const complete = page.getByRole('button', { name: 'Complete Check-In' })
    await expect(complete).toBeEnabled()
    await complete.click()
    await expect(page).toHaveURL(/\/workshop-inspection\?id=/)

    /* ---- Persistence: the job card, reloaded, is at inspection. */
    /* Every full page load spends the rotating refresh token (SessionProvider
     * renews on mount). Reloading while that /auth/refresh is still in flight
     * lets the server rotate a token the client never stores, and the next
     * load presents the spent one: refresh-token reuse, "Session Expired". So
     * the reload waits until this load has restored its session and rendered
     * the card; the assertion after the reload is the persistence proof. Every
     * other reload and goto in the live specs follows an assertion that
     * already needed an authenticated render, for the same reason. */
    await page.goto(`/job-card-detail?id=${encodeURIComponent(code!)}`)
    await expect(page.locator('[aria-current="step"]')).toBeVisible()
    await page.reload()
    await expect(page.locator('[aria-current="step"]')).toContainText('Inspection')
    // The badge names the stage, as the job list and the dashboard do (W4),
    // not the board status the stage projects to.
    await expect(page.getByRole('main').getByText('Inspection', { exact: true }).first()).toBeVisible()
    await expect(page.getByRole('main').getByText('In Progress', { exact: true })).toHaveCount(0)

    /* ---- A note written on the card (0201) is stored with its author. */
    const note = `Customer hears a noise when braking ${stamp}`
    await page.getByRole('textbox', { name: 'New note' }).fill(note)
    await page.getByRole('button', { name: 'Add note' }).click()
    const written = page.getByRole('listitem').filter({ hasText: note })
    await expect(written).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'New note' })).toHaveValue('')
    await page.reload()
    await expect(written).toBeVisible()
    /* "—" is what the card shows for an author it cannot name. */
    await expect(written).not.toContainText('—')
  })
})
