import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { BoardPage, PhoneBoard } from '@/components/shell/BoardPage'
import { MobileChromeProvider, useMobileChrome } from '@/components/shell/MobileAppBar'
import { arabic, renderWithProviders } from '../helpers/render'

/** `BoardPage` and `PhoneBoard` on a phone: the shell's navy app bar is the
 *  only header at the top, so the frame tells it the title and caption, draws
 *  the page's one `h1` in the content, and puts the primary action in a
 *  `BottomActionBar` that registers with the shell. jsdom has no viewport, so
 *  the phone branch is selected by pinning `useIsMobile`; the quadrant specs
 *  (`e2e/quadrants/*.spec.ts`) prove the real layout under `AppShell`. */
vi.mock('@/lib/useMediaQuery', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/useMediaQuery')>()),
  useIsMobile: () => true,
}))

/** What `AppShell` would draw from the chrome state: the bar's title and
 *  caption, and how many action bars hold the bottom edge. */
function ShellProbe() {
  const chrome = useMobileChrome()
  return (
    <output data-testid="shell">
      <span data-testid="bar-title">{chrome?.bar?.title ?? ''}</span>
      <span data-testid="bar-caption">{chrome?.bar?.caption ?? ''}</span>
      <span data-testid="action-bars">{String(chrome?.actionBars ?? 0)}</span>
    </output>
  )
}

const crumbs = [{ label: 'Dashboard', to: '/dashboard' }]

describe('BoardPage — phone', () => {
  it('names the shell app bar, draws one h1 and no menu or back control of its own', () => {
    renderWithProviders(
      <MobileChromeProvider>
        <ShellProbe />
        <BoardPage crumbs={crumbs} title="Approvals" subtitle="Everything waiting on your signature" backTo="/dashboard">
          <p>body</p>
        </BoardPage>
      </MobileChromeProvider>,
      { language: 'ar' },
    )
    expect(screen.getByTestId('bar-title')).toHaveTextContent(arabic('Approvals'))
    expect(screen.getByTestId('bar-caption')).toHaveTextContent(arabic('Everything waiting on your signature'))
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: arabic('Approvals') })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: arabic('Back') })).toBeNull()
    expect(screen.queryByRole('button', { name: arabic('Open menu') })).toBeNull()
    expect(screen.getByText('body')).toBeInTheDocument()
  })

  it('leaves a node subtitle under the h1 and out of the caption', () => {
    renderWithProviders(
      <MobileChromeProvider>
        <ShellProbe />
        <BoardPage crumbs={crumbs} title="Approvals" subtitle={<span>3 waiting</span>} backTo="/dashboard">
          <p>body</p>
        </BoardPage>
      </MobileChromeProvider>,
    )
    expect(screen.getByTestId('bar-title')).toHaveTextContent('Approvals')
    expect(screen.getByTestId('bar-caption')).toBeEmptyDOMElement()
    expect(screen.getByText('3 waiting')).toBeInTheDocument()
  })

  it('puts the primary in an action bar the shell counts, unless the shell owns the bottom edge', () => {
    const { unmount } = renderWithProviders(
      <MobileChromeProvider>
        <ShellProbe />
        <BoardPage crumbs={crumbs} title="Shift rota" backTo="/dashboard" actionBar={<button type="button">Publish</button>}>
          <p>body</p>
        </BoardPage>
      </MobileChromeProvider>,
    )
    expect(screen.getByRole('button', { name: 'Publish' })).toBeInTheDocument()
    expect(screen.getByTestId('action-bars')).toHaveTextContent('1')
    unmount()

    renderWithProviders(
      <MobileChromeProvider>
        <ShellProbe />
        <BoardPage
          crumbs={crumbs}
          title="Shift rota"
          backTo="/dashboard"
          ownsChrome={false}
          actionBar={<button type="button">Publish</button>}
        >
          <p>body</p>
        </BoardPage>
      </MobileChromeProvider>,
    )
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull()
    expect(screen.getByTestId('action-bars')).toHaveTextContent('0')
  })

  it('clears the app bar title when the board unmounts', () => {
    function Host({ show }: { show: boolean }) {
      return (
        <MobileChromeProvider>
          <ShellProbe />
          {show ? (
            <BoardPage crumbs={crumbs} title="Approvals" backTo="/dashboard">
              <p>body</p>
            </BoardPage>
          ) : null}
        </MobileChromeProvider>
      )
    }
    const { rerender } = renderWithProviders(<Host show />)
    expect(screen.getByTestId('bar-title')).toHaveTextContent('Approvals')
    rerender(<Host show={false} />)
    expect(screen.getByTestId('bar-title')).toBeEmptyDOMElement()
  })

  it('renders without the shell, as in a portal, with the title block only', () => {
    renderWithProviders(
      <BoardPage crumbs={crumbs} title="Fleet portal" backTo="/fleet-portal" ownsChrome={false}>
        <p>body</p>
      </BoardPage>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Fleet portal' })).toBeInTheDocument()
  })
})

describe('PhoneBoard', () => {
  it('names the app bar with a record title as given, and sets a code title in the mono face', () => {
    renderWithProviders(
      <MobileChromeProvider>
        <ShellProbe />
        <PhoneBoard title="CLM-0042" code subtitle="Submitted">
          <p>body</p>
        </PhoneBoard>
      </MobileChromeProvider>,
      { language: 'ar' },
    )
    expect(screen.getByTestId('bar-title')).toHaveTextContent('CLM-0042')
    expect(screen.getByTestId('bar-caption')).toHaveTextContent(arabic('Submitted'))
    const heading = screen.getByRole('heading', { level: 1, name: 'CLM-0042' })
    expect(heading).toHaveAttribute('dir', 'ltr')
  })

  it('names the app bar with exactly what a record h1 shows, in Arabic too', () => {
    /* A record title the dictionary knows — a fixture vehicle — comes out of
     * `PageHeader` translated; the bar must not fall back to the English. */
    renderWithProviders(
      <MobileChromeProvider>
        <ShellProbe />
        <PhoneBoard title="Toyota Camry 2022" recordTitle>
          <p>body</p>
        </PhoneBoard>
      </MobileChromeProvider>,
      { language: 'ar' },
    )
    const heading = screen.getByRole('heading', { level: 1 })
    expect(arabic('Toyota Camry 2022')).not.toBe('Toyota Camry 2022')
    expect(heading).toHaveTextContent(arabic('Toyota Camry 2022'))
    expect(screen.getByTestId('bar-title').textContent).toBe(heading.textContent)
  })

  it('draws the title action beside the h1 and the secondary before the primary', () => {
    renderWithProviders(
      <MobileChromeProvider>
        <ShellProbe />
        <PhoneBoard
          title="Inventory"
          titleAction={<a href="tel:+966500000000" aria-label="Call">call</a>}
          actionBar={<button type="button">Receive goods</button>}
          actionBarSecondary={<button type="button">Add part</button>}
        >
          <p>body</p>
        </PhoneBoard>
      </MobileChromeProvider>,
    )
    const title = screen.getByRole('banner')
    expect(within(title).getByRole('heading', { level: 1, name: 'Inventory' })).toBeInTheDocument()
    expect(within(title).getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:+966500000000')
    const primary = screen.getByRole('button', { name: 'Receive goods' })
    const secondary = screen.getByRole('button', { name: 'Add part' })
    expect(secondary.compareDocumentPosition(primary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByTestId('action-bars')).toHaveTextContent('1')
  })
})
