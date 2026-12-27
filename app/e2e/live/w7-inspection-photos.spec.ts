/** W7 (8.2.4) — inspection photos are added to a job card and shown on it.
 *
 *  How the app actually runs this (a wording difference recorded in the PR):
 *  a photo never attaches to the job card directly — it attaches to an
 *  *inspection finding* on the card (a failed checklist point), and the card
 *  then shows it. So this spec fails a checklist point on the inspection
 *  screen, adds evidence to the finding, and proves the photo is on the card:
 *  the thumbnail strip on the inspection screen, the "Inspection evidence"
 *  list on `/job-detail`, and the API's own media rows.
 *
 *  The technician login drives the screen — `jobcards:e` is the grant both
 *  the finding and the upload check. Setup creates the card and moves it to
 *  the inspection stage through the API as the e2e owner.
 */
import { apiToken, expect, test, uniq } from './fixtures'
import { e2eAdvanceJob, e2eCreateJob, e2eTechnicianRowId, E2E_LOGIN, E2E_SEED, signInTo } from './e2e-org'

/** A 1×1 PNG, the same known-good bytes the lane's full-flow spec uploads. */
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

test.describe('W7 — inspection photos are added to a job card and shown on it', () => {
  test('fail a checklist point, add evidence, and read the photo back on the job card', async ({ page, request }, testInfo) => {
    test.setTimeout(150_000)

    const stamp = uniq(testInfo)
    const token = await apiToken(request, E2E_LOGIN.owner)

    /* ── Setup: a card at the inspection stage, on the seeded customer. */
    const customers = await request.get('/api/v1/customers?pageSize=100', {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(customers.status(), 'read customers').toBe(200)
    const salim = ((await customers.json()) as { rows: { name: string; _id: string }[] }).rows.find(
      (row) => row.name === E2E_SEED.customerSalim,
    )
    expect(salim, 'the seeded customer exists').toBeTruthy()

    const job = await e2eCreateJob(request, 'owner', {
      customerName: E2E_SEED.customerSalim,
      customerId: salim!._id,
      vehicleLabel: E2E_SEED.vehicleSalim,
      assignedTechId: await e2eTechnicianRowId(request),
    })
    await e2eAdvanceJob(request, 'owner', job._id, 'inspection')

    /* ── The inspection screen, as the technician who holds jobcards:e. */
    await signInTo(page, E2E_LOGIN.technician, /\/technician-portal/)
    await page.goto(`/workshop-inspection?id=${encodeURIComponent(job.id)}`)
    await expect(page.getByRole('heading', { name: 'Multi-point inspection' })).toBeVisible()

    // Mark the first checklist point for repair: the radiogroup is named
    // "<point> — <system>"; the verdict buttons are radios.
    const firstCheck = page.getByRole('radiogroup', { name: /Oil Level — Engine & Transmission/ })
    await firstCheck.getByRole('radio', { name: 'Needs repair', exact: true }).click()

    // Needs repair records Attention and opens the severity; Urgent raises it.
    await page.getByRole('button', { name: 'Urgent', exact: true }).click()

    // The finding's notes-and-evidence drawer opens from its chevron.
    await page.getByRole('button', { name: 'Notes and evidence' }).click()

    // The evidence strip keeps a screen-reader-only file input beside the
    // visible camera button (both carry the same label, so the role query
    // would be ambiguous). Setting the file on the input directly is the
    // path the button itself drives.
    const upload = page.waitForResponse(
      (response) => response.url().includes('/media?stage=') && response.request().method() === 'POST',
    )
    await page.locator('input[type="file"]').setInputFiles({ name: 'oil-level.png', mimeType: 'image/png', buffer: PHOTO })
    expect((await upload).status(), 'the evidence upload').toBe(201)

    // The thumbnail the strip now draws for the finding's evidence.
    const thumb = page.getByRole('button', { name: 'Photo — Before', exact: true })
    await expect(thumb).toBeVisible()
    // The picture itself: the page's security policy once refused it, and the
    // button around a broken image passed all the same.
    await expect
      .poll(() => thumb.locator('img').evaluate((img) => (img as HTMLImageElement).naturalWidth), { message: 'the photo is drawn' })
      .toBeGreaterThan(0)
    /* A card link takes a technician to their own job page (RT5), so the
     * card's evidence is read from the front office. */
    await page.context().clearCookies()
    await page.evaluate(() => localStorage.clear())
    await signInTo(page, E2E_LOGIN.owner, /\/dashboard/)

    /* ── The photo is on the job card: /job-detail's evidence list. */
    await page.goto(`/job-detail?id=${encodeURIComponent(job.id)}`)
    await expect(page.getByRole('heading', { name: 'Inspection evidence' })).toBeVisible()
    // The list names the file "Photo · Before" (a middle dot, not the strip's
    // em dash) with its size beside it.
    await expect(page.getByText('Photo · Before').first()).toBeVisible()

    /* ── The server's own record: one media row on the card. */
    const media = await request.get(`/api/v1/inspection-media?filter[jobCardId]=${encodeURIComponent(job._id)}&pageSize=100`, {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(media.status(), 'read inspection media').toBe(200)
    const rows = ((await media.json()) as { rows: { kind: string; stage: string; jobCardId: string; sizeBytes: number }[] }).rows
    expect(rows).toHaveLength(1)
    expect(rows[0]!.kind).toBe('photo')
    expect(rows[0]!.stage).toBe('before')
    expect(rows[0]!.jobCardId).toBe(job._id)
    expect(rows[0]!.sizeBytes).toBe(PHOTO.length)
  })
})
