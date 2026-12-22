import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { JobCardDetail } from '@/screens/workshop/JobCardDetail'
import { JOBS } from '@/data/generated/tables'
import { renderWithProviders } from '../helpers/render'

const FIRST = JOBS[0]

/** 4.2.1 — a panel whose read this role may not make says so.
 *
 *  The technician opens the job card to work on it and holds no `invoices`
 *  grant at all, so the server refuses the invoice and its lines. The panels
 *  behind those reads used to answer "not invoiced yet" and "no parts
 *  recorded" — claims about the card that nobody had established — or spin
 *  against a refusal that was never going to change. */
describe('Job card — a panel the role may not read', () => {
  it('says so on the invoice-backed panels instead of claiming the card is empty', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'technician' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    // The parts panel and the totals panel both stand on an unread invoice.
    expect(screen.getAllByText('Permission Denied').length).toBeGreaterThan(0)
    expect(screen.queryByText('Not invoiced yet')).not.toBeInTheDocument()
    expect(screen.queryByText('No parts recorded')).not.toBeInTheDocument()
  })

  it('leaves a role that may read the invoice the real empty state', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'owner' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    // Nothing is denied here, so the card keeps saying what it knows.
    expect(screen.getByText('Not invoiced yet')).toBeInTheDocument()
    expect(screen.queryByText('Permission Denied')).not.toBeInTheDocument()
  })
})
