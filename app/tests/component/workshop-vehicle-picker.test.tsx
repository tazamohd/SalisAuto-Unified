import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JobCards } from '@/screens/workshop/JobCards'
import { renderWithProviders } from '../helpers/render'

/** The vehicle catalogue driving the New Job Card form's four fields.
 *
 *  A vehicle typed free-hand arrives a dozen ways ("Camry", "camry 2018",
 *  "TOYOTA CAMRY GLE"), and every variant is a different row to search for
 *  later. The form composes one canonical label from brand, series, model and
 *  year (`VehicleFields`); these pins hold the catalogue half of that promise —
 *  the brand gates the series, the series list follows the brand, switching the
 *  brand refuses to leave a series from the other brand behind, the year range
 *  is the contract's, and the model trim stays free text because no catalogue
 *  carries every engine code ever written on a boot lid.
 *
 *  This file used to pin an earlier picker: one Make/Model/Trim cascade filling
 *  a free-text "Vehicle" box, with the generation, the badge twin and the
 *  maker's portal shown beside it. That component left the form when the vehicle
 *  became four persisted fields, and its replacement is not a worse version of
 *  the same thing — the parts are stored per field, so the label is composed at
 *  the save boundary and the odd car is entered by typing a series, not retyping
 *  a whole label. The save itself — composing the label, refusing without a
 *  brand and a year, the fixture build's refusal — is pinned by
 *  `workshop-job-cards.test.tsx` and `tests/unit/vehicle-fields.test.ts`; this
 *  file covers the interactions only the rendered catalogue fields have. */
describe('JobCardForm — vehicle catalogue', () => {
  async function openForm() {
    const user = userEvent.setup()
    renderWithProviders(<JobCards />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Job Card/ }))
    const dialog = await screen.findByRole('dialog')
    return { user, dialog }
  }

  it('holds the series back until a brand is chosen', async () => {
    const { user, dialog } = await openForm()
    const series = within(dialog).getByLabelText(/^Series/)
    expect(series).toBeDisabled()
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'toyota')
    expect(series).toBeEnabled()
  })

  it('narrows the series suggestions to the chosen brand and takes the pick', async () => {
    const { user, dialog } = await openForm()
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'toyota')
    await user.type(within(dialog).getByLabelText(/^Series/), 'cam')
    const list = await screen.findByRole('listbox', { name: 'Suggestions' })
    // Toyota sells Camry; it does not sell Patrol.
    await user.click(within(list).getByRole('option', { name: 'Camry' }))
    expect(within(dialog).getByLabelText(/^Series/)).toHaveValue('Camry')
    expect(within(list).queryByRole('option', { name: 'Patrol' })).toBeNull()
  })

  it('does not repeat an exact suggestion back to the typist', async () => {
    const { user, dialog } = await openForm()
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'toyota')
    await user.type(within(dialog).getByLabelText(/^Series/), 'Camry')
    // The only match is what has already been typed; showing it again is noise.
    expect(within(dialog).queryByRole('option', { name: 'Camry' })).toBeNull()
  })

  it('shows the list again for a partial needle that still has a choice in it', async () => {
    const { user, dialog } = await openForm()
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'toyota')
    await user.type(within(dialog).getByLabelText(/^Series/), 'coro')
    const list = await screen.findByRole('listbox', { name: 'Suggestions' })
    expect(within(list).getByRole('option', { name: 'Corolla' })).toBeInTheDocument()
  })

  it('clears a typed series when the brand changes — no car that does not exist', async () => {
    const { user, dialog } = await openForm()
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'toyota')
    await user.type(within(dialog).getByLabelText(/^Series/), 'Camry')
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'nissan')
    expect(within(dialog).getByLabelText(/^Series/)).toHaveValue('')
  })

  it('accepts a series the brand does not sell, and says so', async () => {
    const { user, dialog } = await openForm()
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'nissan')
    await user.type(within(dialog).getByLabelText(/^Series/), 'Sentra B14')
    expect(within(dialog).getByLabelText(/^Series/)).toHaveValue('Sentra B14')
    // The hint is the promise that the odd series is not a mistake.
    expect(
      within(dialog).getByText('Pick from the list or type a series it does not carry yet.')
    ).toBeInTheDocument()
  })

  it('offers only the years the contract takes — down to 1950, up to next year', async () => {
    const { user, dialog } = await openForm()
    const year = within(dialog).getByLabelText(/^Model Year/)
    const options = within(year).getAllByRole('option').map((o) => o.textContent)
    const nextYear = String(new Date().getFullYear() + 1)
    // The empty choice first, then newest to oldest — the contract's range.
    expect(options[0]).toBe('Select year')
    expect(options[1]).toBe(nextYear)
    expect(options).toContain('2000')
    expect(options).toContain('1950')
    expect(options).not.toContain('1949')
    await user.selectOptions(year, '2022')
    expect(year).toHaveValue('2022')
  })

  it('leaves the model trim free text — no catalogue writes every engine code', async () => {
    const { user, dialog } = await openForm()
    const model = within(dialog).getByLabelText(/^Model$|^Model \*/)
    await user.type(model, '2.5 GLE')
    expect(model).toHaveValue('2.5 GLE')
  })
})
