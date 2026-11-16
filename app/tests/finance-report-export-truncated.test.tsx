import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen } from './helpers/render'

/** With an API, the server caps one export (X-Export-Truncated). The screen must
 *  not hand over a short file as if it were the whole list. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'http://api.test',
}))
vi.mock('../src/screens/accounting/reporting', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/screens/accounting/reporting')>()),
  downloadCsv: vi.fn(() => true),
}))
const { ReportExport } = await import('@/screens/finance/ReportExport')

function stubFetch(truncated: boolean) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('id,cust\r\nINV-1,Acme\r\n', { status: 200, headers: truncated ? { 'X-Export-Truncated': 'true' } : {} })),
  )
}

describe('ReportExport against the API', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('says the file is incomplete when the server truncated it', async () => {
    stubFetch(true)
    const user = userEvent.setup()
    renderScreen(ReportExport, { role: 'accountant' })
    await user.click(screen.getByRole('button', { name: /^export .*csv/i }))
    await waitFor(() => expect(screen.getByText(/is incomplete/)).toBeInTheDocument())
  })

  it('stays quiet when the export is whole', async () => {
    stubFetch(false)
    const user = userEvent.setup()
    renderScreen(ReportExport, { role: 'accountant' })
    await user.click(screen.getByRole('button', { name: /^export .*csv/i }))
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(screen.queryByText(/is incomplete/)).toBeNull()
  })
})
