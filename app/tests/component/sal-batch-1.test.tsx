import { afterEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { removeFixtureRows, repository, seedFixtureRows } from '@/data/repository'
import { LeadPipeline } from '@/screens/crm/pipeline'
import { LeadDetail } from '@/screens/crm/LeadDetail'
import { STAGE_TONE, Tone } from '@/screens/crm/shared'
import { renderWithProviders } from '../helpers/render'

const LEAD_NAME = 'SAL-02 incomplete lead row'

afterEach(() => {
  removeFixtureRows(repository.leads, (row) => row.name === LEAD_NAME)
})

describe('SAL Batch 1 — row rendering', () => {
  it('SAL-02-created-lead-row-has-normalized-display-values', async () => {
    seedFixtureRows(repository.leads, [
      {
        name: LEAD_NAME,
        stage: 'new',
      } as never,
    ])

    renderWithProviders(<LeadPipeline />, { role: 'owner' })

    const row = await screen.findByRole('button', { name: new RegExp(LEAD_NAME) })
    expect(row).toBeInTheDocument()
    // `0.00 SAR` — the one money format the Workshop Flow design set for the
    // whole app (Money.tsx: "every money figure reads one way").
    expect(row).toHaveTextContent('0.00 SAR')
  })

  it('SAL-02 lead detail tolerates an incomplete stage value', async () => {
    seedFixtureRows(repository.leads, [{ name: LEAD_NAME } as never])

    renderWithProviders(<LeadDetail />, {
      role: 'owner',
      route: `/lead-detail?name=${encodeURIComponent(LEAD_NAME)}`,
    })

    expect(await screen.findByRole('heading', { name: LEAD_NAME })).toBeInTheDocument()
    expect(screen.getAllByText('Unknown').length).toBeGreaterThan(0)
  })

  it('Tone has an intentional fallback for a missing display value', () => {
    renderWithProviders(<Tone value={undefined} palette={STAGE_TONE} />, { role: 'owner' })
    expect(screen.getByText('Unknown')).toBeInTheDocument()
  })
})
