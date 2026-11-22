import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { renderWithProviders, arabic } from '../helpers/render'

/** Customer app · Profile. Session-backed by design: the name and role come
 *  from the signed-in session, the rows only navigate, sign-out leaves the app. */

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

async function mount(language: 'en' | 'ar' = 'en') {
  const { CustomerAppProfile } = await import('@/screens/customer-app/CustomerApp')
  return renderWithProviders(
    <Routes>
      <Route path="/customer-app/profile" element={<CustomerAppProfile />} />
      <Route path="*" element={<Where />} />
    </Routes>,
    { role: 'customer', route: '/customer-app/profile', language },
  )
}

describe('CustomerAppProfile', () => {
  it('opens the wallet from its row', async () => {
    await mount()
    await userEvent.click(screen.getByText('Wallet'))
    expect(screen.getByTestId('where')).toHaveTextContent('/customer-app/wallet')
  })

  it('opens orders, insurance and loans from their rows', async () => {
    for (const [label, path] of [
      ['My Orders', '/customer-app/orders'],
      ['Insurance', '/customer-app/insurance'],
      ['Loans', '/customer-app/loans'],
    ] as const) {
      const view = await mount()
      await userEvent.click(screen.getByText(label))
      expect(screen.getByTestId('where')).toHaveTextContent(path)
      view.unmount()
    }
  })

  it('signing out leaves the customer app for the login screen', async () => {
    await mount()
    await userEvent.click(screen.getByText('Logout'))
    expect(screen.getByTestId('where')).toHaveTextContent('/login')
  })

  it('renders the rows in Arabic', async () => {
    await mount('ar')
    expect(screen.getByText(arabic('Wallet'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Logout'))).toBeInTheDocument()
  })
})
