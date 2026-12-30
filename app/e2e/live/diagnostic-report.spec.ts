/** The Diagnostic Report's write path through a real browser, API and database
 *  (D-DiagnosticReport, `POST /job-cards/:id/diagnostic-…`).
 *
 *  The server's own half is `server/tests/diagnostics-write.test.ts` and the
 *  screen's is `app/tests/component/workshop-diagnostic-write.test.tsx`. What
 *  only this lane can prove is the three of them together:
 *
 *    - a person signs in, opens the report of one job card and records one of
 *      each kind — a routing entry, a finding, a part, a labour line and a
 *      copy — through the form, and each appears on the report as it is saved;
 *    - the job is reopened (a full reload, a fresh read from the API) and every
 *      record is still there, under the card it was written against;
 *    - the job beside it shows none of it: the same report about another card,
 *      and not one of the five records is on it.
 *
 *  The cards are created through the API for setup. Assertions go through the
 *  UI, as everywhere in this lane. Each record's main text carries the run's
 *  stamp, so a retry never shows a record left by an earlier attempt, and the
 *  rows can be found in PostgreSQL afterwards by the same stamp. */
import { apiCreateJob, apiToken, expect, test, uniq } from './fixtures'

interface Record {
  button: string
  /** Field label → what goes into it. */
  fields: Record<string, string>
  /** The label whose text is the record's own, and what the report shows. */
  text: string
}

const CHOICES = new Set(['Severity', 'Status', 'Desk'])

const RECORDS: Record[] = [
  { button: 'Add finding', text: 'Finding', fields: { Finding: 'Worn front pads', System: 'Brakes', Severity: 'critical' } },
  {
    button: 'Add part',
    text: 'Part',
    fields: { 'Part number': 'BP-TC-2101', Part: 'Brake pads — front', Qty: '2', 'Unit price (SAR)': '420.50' },
  },
  { button: 'Add labour', text: 'Task', fields: { Task: 'Fit front pads', Hours: '1.5', 'Rate (SAR per hour)': '150' } },
  { button: 'Add copy', text: 'Sent to', fields: { 'Sent to': 'Parts store', Status: 'sent' } },
  {
    button: 'Add stage',
    text: 'Stage',
    fields: { Desk: 'technician', Stage: 'Parts ordered', Owner: 'Saeed Al-Zahrani', Action: 'Order parts' },
  },
]

test('records made against one job card are on that card’s report after a reopen, and on no other card’s', async ({ page, request, signIn }) => {
  const stamp = uniq(test.info())
  const shown = (record: Record) => `${record.fields[record.text]} ${stamp}`
  const token = await apiToken(request)
  const cardA = await apiCreateJob(request, token, { customerName: `Diagnostic write A ${stamp}`, vehicleLabel: 'Toyota Camry 2022' })
  const cardB = await apiCreateJob(request, token, { customerName: `Diagnostic write B ${stamp}`, vehicleLabel: 'Honda Accord 2021' })

  await signIn(page)
  await page.goto(`/diagnostic-report?jobCardId=${cardA._id}`)
  await expect(page.getByText('Only records linked to the selected job card are shown in this report.')).toBeVisible()

  for (const record of RECORDS) {
    await page.getByRole('button', { name: record.button, exact: true }).click()
    for (const [label, value] of Object.entries(record.fields)) {
      const control = page.getByLabel(label, { exact: true })
      const text = label === record.text ? shown(record) : value
      /* A choice is picked; everything else is typed. */
      if (CHOICES.has(label)) await control.selectOption(text)
      else await control.fill(text)
    }
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    /* Saved: the form closes and the report, refetched, shows the record. */
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0)
    await expect(page.getByText(shown(record)).first()).toBeVisible()
  }

  /* Reopen the job: a full reload reads everything back from the API. */
  await page.reload()
  for (const record of RECORDS) {
    await expect(page.getByText(shown(record)).first()).toBeVisible()
  }

  /* The job beside it: the same report about another card holds none of it. */
  await page.goto(`/diagnostic-report?jobCardId=${cardB._id}`)
  await expect(page.getByText(cardB._id)).toBeVisible()
  for (const record of RECORDS) {
    await expect(page.getByText(shown(record))).toHaveCount(0)
  }

  /* And back on the first job they are all still there: five records, one
   * card, after three reads of it. */
  await page.goto(`/diagnostic-report?jobCardId=${cardA._id}`)
  for (const record of RECORDS) {
    await expect(page.getByText(shown(record)).first()).toBeVisible()
  }
})
