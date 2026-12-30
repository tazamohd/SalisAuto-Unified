import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GlobalSearchPalette, useGlobalSearch } from '@/components/shell/GlobalSearch'
import { renderWithProviders } from './helpers/render'

/** The palette module is loaded on the first open rather than with the shell,
 *  to keep it out of the entry chunk. Cmd/Ctrl+K has to work the same from a
 *  cold start: nothing rendered while closed, the dialog once the chunk lands,
 *  and toggling closed and open again afterwards. */

function Harness() {
  const { open, setOpen } = useGlobalSearch()
  return <GlobalSearchPalette open={open} onClose={() => setOpen(false)} />
}

describe('GlobalSearchPalette', () => {
  it('renders nothing until the shortcut first opens it', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Harness />, { role: 'owner' })

    expect(screen.queryByRole('dialog')).toBeNull()

    await user.keyboard('{Control>}k{/Control}')
    const dialog = await screen.findByRole('dialog', { name: 'Global Search' })
    expect(within(dialog).getByRole('textbox', { name: 'Search customers, vehicles, parts...' })).toBeInTheDocument()
  })

  it('closes and reopens on the shortcut once loaded', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Harness />, { role: 'owner' })

    await user.keyboard('{Control>}k{/Control}')
    await screen.findByRole('dialog', { name: 'Global Search' })

    await user.keyboard('{Control>}k{/Control}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await user.keyboard('{Control>}k{/Control}')
    expect(await screen.findByRole('dialog', { name: 'Global Search' })).toBeInTheDocument()
  })

  it('shows a keyboard focus ring on the search input, drawn inside the panel', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Harness />, { role: 'owner' })
    await user.keyboard('{Control>}k{/Control}')
    const dialog = await screen.findByRole('dialog', { name: 'Global Search' })
    const cls = within(dialog).getByRole('textbox', { name: 'Search customers, vehicles, parts...' }).className
    expect(cls).not.toMatch(/(^|\s)outline-(none|hidden)(\s|$)/)
    expect(cls).toMatch(/focus-visible:outline-\[3px\]/)
    expect(cls).toMatch(/focus-visible:outline-salis-blue/)
    expect(cls).toMatch(/dark:focus-visible:outline-salis-bright/)
    expect(cls).toMatch(/focus-visible:outline-offset-\[-3px\]/)
  })

  it('keeps Tab inside, and gives focus back to what opened it', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <button type="button">Opener</button>
        <Harness />
      </>,
      { role: 'owner' }
    )
    const opener = screen.getByRole('button', { name: 'Opener' })
    opener.focus()

    await user.keyboard('{Control>}k{/Control}')
    const dialog = await screen.findByRole('dialog', { name: 'Global Search' })
    const field = within(dialog).getByRole('textbox')
    await waitFor(() => expect(field).toHaveFocus())
    for (const shift of [false, true]) {
      await user.tab({ shift })
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(opener).toHaveFocus()
  })

  it('runs a recent search with Enter on its button', async () => {
    window.localStorage.setItem('salis-recent-searches', JSON.stringify(['toyota']))
    const user = userEvent.setup()
    renderWithProviders(<Harness />, { role: 'owner' })

    await user.keyboard('{Control>}k{/Control}')
    const dialog = await screen.findByRole('dialog', { name: 'Global Search' })
    const field = within(dialog).getByRole('textbox')
    await waitFor(() => expect(field).toHaveFocus())
    within(dialog).getByRole('button', { name: 'toyota' }).focus()
    await user.keyboard('{Enter}')
    expect(field).toHaveValue('toyota')
    expect(field).toHaveFocus()
  })
})
