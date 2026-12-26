import { afterEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { WorkshopQC } from '@/screens/workshop/WorkshopQC'
import { repository, type QualityControlRow } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** 4.4.1 (RQ4) — the QC page shows the result already recorded for the card.
 *
 *  The screen used to hold the answers in local state and never read the
 *  record back, so opening the QC screen of a card that had already been
 *  checked showed an empty checklist — as though nothing had been recorded.
 *  The record is the server's row: what was checked, as the inspector saw it,
 *  and the decision. It is shown read-only, because an attempt is not a draft. */
const SEEDED: QualityControlRow[] = []

function seedAttempt(row: Partial<QualityControlRow> & { jobCardId: string }): void {
  SEEDED.push(...seedFixtureRows(repository.qualityControl, [row as QualityControlRow]))
}

afterEach(() => {
  removeFixtureRows(repository.qualityControl, (row) => SEEDED.some((s) => s.id === row.id))
  SEEDED.length = 0
})

async function theCard(): Promise<{ id: string; ref: string }> {
  const { rows } = await repository.jobs.list()
  const job = rows[0]
  return { id: job.id, ref: job._id ?? job.id }
}

describe('the QC screen and the result already recorded', () => {
  it('shows the attempt on file, read-only', async () => {
    const card = await theCard()
    seedAttempt({
      id: 'QC-ATT-01',
      jobCardId: card.ref,
      status: 'passed',
      passed: true,
      result: 'pass',
      inspectedBy: '01USER0000000000000000000Q',
      inspectedByName: 'QC Inspector',
      inspectedAt: '2026-12-20T10:00:00.000Z',
      notes: 'Everything checked and signed off.',
      roadTestM: 6400,
      odometerAfterKm: 48216,
      checklist: [
        { key: 'repair_verified', label: 'Repair Verified', passed: true },
        { key: 'test_drive', label: 'Test Drive', passed: true },
      ],
    })

    renderWithProviders(<WorkshopQC />, { route: `/workshop-qc?id=${card.id}`, role: 'qc' })

    const record = await screen.findByTestId('qc-saved-result')
    expect(record).toHaveTextContent('Recorded result')
    expect(record).toHaveTextContent('Passed')
    expect(record).toHaveTextContent('Repair Verified')
    expect(record).toHaveTextContent('Test Drive')
    expect(record).toHaveTextContent('QC Inspector')
    expect(record).not.toHaveTextContent('01USER0000000000000000000Q')
    expect(record).toHaveTextContent('6.4 km')
    expect(record).toHaveTextContent('48,216 km')
    // Read-only: the record says so on its face.
    expect(record).toHaveTextContent('This result has already been recorded and cannot be changed here.')
  })

  it('shows no record for a card that has none', async () => {
    const card = await theCard()
    renderWithProviders(<WorkshopQC />, { route: `/workshop-qc?id=${card.id}`, role: 'qc' })

    await screen.findByRole('heading', { name: /Quality Check/ })
    expect(screen.queryByTestId('qc-saved-result')).toBeNull()
  })
})
