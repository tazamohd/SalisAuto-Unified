import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { ToastProvider } from '@/components/ui/Toast'
import { ModalProvider } from '@/components/ui/Modal'
import { Settings } from '@/screens/admin/Settings'
import { Profile } from '@/screens/admin/Profile'
import { AuditLog } from '@/screens/admin/AuditLog'
import { STORAGE_KEYS } from '@/lib/storage'

/** The settings family, mounted the way the app mounts it: session, toasts
 *  and the modal queue present, an owner signed in to the fixture build. */
function renderAdmin(ui: ReactElement, route = '/settings') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <SessionProvider>
          <RepositoryProvider>
            <ToastProvider>
              <ModalProvider>
                <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
              </ModalProvider>
            </ToastProvider>
          </RepositoryProvider>
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  )
}

/* English, explicitly. With no stored language `initialLanguage()` opens an
 * Arabic session (the product default), and `afterEach` clears storage, so
 * without this every test here rendered Arabic. Same seed as
 * `tests/helpers/render.tsx`. */
beforeEach(() => {
  localStorage.setItem(STORAGE_KEYS.role, 'owner')
  localStorage.setItem(STORAGE_KEYS.lang, 'en')
})

afterEach(() => {
  localStorage.clear()
  cleanup()
})

describe('Settings (workshop)', () => {
  /* The SettingsHome board (design port T10): the Settings H1, the category
   * cards, the workshop's own settings and, beside them, integrations, the
   * plan and the audit log. The fixture build has no settings server, so the
   * settings region is the canonical not-available panel with its heading
   * kept, and every aside card says so in user words. */
  it('keeps the smoke contract: the Settings H1, the category cards and the aside', () => {
    renderAdmin(<Settings />)
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    const categories = screen.getByRole('region', { name: 'Settings categories' })
    expect(within(categories).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/branches',
      '/zatca-settings',
      '/templates',
      '/vat-settings',
    ])
    const aside = screen.getByRole('complementary')
    expect(within(aside).getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Integrations',
      'Subscription',
      'Audit log',
    ])
  })

  it('on the demo build, shows the workshop settings as not available rather than a form that cannot save', () => {
    renderAdmin(<Settings />)
    const region = screen.getByRole('group', { name: 'Workshop settings · Not available yet' })
    expect(within(region).getByRole('heading', { level: 2, name: 'Workshop settings' })).toBeInTheDocument()
    expect(within(region).getByText('Not available yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save Changes' })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('Manage subscription links to the subscription page', () => {
    renderAdmin(<Settings />)
    expect(screen.getByRole('link', { name: 'Manage subscription' })).toHaveAttribute('href', '/subscription')
    expect(screen.getByRole('link', { name: 'All integrations' })).toHaveAttribute('href', '/integrations')
    expect(screen.getByRole('link', { name: 'Open audit log' })).toHaveAttribute('href', '/audit-log')
  })

  it('says in user words why the aside is empty, and prints no developer wording', () => {
    const { container } = renderAdmin(<Settings />)
    const aside = screen.getByRole('complementary')
    expect(
      within(aside).getAllByText("Read from the workshop's server, which this build is not connected to, so nothing is shown."),
    ).toHaveLength(3)
    expect(container.textContent).not.toMatch(/\bAPI\b|VITE_API_URL|\b(?:GET|POST|PATCH|PUT|DELETE) \//)
    for (const el of container.querySelectorAll('[title],[aria-label]')) {
      expect(`${el.getAttribute('title') ?? ''} ${el.getAttribute('aria-label') ?? ''}`).not.toMatch(/\bAPI\b|VITE_API_URL/)
    }
  })
})

describe('Profile', () => {
  it('renders the header, the Change Password form with the right autocomplete hints', () => {
    renderAdmin(<Profile />, '/profile')
    expect(screen.getByRole('heading', { level: 1, name: 'Profile' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Change Password' })).toBeInTheDocument()
    expect(screen.getByLabelText('Current Password')).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByLabelText('New Password')).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByLabelText('Confirm Password')).toHaveAttribute('autocomplete', 'new-password')
  })

  it('validates the confirmation on blur, before any submit', async () => {
    const user = userEvent.setup()
    renderAdmin(<Profile />, '/profile')
    await user.type(screen.getByLabelText('New Password'), 'correct-horse-1')
    const confirm = screen.getByLabelText('Confirm Password')
    await user.type(confirm, 'wrong')
    await user.tab()
    expect(confirm).toHaveAttribute('aria-invalid', 'true')
    expect(confirm).toHaveAccessibleDescription('Passwords do not match')
  })

  it('refuses honestly on the demo build rather than claiming a change', async () => {
    const user = userEvent.setup()
    renderAdmin(<Profile />, '/profile')
    await user.type(screen.getByLabelText('Current Password'), 'old-password-1')
    await user.type(screen.getByLabelText('New Password'), 'correct-horse-1')
    await user.type(screen.getByLabelText('Confirm Password'), 'correct-horse-1')
    await user.click(screen.getByRole('button', { name: 'Change Password' }))
    /* The harness has no API, so there is no account behind the picked role
     *  and no password to change: the button says so in a toast instead of
     *  pretending. 'Password changed' is a claim only the server can make —
     *  the live lane (e2e/live) is where a real change is proven. */
    expect(await screen.findByText('Not available on this deployment')).toBeInTheDocument()
    expect(screen.queryByText('Password changed')).toBeNull()
  })
})

describe('AuditLog', () => {
  it('shows the demo-data notice, groups entries by day, and pins IPs LTR', () => {
    renderAdmin(<AuditLog />, '/audit-log')
    expect(screen.getByRole('heading', { level: 1, name: 'Audit Log' })).toBeInTheDocument()
    expect(screen.getByText(/Demo data/)).toBeInTheDocument()
    // Three distinct days in the seed, newest first.
    const days = screen.getAllByRole('heading', { level: 2 })
    expect(days.length).toBe(3)
    const ip = screen.getAllByText('192.168.1.45')[0]
    expect(ip).toHaveAttribute('dir', 'ltr')
  })

  it('filters by category chip and reports an honest empty state', async () => {
    const user = userEvent.setup()
    renderAdmin(<AuditLog />, '/audit-log')
    // Chips are real radios to assistive tech, not buttons.
    await user.click(screen.getByRole('radio', { name: 'Auth' }))
    expect(screen.getByText('logged in')).toBeInTheDocument()
    expect(screen.queryByText('created job card')).not.toBeInTheDocument()

    await user.type(screen.getByRole('searchbox'), 'nothing-matches-this')
    expect(screen.getByText('No audit entries')).toBeInTheDocument()
  })
})
