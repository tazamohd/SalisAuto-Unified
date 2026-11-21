import { test, expect } from '@playwright/test'
import { seedRole, gotoReady } from './helpers'

/** The browser half of MB3 — camera capture and barcode/VIN scanning.
 *
 *  On a device those go through `@capacitor/camera` and
 *  `@capacitor/barcode-scanner` (`src/lib/capture.ts`). In a browser neither
 *  plugin is touched, and each feature has a fallback that has to work on its
 *  own: a file input that asks a phone for its rear camera, and a typed code
 *  that goes through the same lookup and the same VIN check a scan does. This
 *  spec is what proves those fallbacks are real rather than decorative — and
 *  that no scan button is offered where nothing could answer it.
 *
 *  The suite runs against the fixture build (no VITE_API_URL), so the upload
 *  itself is refused honestly rather than pretended; what is checked here is
 *  the capture control, not the storage behind it. */

test.describe('Web fallbacks for camera and scanning', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('check-in walkaround offers the camera through a file input', async ({ page }) => {
    await gotoReady(page, '/workshop-check-in')

    const walkaround = page.getByTestId('walkaround-photos')
    await expect(walkaround).toBeVisible()

    /* The fallback: image-only, and `capture="environment"`, which is what
     * makes a phone's browser open the rear camera rather than a file list. */
    const input = walkaround.locator('input[type="file"]')
    await expect(input).toHaveAttribute('capture', 'environment')
    await expect(input).toHaveAttribute('accept', /image\/jpeg/)
    await expect(input).not.toHaveAttribute('accept', /video/)

    /* No API in this build, so the control says why it is off rather than
     * accepting a photo it would drop. The refusal names the server the
     * photo would go to; it used to name the variable that configures it. */
    const button = walkaround.getByRole('button', { name: 'Photograph the vehicle' })
    await expect(button).toBeDisabled()
    await expect(walkaround).toContainText(
      "Photos are saved to the job card on the workshop's server, which this build is not connected to.",
    )

    /* The old placeholder is gone for good. */
    await expect(page.getByText('Photo capture needs file storage')).toHaveCount(0)
  })

  test('VIN: typed entry is checked against its check digit, with no scan button', async ({ page }) => {
    await gotoReady(page, '/vehicles')
    await page.getByRole('button', { name: /Add New Vehicle/ }).first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const vin = dialog.getByLabel('VIN')

    // Nothing in a browser could answer a scan button, so there is none.
    await expect(dialog.getByRole('button', { name: 'Scan VIN barcode' })).toHaveCount(0)

    // A correct North American VIN: the check digit is confirmed.
    await vin.fill('1HGCM82633A004352')
    await expect(dialog.getByText('Check digit verified')).toBeVisible()

    // One character wrong: refused where the check digit is mandatory.
    await vin.fill('1HGCM82633A004353')
    await expect(dialog.getByText(/check digit does not match/)).toBeVisible()
    await expect(dialog.getByText('Check digit verified')).toHaveCount(0)

    // A European VIN has no check digit: accepted, with a prompt to compare.
    await vin.fill('WVWZZZ1JZXW000001')
    await expect(dialog.getByText(/carries no check digit/)).toBeVisible()
  })

  test('VIN: a wrong check digit stops the save', async ({ page }) => {
    await gotoReady(page, '/vehicles')
    await page.getByRole('button', { name: /Add New Vehicle/ }).first().click()
    const dialog = page.getByRole('dialog')

    await dialog.getByLabel('VIN').fill('1HGCM82633A004353')
    await dialog.getByRole('button', { name: 'Add Vehicle' }).click()

    const vin = dialog.getByLabel('VIN')
    await expect(vin).toHaveAttribute('aria-invalid', 'true')
    await expect(dialog.getByText(/check digit does not match/)).toBeVisible()
  })

  test('parts: a typed part number finds the part, with no scan button', async ({ page }) => {
    await gotoReady(page, '/barcode-scanner')

    await expect(page.getByRole('button', { name: 'Scan part barcode' })).toHaveCount(0)

    const field = page.getByLabel('Barcode or part number')
    // Typed the way a person or a keyboard-wedge scanner would: lower case,
    // then Enter.
    await field.fill('of-ty-118')
    await field.press('Enter')
    const match = page.getByTestId('part-match')
    await expect(match).toBeVisible()
    await expect(match).toContainText('OF-TY-118')
    await expect(match).toContainText('Oil Filter')
  })

  test('parts: an unknown code says so rather than guessing', async ({ page }) => {
    await gotoReady(page, '/barcode-scanner')

    await page.getByLabel('Barcode or part number').fill('6281023456789')
    await page.getByRole('button', { name: 'Look up' }).click()

    await expect(page.getByText('No part carries this code')).toBeVisible()
    await expect(page.getByTestId('part-match')).toHaveCount(0)
  })
})
