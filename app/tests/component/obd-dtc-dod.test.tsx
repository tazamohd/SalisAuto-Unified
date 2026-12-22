import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
/* Static named import so the registry's component-test detector credits this
 * suite; vi.mock is hoisted above it. */
import { OBDDiagnostics } from '@/screens/workshop/OBDDiagnostics'

/** Definition of Done for OBD/DTC: the OBD-II diagnostics screen
 *  (`/obddiagnostics`).
 *
 *  `workshop-obd.test.tsx` pins the tools, telemetry and both layouts with
 *  data; `workshop-obd-bridge.test.tsx` the bridge's refusals. This suite pins
 *  the load states of the two reads the screen makes — the scan tools
 *  (`obdDevices`) and the fault-code catalog (`dtcCodes`) — on desktop, on a
 *  phone and in Arabic.
 *
 *  One of them is a fix: a failed `dtcCodes` read used to fall through to
 *  "No codes stored — The ECU reports no active or pending faults", reporting
 *  a vehicle as fault-free because a read failed. It is now an error with a
 *  Retry.
 *
 *  Only the collection a case names is overridden; every other read goes
 *  through to the real fixture repository. */

type Override = { data?: unknown[]; isLoading?: boolean; isError?: boolean }

const overrides = vi.hoisted(() => new Map<string, Override>())
const refetch = vi.hoisted(() => vi.fn(async () => undefined))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string, ...rest: unknown[]) => {
      const o = overrides.get(key)
      if (!o) return (actual.useCollection as (...a: unknown[]) => unknown)(key, ...rest)
      const failed = Boolean(o.isError)
      const loading = Boolean(o.isLoading)
      return {
        data: failed || loading ? undefined : (o.data ?? []),
        isLoading: loading,
        isPending: loading,
        isFetching: loading,
        isError: failed,
        error: failed ? { message: `The ${key} read failed.`, code: 'internal' } : null,
        refetch,
      }
    },
  }
})

/** Arabic for a source string, failing loudly if the dictionary lacks it. */
function ar(source: string): string {
  const text = arabic(source)
  expect(text, `no Arabic for "${source}"`).not.toBe(source)
  return text
}

const TITLE = 'OBD-II Live Diagnostics'

const show = (language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<OBDDiagnostics />, { role: 'technician', route: '/obddiagnostics', language })

afterEach(() => {
  /* Unmount before the overrides go, or a last re-render would switch the
   *  screen from the fake read to the real hook mid-life. */
  cleanup()
  overrides.clear()
  refetch.mockClear()
  setViewportWidth(1280)
})

describe('OBD/DTC — scan tools read', () => {
  it('shows the failure in an alert whose Retry reads again, and no screen behind it', async () => {
    overrides.set('obdDevices', { isError: true })
    show()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The obdDevices read failed.')
    expect(screen.queryByRole('heading', { name: TITLE })).not.toBeInTheDocument()
    fireEvent.click(within(alert).getByRole('button', { name: /Retry/ }))
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
  })

  it('shows a loading state while the scan tools load', async () => {
    overrides.set('obdDevices', { isLoading: true })
    show()
    expect(await screen.findByText('Loading scan tools...')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: TITLE })).not.toBeInTheDocument()
  })

  it('says no scan tools are paired when there are none, and draws no codes for a tool it lacks', async () => {
    overrides.set('obdDevices', { data: [] })
    show()
    expect(await screen.findByRole('heading', { name: TITLE })).toBeInTheDocument()
    expect(screen.getByText('No scan tools paired')).toBeInTheDocument()
    /* The codes belong to the selected tool's panel: with no tool there is none. */
    expect(screen.queryByText('No codes stored')).not.toBeInTheDocument()
    expect(screen.queryByText('Loading codes...')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('OBD/DTC — fault-code catalog read', () => {
  it('says the codes failed to load — never "no codes stored" — with a Retry, keeping the tools', async () => {
    overrides.set('dtcCodes', { isError: true })
    show()
    expect(await screen.findByRole('heading', { name: TITLE })).toBeInTheDocument()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The dtcCodes read failed.')
    expect(screen.queryByText('No codes stored')).not.toBeInTheDocument()
    expect(screen.queryByText('The ECU reports no active or pending faults.')).not.toBeInTheDocument()
    expect(screen.queryByText('No scan tools paired')).not.toBeInTheDocument()
    fireEvent.click(within(alert).getByRole('button', { name: /Retry/ }))
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
  })

  it('shows a loading line while the codes load', async () => {
    overrides.set('dtcCodes', { isLoading: true })
    show()
    expect(await screen.findByText('Loading codes...')).toBeInTheDocument()
    expect(screen.queryByText('No codes stored')).not.toBeInTheDocument()
  })

  it('says no codes are stored when the catalog is empty, without an alert', async () => {
    overrides.set('dtcCodes', { data: [] })
    show()
    expect(await screen.findByText('No codes stored')).toBeInTheDocument()
    expect(screen.getByText('The ECU reports no active or pending faults.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('OBD/DTC — phone', () => {
  it('shows the codes failure on a phone too, never "no codes stored"', async () => {
    setViewportWidth(390)
    overrides.set('dtcCodes', { isError: true })
    show()
    expect(await screen.findByRole('alert')).toHaveTextContent('The dtcCodes read failed.')
    expect(screen.queryByText('No codes stored')).not.toBeInTheDocument()
    /* The phone board heads the page with the shared compact page header. */
    expect(screen.getByTestId('page-header')).toBeInTheDocument()
  })

  it('shows the empty tools on a phone', async () => {
    setViewportWidth(390)
    overrides.set('obdDevices', { data: [] })
    show()
    expect(await screen.findByText('No scan tools paired')).toBeInTheDocument()
  })

  it('shows the empty codes on a phone', async () => {
    setViewportWidth(390)
    overrides.set('dtcCodes', { data: [] })
    show()
    expect(await screen.findByText('No codes stored')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the scan tools loading state on a phone', async () => {
    setViewportWidth(390)
    overrides.set('obdDevices', { isLoading: true })
    show()
    expect(await screen.findByText('Loading scan tools...')).toBeInTheDocument()
  })
})

describe('OBD/DTC — Arabic (RTL)', () => {
  it('renders right-to-left with the title and sections in Arabic', async () => {
    show('ar')
    expect(await screen.findByRole('heading', { name: ar(TITLE) })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(screen.getByText(ar('Scan tools'))).toBeInTheDocument()
  })

  it('shows both empty states in Arabic', async () => {
    overrides.set('obdDevices', { data: [] })
    show('ar')
    expect(await screen.findByText(ar('No scan tools paired'))).toBeInTheDocument()
    cleanup()
    overrides.clear()

    overrides.set('dtcCodes', { data: [] })
    show('ar')
    expect(await screen.findByText(ar('No codes stored'))).toBeInTheDocument()
    expect(screen.getByText(ar('The ECU reports no active or pending faults.'))).toBeInTheDocument()
  })

  it('shows the loading states and the codes failure in Arabic', async () => {
    overrides.set('obdDevices', { isLoading: true })
    show('ar')
    expect(await screen.findByText(ar('Loading scan tools...'))).toBeInTheDocument()
    cleanup()
    overrides.clear()

    overrides.set('dtcCodes', { isLoading: true })
    show('ar')
    expect(await screen.findByText(ar('Loading codes...'))).toBeInTheDocument()
    cleanup()
    overrides.clear()

    overrides.set('dtcCodes', { isError: true })
    show('ar')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(ar("Couldn't load this"))
    expect(within(alert).getByRole('button', { name: new RegExp(ar('Retry')) })).toBeInTheDocument()
  })
})
