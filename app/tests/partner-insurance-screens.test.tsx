/** The insurer claims portal on screen: the seven boards over the demo store
 *  (there is no live route for any of them), plus the bound shell and the
 *  barrel that registers them.
 *
 *  The demo store is one module-wide instance, as in the app, so every test
 *  that acts also takes its Undo — which is itself the behaviour under test:
 *  the line returns to its action in place. */
import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'
import { insurerPortalApi } from '@/data/repository/apis-insurer-portal'
import { SCREENS } from '@/screens/domains/partner-insurance'
import { InsurerHome } from '@/screens/partner/insurance/InsurerHome'
import { InsurerClaims } from '@/screens/partner/insurance/InsurerClaims'
import { InsurerClaimDetail } from '@/screens/partner/insurance/InsurerClaimDetail'
import { InsurerNetwork } from '@/screens/partner/insurance/InsurerNetwork'
import { InsurerPayments } from '@/screens/partner/insurance/InsurerPayments'
import { InsurerSettings } from '@/screens/partner/insurance/InsurerSettings'
import { InsurerSurvey } from '@/screens/partner/insurance/InsurerSurvey'
import { InsurerShell, INSURER_ROUTES } from '@/screens/partner/insurance/shell'

const undoFromToast = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
}

describe('Insurer portal screens', () => {
  it('runs on the demo client in the test build', () => {
    expect(insurerPortalApi.mode).toBe('demo')
  })

  describe('home', () => {
    it('shows the dashboard, the month and the shortcuts', async () => {
      renderWithProviders(<InsurerHome />, { route: INSURER_ROUTES.home })
      expect(await screen.findByText('CLM-26-55120 · Abdulrahman Al-Shehri')).toBeTruthy()
      expect(screen.getByRole('heading', { level: 1, name: 'Claims dashboard' })).toBeTruthy()
      expect(screen.getByText('5,860.00')).toBeTruthy()
      expect(screen.getByText('214,300.00')).toBeTruthy()
      expect(screen.getByRole('link', { name: /CLM-26-55120/ }).getAttribute('href')).toBe(INSURER_ROUTES.claim)
      expect(screen.getByRole('link', { name: /Workshop network/ }).getAttribute('href')).toBe(INSURER_ROUTES.network)
    })

    it('filters to the claims waiting for a surveyor', async () => {
      renderWithProviders(<InsurerHome />, { route: INSURER_ROUTES.home })
      await screen.findByText('CLM-26-55120 · Abdulrahman Al-Shehri')
      fireEvent.click(screen.getByRole('button', { name: /^Awaiting a surveyor/ }))
      expect(await screen.findByText('CLM-26-55109 · Mona Al-Anazi')).toBeTruthy()
      expect(screen.queryByText('CLM-26-55120 · Abdulrahman Al-Shehri')).toBeNull()
    })

    it('opens a review in place and Undo brings the action back', async () => {
      renderWithProviders(<InsurerHome />, { route: INSURER_ROUTES.home })
      fireEvent.click(await screen.findByRole('button', { name: 'Review the claim' }))
      expect(await screen.findByText('Review opened')).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Review the claim' })).toBeNull()
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Review the claim' })).toBeTruthy()
    })

    it('approves the suggested estimates in one go', async () => {
      renderWithProviders(<InsurerHome />, { route: INSURER_ROUTES.home })
      fireEvent.click(await screen.findByRole('button', { name: 'Approve 6' }))
      expect(await screen.findByText('6 estimates approved · workshops notified')).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Approve 6' })).toBeNull()
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Approve 6' })).toBeTruthy()
    })

    it('names a record in the reader’s language', async () => {
      renderWithProviders(<InsurerHome />, { route: INSURER_ROUTES.home, language: 'ar' })
      expect(await screen.findByText('CLM-26-55120 · عبدالرحمن الشهري')).toBeTruthy()
    })
  })

  describe('claims', () => {
    it('lists the views and moves between them', async () => {
      renderWithProviders(<InsurerClaims />, { route: INSURER_ROUTES.claims })
      expect(await screen.findByText('CLM-26-55120 · Corolla RUH 3390')).toBeTruthy()
      fireEvent.click(screen.getByRole('tab', { name: 'Under repair' }))
      expect(await screen.findByText('CLM-26-55090 · Camry')).toBeTruthy()
      expect(screen.queryByText('CLM-26-55120 · Corolla RUH 3390')).toBeNull()
      fireEvent.click(screen.getByRole('tab', { name: 'Rejected claims' }))
      expect(await screen.findByText('The policy does not cover own damage')).toBeTruthy()
    })

    it('narrows to the claims whose deadline ends today', async () => {
      renderWithProviders(<InsurerClaims />, { route: INSURER_ROUTES.claims })
      await screen.findByText('CLM-26-55118 · Sonata')
      fireEvent.click(screen.getByRole('button', { name: /^Deadline ends today/ }))
      await waitFor(() => expect(screen.queryByText('CLM-26-55118 · Sonata')).toBeNull())
      expect(screen.getByText('CLM-26-55120 · Corolla RUH 3390')).toBeTruthy()
    })

    it('shows the deadlines and flips an automatic-approval switch', async () => {
      renderWithProviders(<InsurerClaims />, { route: INSURER_ROUTES.claims })
      expect(await screen.findByText('4 hours')).toBeTruthy()
      expect(screen.getByText('7 days')).toBeTruthy()
      const rule = screen.getByRole('switch', { name: 'Automatic rejection of expired policies' })
      expect(rule.getAttribute('aria-checked')).toBe('false')
      fireEvent.click(rule)
      await waitFor(() => expect(rule.getAttribute('aria-checked')).toBe('true'))
      fireEvent.click(rule)
      await waitFor(() => expect(rule.getAttribute('aria-checked')).toBe('false'))
    })

    it('reminds the workshop in place', async () => {
      renderWithProviders(<InsurerClaims />, { route: INSURER_ROUTES.claims })
      fireEvent.click(await screen.findByRole('button', { name: 'Remind the workshop' }))
      expect(await screen.findAllByText('Reminder sent')).not.toHaveLength(0)
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Remind the workshop' })).toBeTruthy()
    })
  })

  describe('claim detail', () => {
    it('shows the estimate, the settlement and the policy', async () => {
      renderWithProviders(<InsurerClaimDetail />, { route: INSURER_ROUTES.claim })
      expect(await screen.findByRole('heading', { level: 1, name: 'CLM-26-55120' })).toBeTruthy()
      expect(screen.getByText('Front right headlamp')).toBeTruthy()
      expect(screen.getByText('We pay the workshop')).toBeTruthy()
      expect(screen.getByText('5,250.00')).toBeTruthy()
      expect(screen.getByText('−500.00')).toBeTruthy()
      expect(screen.getByRole('img', { name: 'Front underside' })).toBeTruthy()
      expect(screen.getByText('Until 14 March 2027')).toBeTruthy()
    })

    it('asks the workshop for a photo of the radiator and Undo takes it back', async () => {
      renderWithProviders(<InsurerClaimDetail />, { route: INSURER_ROUTES.claim })
      fireEvent.click(await screen.findByRole('button', { name: 'Request a photo' }))
      expect(await screen.findAllByText('Front underside photo requested')).not.toHaveLength(0)
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Request a photo' })).toBeTruthy()
    })

    it('sends the decision from the drawer, tells the customer, and Undo reopens it', async () => {
      renderWithProviders(<InsurerClaimDetail />, { route: INSURER_ROUTES.claim })
      fireEvent.click(await screen.findByRole('button', { name: 'The decision' }))
      const dialog = await screen.findByRole('dialog', { name: 'The decision · CLM-26-55120' })
      expect(within(dialog).getByRole('radio', { name: 'Approve the adjusted 5,000.00' }).getAttribute('aria-checked')).toBe('true')
      expect(within(dialog).getByRole('switch', { name: 'Tell the customer the decision on WhatsApp' }).getAttribute('aria-checked')).toBe('true')
      fireEvent.click(within(dialog).getByRole('button', { name: 'Send the decision' }))
      expect(await screen.findByText('Decision sent to the workshop · 5,250.00 after the deductible · customer notified')).toBeTruthy()
      expect(screen.getByText('Decision sent')).toBeTruthy()
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'The decision' })).toBeTruthy()
    })
  })

  describe('network', () => {
    it('lists the workshops with their rating and the agreed prices', async () => {
      renderWithProviders(<InsurerNetwork />, { route: INSURER_ROUTES.network })
      expect(await screen.findByText('Al-Wisam Auto Workshop · Riyadh')).toBeTruthy()
      expect(screen.getByText('4.6')).toBeTruthy()
      expect(screen.getByText('Bodywork hour')).toBeTruthy()
      expect(screen.getByText('150.00')).toBeTruthy()
      expect(screen.getByText('Up to 20%')).toBeTruthy()
    })

    it('filters to the pending invitations and reminds the workshop', async () => {
      renderWithProviders(<InsurerNetwork />, { route: INSURER_ROUTES.network })
      await screen.findByText('Al-Wisam Auto Workshop · Riyadh')
      fireEvent.click(screen.getByRole('button', { name: /^Pending invitations/ }))
      await waitFor(() => expect(screen.queryByText('Al-Wisam Auto Workshop · Riyadh')).toBeNull())
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }))
      expect(await screen.findAllByText('Reminder sent')).not.toHaveLength(0)
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Remind' })).toBeTruthy()
    })

    it('checks the invitation, sends it, and Undo withdraws it', async () => {
      renderWithProviders(<InsurerNetwork />, { route: INSURER_ROUTES.network })
      fireEvent.click(await screen.findByRole('button', { name: 'Invite a workshop' }))
      const dialog = await screen.findByRole('dialog', { name: 'Invite a workshop to the network' })
      const name = within(dialog).getByRole('textbox')
      fireEvent.change(name, { target: { value: '  ' } })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Send the invitation' }))
      expect((await within(dialog).findByRole('alert')).textContent).toBe('Write the workshop’s name.')

      fireEvent.change(name, { target: { value: 'Al-Masar Workshop' } })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Send the invitation' }))
      expect(await screen.findByText('Invitation sent to the workshop on Salis')).toBeTruthy()
      expect(await screen.findByText('Al-Masar Workshop')).toBeTruthy()
      await undoFromToast()
      await waitFor(() => expect(screen.queryByText('Al-Masar Workshop')).toBeNull())
    })
  })

  describe('payments', () => {
    it('moves between ready invoices, payouts and recoveries', async () => {
      renderWithProviders(<InsurerPayments />, { route: INSURER_ROUTES.payments })
      expect(await screen.findByText('Al-Wisam Auto Workshop')).toBeTruthy()
      expect(screen.getByText('264,800.00')).toBeTruthy()
      fireEvent.click(screen.getByRole('tab', { name: 'Payouts' }))
      expect(await screen.findByText('PAY-26-0090')).toBeTruthy()
      fireEvent.click(screen.getByRole('tab', { name: 'Recoveries' }))
      expect(await screen.findByText('Recovery from the at-fault party')).toBeTruthy()
    })

    it('creates one payout for the ready invoices, and Undo reopens the suggestion', async () => {
      renderWithProviders(<InsurerPayments />, { route: INSURER_ROUTES.payments })
      fireEvent.click(await screen.findByRole('button', { name: 'Create the payout' }))
      expect(await screen.findByText('PAY-26-0091 created · awaiting finance approval')).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Create the payout' })).toBeNull()
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Create the payout' })).toBeTruthy()
    })

    it('asks a workshop to correct a differing invoice', async () => {
      renderWithProviders(<InsurerPayments />, { route: INSURER_ROUTES.payments })
      fireEvent.click(await screen.findByRole('button', { name: 'Request a correction' }))
      expect(await screen.findAllByText('Correction requested')).not.toHaveLength(0)
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Request a correction' })).toBeTruthy()
    })
  })

  describe('settings', () => {
    it('shows the team, the authorization limits and the integrations', async () => {
      renderWithProviders(<InsurerSettings />, { route: INSURER_ROUTES.settings })
      expect(await screen.findByText('Hind Al-Juhani')).toBeTruthy()
      fireEvent.click(screen.getByRole('tab', { name: 'Authorization limits' }))
      expect(await screen.findByText('60,000')).toBeTruthy()
      expect(screen.getByText('Committee · two approvals')).toBeTruthy()
      fireEvent.click(screen.getByRole('tab', { name: 'Connections' }))
      expect(await screen.findByText('Najm')).toBeTruthy()
      expect(screen.getAllByText('Integrated')).toHaveLength(3)
    })

    it('checks the invitation, adds the colleague, and Undo removes them', async () => {
      renderWithProviders(<InsurerSettings />, { route: INSURER_ROUTES.settings })
      fireEvent.click(await screen.findByRole('button', { name: 'Invite a colleague' }))
      const dialog = await screen.findByRole('dialog', { name: 'Invite a colleague' })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Send the invitation' }))
      expect((await within(dialog).findByRole('alert')).textContent).toBe('Write the colleague’s name.')

      const [name, email] = within(dialog).getAllByRole('textbox')
      fireEvent.change(name, { target: { value: 'Nawal Al-Dosari' } })
      fireEvent.change(email, { target: { value: 'not-an-email' } })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Send the invitation' }))
      expect((await within(dialog).findByRole('alert')).textContent).toBe('Give a work email address.')

      fireEvent.change(email, { target: { value: 'nawal@aman-insurance.example' } })
      fireEvent.click(within(dialog).getByRole('radio', { name: 'Surveyor' }))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Send the invitation' }))
      expect(await screen.findByText('Invitation sent')).toBeTruthy()
      expect(await screen.findByText('Nawal Al-Dosari')).toBeTruthy()
      await undoFromToast()
      await waitFor(() => expect(screen.queryByText('Nawal Al-Dosari')).toBeNull())
    })
  })

  describe('survey', () => {
    it('holds the report until every photo is taken, then sends it and Undo recalls it', async () => {
      renderWithProviders(<InsurerSurvey />, { route: INSURER_ROUTES.survey })
      expect(await screen.findByText('CLM-26-55120 · Corolla 2021 · RUH 3390')).toBeTruthy()
      expect(screen.getByText('3 photos still needed')).toBeTruthy()
      expect(screen.getByText('Now')).toBeTruthy()
      expect(screen.getByText('4.2 km')).toBeTruthy()

      const send = screen.getByRole('button', { name: 'Send the report' })
      expect(send.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(send)
      expect(screen.queryByText(/Survey report sent/)).toBeNull()

      const headlamp = screen.getByRole('radiogroup', { name: 'Front right headlamp' })
      fireEvent.click(within(headlamp).getByRole('radio', { name: 'Reduce' }))
      await waitFor(() => expect(within(headlamp).getByRole('radio', { name: 'Reduce' }).getAttribute('aria-checked')).toBe('true'))

      for (const label of ['Chassis number', 'Bumper close-up', 'Headlamp close-up']) {
        fireEvent.click(screen.getByRole('button', { name: label }))
      }
      expect(await screen.findByText('All photos complete')).toBeTruthy()
      await waitFor(() => expect(screen.getByRole('button', { name: 'Send the report' }).getAttribute('aria-disabled')).toBe('false'))

      fireEvent.click(screen.getByRole('button', { name: 'Send the report' }))
      expect(await screen.findByText('Survey report sent · approved 5,000.00 · reached the workshop')).toBeTruthy()
      await waitFor(() => expect(screen.getByRole('button', { name: 'Send the report' }).getAttribute('aria-disabled')).toBe('true'))
      await undoFromToast()
      await waitFor(() => expect(screen.getByRole('button', { name: 'Send the report' }).getAttribute('aria-disabled')).toBe('false'))
    })
  })

  describe('shell and barrel', () => {
    it('binds the portal chrome to the insurer routes', () => {
      renderWithProviders(
        <InsurerShell>
          <p>content</p>
        </InsurerShell>,
        { route: INSURER_ROUTES.claims },
      )
      const hrefOf = (name: string) => screen.getAllByRole('link', { name })[0].getAttribute('href')
      expect(hrefOf('Home')).toBe(INSURER_ROUTES.home)
      expect(hrefOf('Claims')).toBe(INSURER_ROUTES.claims)
      expect(hrefOf('Surveys')).toBe(INSURER_ROUTES.survey)
      expect(hrefOf('Payments and settlements')).toBe(INSURER_ROUTES.payments)
      expect(hrefOf('Workshop network')).toBe(INSURER_ROUTES.network)
      expect(hrefOf('Team and settings')).toBe(INSURER_ROUTES.settings)
    })

    it('registers exactly the seven portal screens and the assessor review under the bound shell', () => {
      expect(Object.keys(SCREENS).sort()).toEqual(
        [
          'Insurer-Claim-Detail',
          'Insurer-Claims',
          'Insurer-Home',
          'Insurer-Network',
          'Insurer-Payments',
          'Insurer-Review',
          'Insurer-Settings',
          'Insurer-Survey',
        ].sort(),
      )
      for (const entry of Object.values(SCREENS)) {
        expect(typeof entry === 'function' ? undefined : entry.shell).toBeUndefined()
      }
    })
  })
})
