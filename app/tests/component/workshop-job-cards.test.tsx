import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JobCards } from '@/screens/workshop/JobCards'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { acceptFixtureWrites } from '../helpers/fixture-writes'

/** "New Job Card" was one of the 23 dead CTAs: it routed to a check-in screen
 *  that kept everything in component state. These pin the two properties that
 *  make it not-dead — the button opens a real form, and the form reports a
 *  refused save instead of claiming one. */
describe('JobCards — New Job Card — fixture refusal (D1)', () => {
  /* The cases above stand in for the server; these pin what the fixture
   * build itself does with a write — refuse it, and show nothing as saved. */
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('reports the fixture refusal instead of closing a valid create as though it saved', async () => {
    const user = userEvent.setup()
    const { container } = renderWithProviders(<JobCards />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Job Card/ }))
    const dialog = await screen.findByRole('dialog')

    await user.type(within(dialog).getByLabelText(/^Customer/), 'Ahmed Al-Rashid')
    /* The brand's native select sits behind the visual picker; the series
     * is a combobox that takes typing; the year is a select. */
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'toyota')
    await user.type(within(dialog).getByLabelText(/^Series/), 'Camry')
    await user.selectOptions(within(dialog).getByLabelText(/^Model Year/), '2022')
    await user.type(within(dialog).getByLabelText(/^Odometer/), '42180')
    await user.type(within(dialog).getByLabelText(/^Plate/), 'RUH 4821')
    await user.click(container.ownerDocument.querySelector('button[type="submit"]') as HTMLElement)

    expect((await within(dialog).findAllByText(/This build shows demo data/)).length).toBeGreaterThan(0)
    expect(within(dialog).getByLabelText(/^Customer/)).toHaveValue('Ahmed Al-Rashid')
    expect(screen.queryByText('Job card created')).toBeNull()
  })
})

describe('JobCards — New Job Card', () => {
  it('opens the create dialog rather than navigating somewhere hopeful', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JobCards />, { role: 'owner' })

    await user.click(await screen.findByRole('button', { name: /New Job Card/ }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText(/^Customer/)).toBeInTheDocument()
    /* The vehicle is four fields — brand, series, model, year — plus the
     * odometer read at check-in, never one "Vehicle" box. */
    expect(within(dialog).getByLabelText(/^Brand/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/^Series/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/^Model$|^Model \*/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/^Model Year/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/^Odometer/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/^Service/)).toBeInTheDocument()
  })

  it('refuses an empty submit and puts the message on the field', async () => {
    const user = userEvent.setup()
    const { container } = renderWithProviders(<JobCards />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Job Card/ }))
    await screen.findByRole('dialog')

    // The footer button is disabled without an API; the form's own submit is
    // what a keyboard user reaches with Enter, and it validates either way.
    await user.click(container.ownerDocument.querySelector('button[type="submit"]') as HTMLElement)

    expect(await screen.findByText('Enter the customer name.')).toBeInTheDocument()
  })

  /* The fixture repository refuses every write (D1, `refuseWrite` in
   * `data/repository/mock.ts`): a write reported as saved would be a success
   * the next reload contradicts. So on this build a valid card is not
   * "created" — the old expectation that the dialog closes was a claimed save.
   * What a valid submit must do here is pass every field check, reach the
   * repository, and show the refusal it gets back in the form, with the
   * dialog still open and nothing announced as saved. The live create path is
   * the server's `POST /jobs` suite. */
  it('submits valid fields to the repository and shows the fixture refusal instead of claiming a save', async () => {
    const user = userEvent.setup()
    const { container } = renderWithProviders(<JobCards />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Job Card/ }))
    const dialog = await screen.findByRole('dialog')

    await user.type(within(dialog).getByLabelText(/^Customer/), 'Ahmed Al-Rashid')
    /* The brand's native select sits behind the visual picker; the series
     * is a combobox that takes typing; the year is a select. */
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'toyota')
    await user.type(within(dialog).getByLabelText(/^Series/), 'Camry')
    await user.selectOptions(within(dialog).getByLabelText(/^Model Year/), '2022')
    await user.type(within(dialog).getByLabelText(/^Odometer/), '42180')
    await user.type(within(dialog).getByLabelText(/^Plate/), 'RUH 4821')
    await user.click(container.ownerDocument.querySelector('button[type="submit"]') as HTMLElement)

    // Every field passed: no field-level message is shown.
    expect(within(dialog).queryByText('Enter the customer name.')).not.toBeInTheDocument()
    expect(within(dialog).queryByText(/Enter the odometer reading/)).not.toBeInTheDocument()
    // The repository's refusal is the form-level alert, and the dialog stays.
    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent(
      "This build shows demo data. Saving needs the workshop's server, which this build is not connected to.",
    )
    expect(screen.getByRole('dialog')).toBe(dialog)
    // Nothing claims the card was opened.
    expect(screen.queryByRole('status', { name: /New Job Card/ })).not.toBeInTheDocument()
  })

  it('creates a job card when valid fields are submitted', async () => {
    /* The fixture repository refuses writes (D1); the server's part is stood in for. */
    acceptFixtureWrites('jobs')
    const user = userEvent.setup()
    const { container } = renderWithProviders(<JobCards />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Job Card/ }))
    const dialog = await screen.findByRole('dialog')

    await user.type(within(dialog).getByLabelText(/^Customer/), 'Ahmed Al-Rashid')
    /* The brand's native select sits behind the visual picker; the series
     * is a combobox that takes typing; the year is a select. */
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'toyota')
    await user.type(within(dialog).getByLabelText(/^Series/), 'Camry')
    await user.selectOptions(within(dialog).getByLabelText(/^Model Year/), '2022')
    await user.type(within(dialog).getByLabelText(/^Odometer/), '42180')
    await user.type(within(dialog).getByLabelText(/^Plate/), 'RUH 4821')
    await user.click(container.ownerDocument.querySelector('button[type="submit"]') as HTMLElement)

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  it('suggests a series in Arabic by the name the list shows, and keeps the catalogue name', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JobCards />, { role: 'owner', language: 'ar' })
    await user.click(await screen.findByRole('button', { name: /بطاقة عمل جديدة/ }))
    const dialog = await screen.findByRole('dialog')

    await user.selectOptions(dialog.querySelector('select[name="vehicleBrand"]') as HTMLSelectElement, 'toyota')
    const series = dialog.querySelector('input[name="vehicleSeries"]') as HTMLInputElement
    await user.type(series, 'كام')

    const suggestion = await within(dialog).findByRole('option', { name: 'كامري' })
    await user.click(suggestion)
    // Stored as the catalogue's own name, so a report counts one Camry in either language.
    expect(series).toHaveValue('Camry')
  })

  it('hides the CTA from a role without the create grant', async () => {
    // A technician may view the queue and may not open a card. The server
    // re-checks `jobcards:c` on POST /jobs — hiding it is UX, not the boundary.
    renderWithProviders(<JobCards />, { role: 'technician' })
    await screen.findByRole('heading', { name: 'Job Cards' })
    expect(screen.queryByRole('button', { name: /New Job Card/ })).toBeNull()
  })

  it('still offers the CTA on a phone, where the list is cards not a table', async () => {
    setViewportWidth(390)
    renderWithProviders(<JobCards />, { role: 'owner' })
    expect(await screen.findByRole('button', { name: /New Job Card/ })).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })
})
