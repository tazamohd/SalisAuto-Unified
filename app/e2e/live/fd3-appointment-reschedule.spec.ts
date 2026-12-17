/** FD3 (8.2.2) — the front desk creates an appointment, then reschedules it.
 *
 *  Everything runs against the e2e seed's organization as
 *  `e2e-frontdesk@salisauto.sa`: the booking is made on the `/appointments`
 *  list's "New Appointment" modal, and the reschedule is the calendar's edit
 *  modal — there is no dedicated reschedule screen or endpoint; "reschedule"
 *  is the ordinary `PATCH /appointments/:id` the calendar's Reschedule button
 *  opens (a wording difference recorded in the PR).
 *
 *  The booking is dated two Riyadh days out so its slot is provably free; the
 *  plate and the time slot are unique per attempt so a retry cannot collide
 *  with its own first run on the bay-overlap rule. The persistence proof is
 *  the API read-back after each leg, the way the lane's other specs do it.
 */
import type { APIRequestContext } from '@playwright/test'
import { apiToken, expect, test, uniq } from './fixtures'
import { E2E_LOGIN, E2E_SEED, riyadhDateOffset, uniqueSlot } from './e2e-org'

/** The booking this spec created, read straight from the collection the same
 *  way the screen does. The presenter names the slot `time`. */
async function readBack(
  request: APIRequestContext,
  token: string,
  plate: string,
): Promise<{ status: string; scheduledDate: string; time: string; bay: string } | null> {
  const res = await request.get('/api/v1/appointments?pageSize=100', {
    headers: { authorization: `Bearer ${token}` },
  })
  expect(res.status(), 'read appointments').toBe(200)
  const body = (await res.json()) as {
    rows: { plate: string | null; status: string; scheduledDate: string; time: string; bay: string }[]
  }
  return body.rows.find((row) => row.plate === plate) ?? null
}

test.describe('FD3 — front desk creates an appointment, then reschedules it', () => {
  test('book a customer in on the appointments list, then move the booking to a later slot', async ({ page, request, signIn }, testInfo) => {
    test.setTimeout(150_000)

    const stamp = uniq(testInfo)
    const plate = `RNG ${stamp.slice(-4)}`
    const date = riyadhDateOffset(2)
    const slot = uniqueSlot(stamp)
    const movedSlot = uniqueSlot(stamp, 5)
    const token = await apiToken(request, E2E_LOGIN.frontdesk)

    await signIn(page, E2E_LOGIN.frontdesk)
    await page.goto('/appointments')
    await expect(page.getByRole('heading', { name: 'Appointments' })).toBeVisible()

    /* ── Create: the New Appointment modal on the list screen. */
    await page.getByRole('button', { name: 'New Appointment' }).click()
    const dialog = page.getByRole('dialog', { name: 'New Appointment' })
    await expect(dialog).toBeVisible()

    // Pick the seeded customer so the booking carries a customer id. The
    // option's accessible name carries the phone hint too, so match loosely.
    await dialog.getByLabel('Customer').fill(E2E_SEED.customerSalim)
    await dialog.getByRole('option', { name: E2E_SEED.customerSalim }).click()
    await dialog.getByLabel('Plate').fill(plate)
    // The brand picker keeps a native select behind the visual control —
    // the no-JS path, and the stable one for a spec.
    await dialog.locator('select[name="vehicleBrand"]').selectOption('toyota')
    await dialog.locator('select[name="vehicleYear"]').selectOption('2023')
    await dialog.getByLabel('Service').selectOption({ label: 'E2E Maintenance' })
    await dialog.getByRole('textbox', { name: 'Date', exact: true }).fill(date)
    await dialog.getByLabel('Time').selectOption(slot)
    await dialog.getByLabel('Bay').fill('Bay')
    await dialog.getByRole('option', { name: 'Bay 1' }).click()

    // The form renders a screen-reader-only submit with the same name as the
    // footer's; the footer one is last in the modal's DOM (children, then
    // footer), so `.last()` is the visible button.
    await dialog.getByRole('button', { name: 'Book Appointment' }).last().click()
    await expect(page.getByText('Appointment booked')).toBeVisible()

    // The server's own record: awaiting, on the booked slot.
    const booked = await readBack(request, token, plate)
    expect(booked, 'the created booking is in the appointments collection').toBeTruthy()
    expect(booked!.status).toBe('awaiting')
    expect(booked!.scheduledDate).toBe(date)
    expect(booked!.time).toBe(slot)
    expect(booked!.bay).toBe('Bay 1')

    /* ── Reschedule: the calendar's edit modal, opened from the booking. */
    await page.goto('/appointment-calendar')
    await expect(page.getByRole('heading', { name: 'Appointment Schedule' })).toBeVisible()
    // The day-hop below must not start before the board's data has loaded:
    // the calendar fetches the whole collection once and filters days
    // client-side, so hopping while still loading can stride straight past
    // the booking and its block never renders. "Bookings · N" is the board's
    // own data-loaded signal.
    await expect(page.getByText(/^Bookings · \d+$/)).toBeVisible()

    // The calendar opens on the browser's today; the booking is two Riyadh
    // days out, which on a runner whose local date lags Riyadh by a day is
    // three hops. Step forward until the booking's block is on the board.
    const esc = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const block = page.getByRole('button', { name: new RegExp(`^${esc(E2E_SEED.customerSalim)} · ${esc(slot)}`) })
    for (let hops = 0; hops < 5 && (await block.count()) === 0; hops++) {
      await page.getByRole('button', { name: 'Next day' }).click()
    }
    await expect(block.first()).toBeVisible()
    await block.first().click()

    // The side panel shows the booking; Reschedule opens the same form as an
    // edit, prefilled with the saved values.
    await expect(page.getByRole('heading', { name: E2E_SEED.customerSalim })).toBeVisible()
    await page.getByRole('button', { name: 'Reschedule' }).click()
    const editDialog = page.getByRole('dialog', { name: 'Edit Appointment' })
    await expect(editDialog).toBeVisible()
    await expect(editDialog.getByRole('textbox', { name: 'Date', exact: true })).toHaveValue(date)
    await expect(editDialog.getByLabel('Time')).toHaveValue(slot)

    // Move the booking to a different slot the same day.
    await editDialog.getByLabel('Time').selectOption(movedSlot)
    await editDialog.getByRole('button', { name: 'Save Changes' }).last().click()
    await expect(page.getByText('Appointment updated')).toBeVisible()

    // The server's own record again: same day, same bay, new slot.
    const moved = await readBack(request, token, plate)
    expect(moved!.scheduledDate).toBe(date)
    expect(moved!.time).toBe(movedSlot)
    expect(moved!.bay).toBe('Bay 1')

    /* ── The moved booking is where the calendar draws it. */
    await page.goto('/appointment-calendar')
    await expect(page.getByText(/^Bookings · \d+$/)).toBeVisible()
    const movedBlock = page.getByRole('button', { name: new RegExp(`^${esc(E2E_SEED.customerSalim)} · ${esc(movedSlot)}`) })
    for (let hops = 0; hops < 5 && (await movedBlock.count()) === 0; hops++) {
      await page.getByRole('button', { name: 'Next day' }).click()
    }
    await expect(movedBlock.first()).toBeVisible()
  })
})
