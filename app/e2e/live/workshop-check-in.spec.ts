/** Live lane: a check-in from the real screen moves one vehicle's mileage —
 *  the one the job card is linked to — and stores the intake on the card
 *  (D-WorkshopCheckIn, 0173).
 *
 *  Two cars that differ in nothing a person could see — same owner, same
 *  label — and a job card linked to one of them. The receiver completes the
 *  check-in through the screen with an odometer reading, a fuel level, a
 *  belonging and the customer's reported issue. The job card, the two
 *  vehicles and the odometer history are then read back from the server: the
 *  linked car took the reading, the twin is untouched, the card holds every
 *  field of the intake, and the stage moved. A second completion of the same
 *  card is refused and changes nothing. */
import { apiCreateCustomer, apiToken, expect, test, uniq, uniquePhone } from './fixtures'

const LABEL = 'Toyota Camry 2022'

async function createVehicle(
  request: import('@playwright/test').APIRequestContext,
  token: string,
  vehicle: { plate: string; customerId: string; ownerName: string; mileageKm: number },
): Promise<{ _id: string; plate: string }> {
  const res = await request.post('/api/v1/vehicles', { headers: { authorization: `Bearer ${token}` }, data: { ...vehicle, plateOther: true, makeModel: LABEL } })
  expect(res.status(), `setup vehicle: ${await res.text()}`).toBe(201)
  return (await res.json()) as { _id: string; plate: string }
}

async function createJob(
  request: import('@playwright/test').APIRequestContext,
  token: string,
  job: { customerName: string; vehicleId: string },
): Promise<{ _id: string; id: string }> {
  const res = await request.post('/api/v1/jobs', {
    headers: { authorization: `Bearer ${token}` },
    data: { ...job, vehicleLabel: LABEL, service: 'maintenance' },
  })
  expect(res.status(), `setup job card: ${await res.text()}`).toBe(201)
  return (await res.json()) as { _id: string; id: string }
}

const get = async (request: import('@playwright/test').APIRequestContext, token: string, path: string) => {
  const res = await request.get(`/api/v1${path}`, { headers: { authorization: `Bearer ${token}` } })
  expect(res.status(), `${path}: ${await res.text()}`).toBe(200)
  return (await res.json()) as Record<string, any>
}

