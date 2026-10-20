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
})
