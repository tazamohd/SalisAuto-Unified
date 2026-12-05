import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { DiagnosticReport } from '@/screens/workshop/DiagnosticReport'
import { repository, type Collection } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** The diagnostic report's scope (D-DiagnosticReport).
 *
 *  The five `diag_*` collections carry `jobCardId` since 0174, and the screen
 *  sends it as a filter — so the server returns the named card's rows alone,
 *  under the caller's own tenant, every page of them — where it used to fetch
 *  the whole organization's diagnostics and filter page one in the browser.
 *  This suite pins the two halves the screen owns:
 *
 *   1. **The read is scoped on the server.** With a card named in the URL,
 *      every one of the five reads carries `filter[jobCardId]`, and only that
 *      card's records are rendered. With no card named, no filter is sent.
 *   2. **The guard holds even when the server ignores the filter.** A server
 *      that has not been migrated returns everything; a row that names
 *      another card, or names none at all, is still never presented as the
 *      selected card's finding.
 *
 *  The server's own half — two cards in one tenant and one in another, a
 *  record past page one, unlinked rows — is `server/tests/diagnostic-report-
 *  scope.test.ts`. Nothing here calls a provider: the rows are seeded into
 *  the fixture repository, and the one stubbed read stands in for a server
 *  that has not been migrated. */

const diagRows = repository.diagFindings as unknown as Collection<Record<string, unknown>>

/** A finding that names the job card it belongs to. */
function finding(findingText: string, jobCardId?: string): Record<string, unknown> {
  return {
    dtc: 'P0100',
    finding: findingText,
    ar: '',
    system: 'Engine',
    ar_system: 'المحرك',
    severity: 'critical',
    evidence: 'reading',
    ...(jobCardId ? { jobCardId } : {}),
  }
}

beforeEach(() => {
  setViewportWidth(1280)
})

afterEach(() => {
  vi.restoreAllMocks()
  removeFixtureRows(diagRows, (row) => String(row.finding ?? '').startsWith('Scoped finding'))
})

describe('DiagnosticReport — the report is scoped to the job card the URL names', () => {
  it('shows the selected card\'s findings and no other card\'s', async () => {
    seedFixtureRows(diagRows, [
      finding('Scoped finding for JOB-A', 'JOB-A'),
      finding('Scoped finding for JOB-B', 'JOB-B'),
    ])

    renderWithProviders(<DiagnosticReport />, {
      role: 'advisor',
      route: '/diagnostic-report?jobCardId=JOB-A',
    })

    expect(await screen.findByText('Scoped finding for JOB-A')).toBeInTheDocument()
    expect(screen.queryByText('Scoped finding for JOB-B')).not.toBeInTheDocument()
    /* The card the report is about is named, so the reader knows whose car
     * these findings are. */
    expect(screen.getByText('JOB-A')).toBeInTheDocument()
    expect(
      screen.getByText('Only records linked to the selected job card are shown in this report.'),
    ).toBeInTheDocument()
  })

  it('keeps another card\'s finding and an unlinked one out, even when the server ignores the filter', async () => {
    /* A server that has not been migrated has no column to filter on and
     * answers with everything it has. The guard is what keeps that from
     * becoming another car's report. */
    const rows = [
      finding('Finding for JOB-A', 'JOB-A'),
      finding('Finding for JOB-B', 'JOB-B'),
      finding('Unlinked finding from before the migration'),
    ]
    vi.spyOn(repository.diagFindings, 'list').mockResolvedValue({
      rows,
      page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 },
    } as never)

    renderWithProviders(<DiagnosticReport />, {
      role: 'advisor',
      route: '/diagnostic-report?jobCardId=JOB-A',
    })

    expect(await screen.findByText('Finding for JOB-A')).toBeInTheDocument()
    expect(screen.queryByText('Finding for JOB-B')).not.toBeInTheDocument()
    expect(screen.queryByText('Unlinked finding from before the migration')).not.toBeInTheDocument()
  })

  it('sends the job card as a filter on all five reads, so the server scopes the report', async () => {
    const spies = (['diagStages', 'diagFindings', 'diagParts', 'diagLabour', 'diagCopies'] as const).map(
      (key) => [key, vi.spyOn(repository[key], 'list')] as const,
    )

    renderWithProviders(<DiagnosticReport />, {
      role: 'advisor',
      route: '/diagnostic-report?jobCardId=JOB-A',
    })

    for (const [key, list] of spies) {
      await waitFor(() => expect(list, key).toHaveBeenCalled())
      /* Every read the screen made carried the card, and only the card. */
      expect(list.mock.calls.length, key).toBeGreaterThan(0)
      for (const [query] of list.mock.calls) {
        expect((query as { filter?: Record<string, unknown> }).filter, key).toEqual({ jobCardId: 'JOB-A' })
      }
    }
  })

  it('sends no filter when no card is named, and the report says so', async () => {
    const spies = (['diagStages', 'diagFindings', 'diagParts', 'diagLabour', 'diagCopies'] as const).map(
      (key) => [key, vi.spyOn(repository[key], 'list')] as const,
    )

    renderWithProviders(<DiagnosticReport />, { role: 'advisor', route: '/diagnostic-report' })

    expect(await screen.findByText('This report is not scoped to a job card.')).toBeInTheDocument()
    for (const [key, list] of spies) {
      await waitFor(() => expect(list, key).toHaveBeenCalled())
      for (const [query] of list.mock.calls) {
        expect((query as { filter?: Record<string, unknown> }).filter?.jobCardId, key).toBeUndefined()
      }
    }
  })

  it('says so when no card is named, rather than reading as one job\'s report', async () => {
    seedFixtureRows(diagRows, [
      finding('Scoped finding for JOB-A', 'JOB-A'),
      finding('Scoped finding for JOB-B', 'JOB-B'),
    ])

    renderWithProviders(<DiagnosticReport />, { role: 'advisor', route: '/diagnostic-report' })

    expect(await screen.findByText('Scoped finding for JOB-A')).toBeInTheDocument()
    expect(screen.getByText('Scoped finding for JOB-B')).toBeInTheDocument()
    expect(screen.getByText('This report is not scoped to a job card.')).toBeInTheDocument()
  })

  it('names the scope in Arabic too', async () => {
    renderWithProviders(<DiagnosticReport />, {
      role: 'advisor',
      route: '/diagnostic-report',
      language: 'ar',
    })

    expect(
      await screen.findByText(arabic('This report is not scoped to a job card.')),
    ).toBeInTheDocument()
    expect(screen.queryByText('This report is not scoped to a job card.')).not.toBeInTheDocument()
  })

  it('offers no way to write a record when there is no API behind the build', async () => {
    /* The fixture repository cannot record anything (the write path refuses
     * with `unsupported`), so the report shows no control it could not honour.
     * The write path itself is `workshop-diagnostic-write.test.tsx`. */
    renderWithProviders(<DiagnosticReport />, { role: 'advisor', route: '/diagnostic-report?jobCardId=JOB-A' })
    await screen.findByText('Only records linked to the selected job card are shown in this report.')
    for (const name of ['Add stage', 'Add finding', 'Add part', 'Add labour', 'Add copy']) {
      expect(screen.queryByRole('button', { name }), name).not.toBeInTheDocument()
    }
  })
})
