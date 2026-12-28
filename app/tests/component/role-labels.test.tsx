// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { ServiceBadge, StatusBadge } from '@/components/ui/Badge'
import { AccountingMenu } from '@/screens/accounting/AccountingMenu'
import { when } from '@/screens/workshop-ops/OpsKit'
import { JobCardCode } from '@/components/ui/RecordLabel'
import { repository } from '@/data/repository'
import { RepositoryError } from '@/data/repository/types'
import { formatDate } from '@/lib/format'
import { arabic, renderWithProviders } from '../helpers/render'

describe('the shared date formatter', () => {
  const ISO = '2026-07-15T09:00:00Z'

  it('keeps Arabic on the Gregorian calendar with Latin digits', () => {
    expect(formatDate(ISO, 'ar')).toContain('2026')
    for (const text of [formatDate(ISO, 'ar'), when(ISO, 'ar')]) expect(text).not.toMatch(/[\u0660-\u0669]/)
    expect(formatDate(ISO, 'en')).toContain('Jul 15, 2026')
    /* The workshop screens keep their day-first, 24-hour English. */
    expect(when('2026-07-15T12:00:00', 'en')).toMatch(/^15 Jul, 12:00$/)
  })
})

describe('a status chip with no label of its own', () => {
  it('translates the value', () => {
    renderWithProviders(
      <>
        <StatusBadge value="in_progress" />
        <ServiceBadge value="maintenance" />
      </>,
      { language: 'ar' },
    )
    for (const key of ['in progress', 'maintenance']) {
      expect(arabic(key), key).not.toBe(key)
      expect(screen.getByText(arabic(key))).toBeInTheDocument()
    }
  })
})

describe('AccountingMenu on a screen reached from outside accounting', () => {
  it('offers reception no link to a section it cannot open', () => {
    renderWithProviders(<AccountingMenu active="accounting" />, { role: 'frontdesk' })
    const nav = screen.getByRole('navigation', { name: 'Accounting menu' })
    expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/invoices'])
  })
})

describe('a record pointed at by its key', () => {
  const RECORD_ID = '01JQC000000000000000000002'
  const jobs = repository.jobs
  afterEach(() => vi.restoreAllMocks())

  it('resolves a record that no list page was asked for', async () => {
    const list = vi.spyOn(jobs, 'list')
    const get = vi.spyOn(jobs, 'get').mockResolvedValue({ _id: RECORD_ID, id: 'JC-9001' } as never)
    renderWithProviders(<><JobCardCode id={RECORD_ID} /><JobCardCode id={RECORD_ID} /></>)
    expect(await screen.findAllByText('JC-9001')).toHaveLength(2)
    expect(get).toHaveBeenCalledTimes(1)
    expect(list).not.toHaveBeenCalled()
    expect(screen.queryByText(RECORD_ID)).toBeNull()
  })

  it('does not call a record unavailable while it is loading', () => {
    vi.spyOn(jobs, 'get').mockReturnValue(new Promise(() => {}))
    renderWithProviders(<JobCardCode id={RECORD_ID} />)
    expect(screen.getByText('…')).toBeInTheDocument()
    expect(screen.queryByText('Not available')).toBeNull()
  })

  it('tells a failed request apart from a missing record', async () => {
    vi.spyOn(jobs, 'get').mockRejectedValue(new RepositoryError('internal', 'boom'))
    renderWithProviders(<JobCardCode id={RECORD_ID} />)
    expect(await screen.findByText('Could not load')).toBeInTheDocument()
    expect(screen.queryByText('Not available')).toBeNull()
  })

  it.each(['not_found', 'forbidden'] as const)('says not available when the answer is %s', async (code) => {
    vi.spyOn(jobs, 'get').mockRejectedValue(new RepositoryError(code, 'no'))
    renderWithProviders(<JobCardCode id={RECORD_ID} />)
    expect(await screen.findByText('Not available')).toBeInTheDocument()
    expect(screen.queryByText(RECORD_ID)).toBeNull()
  })

  it('leaves a code that is already readable', () => {
    renderWithProviders(<JobCardCode id="JC-1042" />)
    expect(screen.getByText('JC-1042')).toBeInTheDocument()
  })
})