test.describe('Live API — workshop check-in intake', () => {
  test('completing a check-in stores the intake and moves only the linked vehicle’s mileage', async ({ page, signIn }, testInfo) => {
    const stamp = uniq(testInfo)
    const customerName = `Live Check-In ${stamp}`
    const token = await apiToken(page.request)
    const customer = await apiCreateCustomer(page.request, token, { name: customerName, phone: uniquePhone(stamp) })

    /* ---- Two indistinguishable cars: same owner, same label, different
     *      mileages. The card is linked to the first by its id. */
    const linkedPlate = `LK ${stamp.slice(-6)}`
    const twinPlate = `TW ${stamp.slice(-6)}`
    const linked = await createVehicle(page.request, token, { plate: linkedPlate, customerId: customer._id, ownerName: customerName, mileageKm: 40_000 })
    const twin = await createVehicle(page.request, token, { plate: twinPlate, customerId: customer._id, ownerName: customerName, mileageKm: 60_000 })
    const job = await createJob(page.request, token, { customerName, vehicleId: linked._id })

    await signIn(page)

    /* ---- The screen shows the linked car — its plate, and not the twin's. */
    await page.goto(`/workshop-check-in?id=${encodeURIComponent(job.id)}`)
    await expect(page.getByText(linkedPlate)).toBeVisible()
    await expect(page.getByText(twinPlate)).toHaveCount(0)
    await expect(page.getByText('Last reading')).toContainText('40,000 km')

    /* ---- The intake, through the real controls. */
    await page.locator('#odometer').fill('41250')
    await page.getByRole('radio', { name: 'Empty' }).click()
    await page.getByRole('checkbox', { name: 'Documents' }).click()
    await page.getByLabel('Reported Issues').fill('Grinding from the front left when braking')

    /* ---- What was agreed: a time, and the customer's signature drawn on the
     * pad after the condition was filled in. */
    await page.locator('#promised-time').fill(`${new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)}T14:30`)
    const pad = page.getByRole('application', { name: 'Signature pad' })
    await pad.scrollIntoViewIfNeeded()
    const box = (await pad.boundingBox())!
    await page.mouse.move(box.x + 40, box.y + 60)
    await page.mouse.down()
    await page.mouse.move(box.x + 90, box.y + 90, { steps: 5 })
    await page.mouse.move(box.x + 140, box.y + 50, { steps: 5 })
    await page.mouse.up()

    const transitioned = page.waitForResponse((response) => response.request().method() === 'POST' && response.url().includes('/transition'))
    await page.getByRole('button', { name: 'Complete Check-In' }).click()
    expect((await transitioned).status()).toBe(200)
    await expect(page).toHaveURL(/\/workshop-inspection\?id=/)

    /* ---- Read back from the server, after the move. */
    const card = await get(page.request, token, `/jobs/${encodeURIComponent(job.id)}`)
    expect(card).toMatchObject({
      stage: 'inspection',
      vehicleId: linked._id,
      odometerKm: 41_250,
      fuelEighths: 0,
      belongings: ['documents'],
      reportedIssues: 'Grinding from the front left when braking',
    })
    expect(Date.parse(card.promisedAt)).toBeGreaterThan(Date.now())
    const signoffs = await get(page.request, token, `/arrival-signoffs?filter[jobCardId]=${job._id}`)
    expect(signoffs.rows).toHaveLength(1)
    expect(signoffs.rows[0]).toMatchObject({
      signedByName: customerName,
      condition: { odometerKm: 41_250, fuelEighths: 0, belongings: ['documents'], damage: [], photoCount: 0, photoMarks: 0 },
    })
    expect(signoffs.rows[0].svgPath).toMatch(/^M [\d.]+ [\d.]+ L /)

    const linkedAfter = await get(page.request, token, `/vehicles/${linked._id}`)
    const twinAfter = await get(page.request, token, `/vehicles/${twin._id}`)
    expect(linkedAfter.mileageKm, 'the linked car took the reading').toBe(41_250)
    expect(twinAfter.mileageKm, 'the twin is exactly as it was').toBe(60_000)

    const linkedReadings = await get(page.request, token, `/odometer-readings?filter[vehicleId]=${linked._id}`)
    const twinReadings = await get(page.request, token, `/odometer-readings?filter[vehicleId]=${twin._id}`)
    expect(linkedReadings.page.total).toBe(1)
    expect(linkedReadings.rows[0]).toMatchObject({ source: 'checkin', jobCardId: job._id, km: 41_250, flagged: false })
    expect(twinReadings.page.total).toBe(0)

    /* ---- The same completion again: refused, and nothing moves. */
    const again = await page.request.post(`/api/v1/jobs/${encodeURIComponent(job.id)}/transition`, {
      headers: { authorization: `Bearer ${token}` },
      data: { to: 'inspection', intake: { odometerKm: 99_999, fuelLevel: 'full' } },
    })
    expect(again.status()).toBe(422)
    expect((await get(page.request, token, `/vehicles/${linked._id}`)).mileageKm).toBe(41_250)
    expect((await get(page.request, token, `/odometer-readings?filter[vehicleId]=${linked._id}`)).page.total).toBe(1)
    expect((await get(page.request, token, `/jobs/${encodeURIComponent(job.id)}`)).fuelEighths).toBe(0)

    const evidence = {
      job: { id: job.id, _id: job._id },
      linked: { plate: linkedPlate, mileageBefore: 40_000, mileageAfter: linkedAfter.mileageKm },
      twin: { plate: twinPlate, mileageBefore: 60_000, mileageAfter: twinAfter.mileageKm },
      intake: { odometerKm: card.odometerKm, fuelEighths: card.fuelEighths, belongings: card.belongings, reportedIssues: card.reportedIssues },
      repeatStatus: again.status(),
    }
    console.log(`CHECK_IN_INTAKE ${JSON.stringify(evidence)}`)
    await testInfo.attach('check-in-intake', { body: JSON.stringify(evidence, null, 2), contentType: 'application/json' })
    await page.goto(`/job-card-detail?id=${encodeURIComponent(job.id)}`)
    await page.screenshot({ path: testInfo.outputPath('check-in-job-after.png'), fullPage: true })
  })
})
