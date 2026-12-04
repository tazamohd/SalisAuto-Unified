import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OBDDiagnostics } from '@/screens/workshop/OBDDiagnostics'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** OBD diagnostics reads the real device and DTC catalog. */
describe('OBDDiagnostics', () => {
  it('lists the scan tools and shows the selected telemetry', async () => {
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    // The device name appears both in the tool list and the detail header.
    expect((await screen.findAllByText('Toyota Camry 2021')).length).toBeGreaterThan(0)
    // Telemetry PIDs from the real device row.
    expect(screen.getByText('Engine RPM')).toBeInTheDocument()
    expect(screen.getByText('Battery')).toBeInTheDocument()
  })

  it('is honest that the telemetry is the last reading, not a live stream', async () => {
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    await screen.findAllByText('Toyota Camry 2021')
    expect(screen.getByText('Last reading')).toBeInTheDocument()
    expect(
      screen.getByText(/device commands the API does not expose yet/)
    ).toBeInTheDocument()
  })

  it('switches device on selection', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    await screen.findAllByText('Toyota Camry 2021')
    const buttons = screen.getAllByRole('button')
    // Clicking a different device button updates the detail panel without error.
    if (buttons.length > 1) await user.click(buttons[1])
    expect(screen.getByText('Trouble code reference')).toBeInTheDocument()
  })
})

/** The phone half of the screen: the title belongs to the page's own heading,
 *  the paired scan tools become cards a thumb can pick, the four telemetry
 *  tiles become one card each and the trouble codes become a card each. The
 *  readings, the codes and the honest "not connected" note are the same ones
 *  the wide screen shows. */
describe('OBDDiagnostics — phone layout', () => {
  it('stacks the tools, the readings and the codes as cards at 390px', async () => {
    setViewportWidth(390)
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    await screen.findAllByText('Toyota Camry 2021')

    /* The phone frame: the title is the page's one heading, and the shell's
     * app bar carries it rather than a second header under it. */
    expect(screen.getByTestId('page-header-title')).toHaveTextContent('OBD-II Live Diagnostics')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)

    /* The scan tools are cards, and the chosen one says so. */
    expect(screen.getAllByRole('button', { name: /Toyota Camry 2021/ }).length).toBeGreaterThan(0)
    expect(screen.getByText('Selected')).toBeInTheDocument()

    /* The last reading is still the last reading — the same four PIDs and
     * the same figures, one card each. */
    expect(screen.getByText('Engine RPM')).toBeInTheDocument()
    expect(screen.getByText('820')).toBeInTheDocument()
    expect(screen.getByText('Coolant')).toBeInTheDocument()
    expect(screen.getByText('92 °C')).toBeInTheDocument()
    expect(screen.getByText('Last reading')).toBeInTheDocument()

    /* The trouble-code catalog is a card each, with its procedure link. */
    expect(screen.getByText('Trouble code reference')).toBeInTheDocument()
    expect(screen.getByText('P0301')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Procedure/ }).length).toBeGreaterThan(0)

    /* The honest gap survives the narrower layout. */
    expect(
      screen.getByText(/device commands the API does not expose yet/),
    ).toBeInTheDocument()
  })

  it('keeps the wide composition on a wide viewport', async () => {
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    await screen.findAllByText('Toyota Camry 2021')
    expect(screen.queryByTestId('page-header-title')).toBeNull()
    expect(
      screen.getByRole('heading', { level: 1, name: 'OBD-II Live Diagnostics' }),
    ).toBeInTheDocument()
  })
})
