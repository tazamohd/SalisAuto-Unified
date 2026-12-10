import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
import { formatSar } from '@/components/ui/Money'
import {
  UIModalsCRUD,
  UIModalsLifecycle,
  UIModalsStatus,
  UIModalsActions,
  UIModalsData,
  UIModalsCapture,
  UITableView,
  UICharts,
} from '@/screens/reference/views'
import { RBACSpec } from '@/screens/reference/specs'

/** The six dialog galleries, and the tile each one opens.
 *
 *  The galleries used to draw the dialogs as pictures: nothing moved focus,
 *  Escape did nothing, Tab walked straight out of the card. Each tile now
 *  opens the shared `Modal`, which traps focus, closes on Escape and hands
 *  the focus back to whatever opened it. This suite is what holds that
 *  promise down — one case per family, the whole keyboard path. */
const GALLERIES: [string, () => JSX.Element, string][] = [
  ['UI.Modals.CRUD', UIModalsCRUD, 'Add Customer'],
  ['UI.Modals.Lifecycle', UIModalsLifecycle, 'Check-In'],
  ['UI.Modals.Status', UIModalsStatus, 'Operation Successful'],
  ['UI.Modals.Actions', UIModalsActions, 'Assign Technician'],
  ['UI.Modals.Data', UIModalsData, 'Vehicle Details'],
  ['UI.Modals.Capture', UIModalsCapture, 'Photo Capture'],
]

/** A money figure that was written by hand instead of rendered by the shared
 *  `Money` component: a text node carrying the currency, outside any of the
 *  LTR spans that component renders. */
function handWrittenAmounts(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('*'))
    .filter((element) => element.children.length === 0)
    .filter((element) => /SAR/.test(element.textContent ?? ''))
    .filter((element) => !element.closest('span[dir="ltr"]'))
    .map((element) => element.textContent ?? '')
}

describe('reference modal galleries', () => {
  for (const [name, Gallery, title] of GALLERIES) {
    it(`${name}: opens the shared dialog from the keyboard and keeps focus inside it`, async () => {
      const user = userEvent.setup()
      renderWithProviders(<Gallery />)

      // The tile is a button, so the gallery is reachable without a mouse.
      const tile = screen.getByRole('button', { name: new RegExp(`^${title}`) })
      tile.focus()
      await user.keyboard('{Enter}')

      const dialog = await screen.findByRole('dialog')
      expect(dialog).toHaveAttribute('aria-modal', 'true')
      expect(dialog).toHaveAccessibleName(new RegExp(`^${title}`))
      // Focus moved into the dialog, not left on the page behind it.
      await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement))

      // Tab cycles inside the dialog, forwards and backwards, and never
      // reaches the gallery again.
      for (let step = 0; step < 8; step += 1) {
        await user.tab()
        expect(dialog).toContainElement(document.activeElement as HTMLElement)
      }
      for (let step = 0; step < 8; step += 1) {
        await user.tab({ shift: true })
        expect(dialog).toContainElement(document.activeElement as HTMLElement)
      }

      // Escape closes it, and the focus goes back to the tile that opened it.
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(tile).toHaveFocus()
    })
  }

  it('reaches the first tile with Tab, and opens it with Space', async () => {
    const user = userEvent.setup()
    renderWithProviders(<UIModalsCRUD />)

    await user.tab()
    const tile = screen.getByRole('button', { name: /^Add Customer/ })
    expect(tile).toHaveFocus()

    await user.keyboard(' ')
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
  })

  it('closes the dialog from its own footer and returns the focus to the tile', async () => {
    const user = userEvent.setup()
    renderWithProviders(<UIModalsActions />)

    const tile = screen.getByRole('button', { name: /^Assign Technician/ })
    await user.click(tile)
    await screen.findByRole('dialog')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(tile).toHaveFocus()
  })
})

describe('reference gallery shared components', () => {
  it('uses the shared page header, not a copy of it', () => {
    renderWithProviders(<UITableView />)
    expect(screen.getByTestId('page-header')).toBeInTheDocument()
    expect(screen.getByTestId('page-header-title')).toHaveTextContent('TableView')
  })

  it('renders money through the shared Money component', () => {
    const { container } = renderWithProviders(<UITableView />)
    // The expectation comes from the shared formatter, not from a literal:
    // whether the currency sits before or after the amount is the owner's
    // open decision, and the gallery must follow it either way.
    expect(screen.getByText(formatSar(2500))).toBeInTheDocument()
    expect(handWrittenAmounts(container)).toEqual([])
  })

  it('renders the KPI revenue through the shared Money component', () => {
    const { container } = renderWithProviders(<UICharts />)
    expect(screen.getByText(formatSar(125000))).toBeInTheDocument()
    expect(handWrittenAmounts(container)).toEqual([])
  })

  it('renders a role limit through the shared Money component', () => {
    const { container } = renderWithProviders(<RBACSpec />)
    expect(container.querySelectorAll('span[dir="ltr"]').length).toBeGreaterThan(0)
    expect(handWrittenAmounts(container)).toEqual([])
  })

  it('keeps the money on the phone card layout', async () => {
    // Below 860px the table becomes the design's stacked card list, and the
    // amount has to survive the switch with its shared component.
    setViewportWidth(400)
    const { container } = renderWithProviders(<UITableView />)
    await waitFor(() => expect(screen.getByText(formatSar(2500))).toBeInTheDocument())
    expect(container.querySelector('table')).not.toBeInTheDocument()
    expect(handWrittenAmounts(container)).toEqual([])
  })

  it('opens the shared dialog from a phone viewport too', async () => {
    setViewportWidth(400)
    const user = userEvent.setup()
    renderWithProviders(<UIModalsStatus />)

    const tile = screen.getByRole('button', { name: /^Operation Successful/ })
    await user.click(tile)
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement))
  })
})
