import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OrgDecisionsSection } from '@/screens/admin/OrgDecisions'
import { renderWithProviders } from './helpers/render'

/** An on/off setting (the gate pass) is chosen as On or Off and saved as a real
 *  boolean. Unset stays its own state: for some keys it means on. */

type Fn = ReturnType<typeof vi.fn>
const live = vi.hoisted(() => ({
  editor: null as null | { list: Fn; set: Fn; clear: Fn },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get orgDecisionsEditor() {
      return live.editor
    },
  }
})

const KEY = 'workshop.gatePassRequiresPayment'

async function renderSetting(value: boolean | null) {
  live.editor = {
    list: vi.fn().mockResolvedValue({
      rows: [
        {
          key: KEY,
          module: 'settings',
          decision: 'D-221',
          description: 'Gate pass.',
          configured: value !== null,
          value,
          updatedAt: null,
          version: value === null ? null : 1,
          editable: true,
          input: { kind: 'boolean' },
        },
      ],
    }),
    set: vi.fn().mockResolvedValue({}),
    clear: vi.fn().mockResolvedValue({}),
  }
  renderWithProviders(<OrgDecisionsSection />, { role: 'owner' })
  return (await screen.findByText('Gate pass waits for payment')).closest('[data-setting]') as HTMLElement
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('an on/off setting in the organization decisions editor', () => {
  it.each([
    ['On', true],
    ['Off', false],
  ])('saves %s as %s', async (label, stored) => {
    const user = userEvent.setup()
    const card = await renderSetting(null)
    expect(within(card).getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.selectOptions(within(card).getByLabelText('Gate pass waits for payment'), label)
    await user.click(within(card).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(live.editor!.set).toHaveBeenCalledWith(KEY, stored))
  })

  it('shows a stored off as Off, not as unset', async () => {
    const card = await renderSetting(false)
    expect(within(card).getByLabelText('Gate pass waits for payment')).toHaveDisplayValue('Off')
    expect(within(card).getByTestId('setting-value')).toHaveTextContent('Off')
  })
})
