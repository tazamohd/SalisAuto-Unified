import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { UsersTeams } from '@/screens/admin/UsersTeams'
import { RoleManagement } from '@/screens/settings/RoleManagement'

/** The error states added to live-only reads that do not go through
 *  `useCollection` (BLK-013 pack U): the staff list behind Users & Teams and
 *  Role Management, the audit trail, and the insurance and loan summaries.
 *
 *  Each used to render a failed read as an empty state or as orange text with
 *  no way back. Now a failure is an alert whose Retry re-issues the same read.
 */

const listStaff = vi.hoisted(() => vi.fn())
const auditList = vi.hoisted(() => vi.fn())
const claimsSummary = vi.hoisted(() => vi.fn())
const loansSummary = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    auditLogApi: { list: auditList },
    productReports: { insuranceClaimsSummary: claimsSummary, loansSummary },
  }
})

vi.mock('@/screens/admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/admin/api')>()
  return { ...actual, listStaff }
})

afterEach(() => vi.clearAllMocks())

async function retryFrom(text: string) {
  const alert = (await screen.findAllByRole('alert')).find((el) => el.textContent?.includes(text))
  expect(alert, text).toBeDefined()
  fireEvent.click(within(alert!).getByRole('button', { name: /Retry/ }))
}

describe('live error states', () => {
  it('Users & Teams: a failed staff read retries rather than reading as an empty directory', async () => {
    listStaff.mockRejectedValueOnce(new Error('The staff service is down.')).mockResolvedValue([])
    const { UsersTeams } = await import('@/screens/admin/UsersTeams')
    renderScreen(UsersTeams, { role: 'owner' })
    await retryFrom('Could not load staff')
    await waitFor(() => expect(listStaff).toHaveBeenCalledTimes(2))
  })

  it('Role Management: the staff counts fail as an alert with Retry, and the roles still render', async () => {
    listStaff.mockRejectedValueOnce(new Error('The staff service is down.')).mockResolvedValue([])
    const { RoleManagement } = await import('@/screens/settings/RoleManagement')
    renderScreen(RoleManagement, { role: 'owner' })
    expect(await screen.findByText('Owner / CEO')).toBeInTheDocument()
    await retryFrom('Could not load staff')
    await waitFor(() => expect(listStaff).toHaveBeenCalledTimes(2))
  })

  it('Audit Log: a failed read is an error, not "No audit entries"', async () => {
    auditList.mockRejectedValueOnce(new Error('boom')).mockResolvedValue([])
    const { AuditLog } = await import('@/screens/admin/AuditLog')
    renderScreen(AuditLog, { role: 'owner' })
    await retryFrom('The audit trail could not be loaded')
    await waitFor(() => expect(auditList).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('No audit entries')).toBeInTheDocument()
  })

  it('Insurance and Loan reports: a failed summary retries instead of showing the no-API card', async () => {
    claimsSummary.mockRejectedValue(new Error('claims down'))
    loansSummary.mockRejectedValue(new Error('loans down'))
    const { InsuranceReports, LoanReports } = await import('@/screens/accounting/GapReports')

    const first = renderScreen(InsuranceReports, { role: 'accountant' })
    await retryFrom('The claim summary could not be loaded.')
    await waitFor(() => expect(claimsSummary).toHaveBeenCalledTimes(2))
    first.unmount()

    renderScreen(LoanReports, { role: 'accountant' })
    await retryFrom('The loan summary could not be loaded.')
    await waitFor(() => expect(loansSummary).toHaveBeenCalledTimes(2))
  })
})
