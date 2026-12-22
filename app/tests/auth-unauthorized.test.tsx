import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Unauthorized } from '@/screens/auth/StatusScreens'
import { SCREENS } from '@/data/generated/screens'
import { roleMeta } from '@/data/rbac'
import { arabic, renderScreen } from './helpers/render'

/** The 403 a signed-in reader lands on when their role may not open a screen.
 *
 *  The denial has to say three things: that it is a denial (not a broken
 *  page), which role the reader actually holds, and where they can go next —
 *  and the "next" has to be a route that exists in the design bundle, not a
 *  promise. The page must not carry any of the records the reader was refused:
 *  a refusal that leaks the rows it denied is not a refusal. */

describe('Unauthorized — the 403 a signed-in reader lands on', () => {
  it('says what happened', () => {
    renderScreen(Unauthorized, { role: 'technician' })
    expect(screen.getByRole('heading', { level: 1, name: 'Unauthorized' })).toBeInTheDocument()
    expect(
      screen.getByText("You don't have permission to access this page.")
    ).toBeInTheDocument()
    expect(screen.getByText('Denied')).toBeInTheDocument()
  })

  it('names the role the reader actually holds', () => {
    renderScreen(Unauthorized, { role: 'technician' })
    expect(screen.getByText(`Your role: ${roleMeta('technician').label}`)).toBeInTheDocument()
  })

  it('says what to do about it, and never claims Admin is the role required', () => {
    /* Audit G6: the line used to read "Required: Admin Role" for every
     * refused page, which was wrong for most of them. */
    renderScreen(Unauthorized, { role: 'technician' })
    expect(
      screen.getByText('Ask an administrator to give your role access to this page.')
    ).toBeInTheDocument()
    expect(screen.queryByText('Required: Admin Role')).not.toBeInTheDocument()
  })

  it('offers two ways out, and both are routes the design bundle knows', () => {
    renderScreen(Unauthorized, { role: 'technician' })
    const dashboard = screen.getByRole('link', { name: 'Go to Dashboard' })
    const switchAccount = screen.getByRole('link', { name: 'Switch Account' })
    expect(dashboard).toHaveAttribute('href', '/dashboard')
    expect(switchAccount).toHaveAttribute('href', '/login')

    const routes = SCREENS.map((entry) => entry.route)
    expect(routes).toContain('/dashboard')
    expect(routes).toContain('/login')
  })

  it('carries no protected record', () => {
    const { container } = renderScreen(Unauthorized, { role: 'technician' })
    /* No table, no list of rows, no field: nothing that could be a record the
     * reader was refused. */
    expect(container.querySelectorAll('table, tbody, tr, [role="table"], [role="row"]')).toHaveLength(0)
    expect(container.querySelectorAll('input, select, textarea')).toHaveLength(0)
    /* And the only things it offers are the two ways out. */
    expect(container.querySelectorAll('a')).toHaveLength(2)
  })

  it('says the same in Arabic', () => {
    renderScreen(Unauthorized, { role: 'technician', language: 'ar' })
    expect(screen.getByRole('heading', { level: 1, name: arabic('Unauthorized') })).toBeInTheDocument()
    expect(
      screen.getByText(arabic("You don't have permission to access this page."))
    ).toBeInTheDocument()
    expect(
      screen.getByText(arabic('Ask an administrator to give your role access to this page.'))
    ).toBeInTheDocument()
    expect(
      screen.getByText(`${arabic('Your role')}: ${roleMeta('technician').ar}`)
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: arabic('Go to Dashboard') })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: arabic('Switch Account') })).toBeInTheDocument()
  })
})
