import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { NativeAndroid } from '@/screens/native/NativeAndroid'
import { NativeIOS } from '@/screens/native/NativeIOS'
import { renderWithProviders } from './helpers/render'

/* The CI-build block is the one section of the native pages whose claim the
 * check-native gate cannot verify from the source: it renders what the mobile
 * workflow stamped into the bundle it built. The contract being tested here is
 * the honest half of that — the block exists only inside an artifact CI
 * actually produced, shows the run's own numbers, and disappears entirely from
 * any build the workflow did not make. A dev server, a local `npm run build`
 * and this test file all see `CI_BUILD === null`, and the pages must render
 * nothing about CI rather than a placeholder.
 *
 * The mechanism itself (that the workflow passes `VITE_MOBILE_BUILD_*` from
 * the same step outputs it stamps the native projects with) is held by
 * `scripts/check-native-claims.mjs`, which reads the workflow. The env-to-
 * constant resolution is not unit-testable here: `import.meta.env` is resolved
 * at transform time, so no runtime stub can flip it — the same finding
 * `tests/inventory-transport.test.ts` records. What can be pinned is the
 * module's default and the pages' behaviour for each verdict CI can stamp. */

const stamped = {
  runUrl: 'https://github.com/tazamohd/SalisAuto-Unified/actions/runs/250',
  version: '1.4.0',
  code: '250',
  signed: false,
}

const mockStamp = vi.hoisted(() => ({
  value: null as null | { runUrl: string; version: string; code: string; signed: boolean },
}))
vi.mock('@/screens/native/native-build', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/native/native-build')>()
  /* A getter, not a captured value: the mock namespace is built once at import,
   * and every page test below sets `mockStamp.value` afterwards. */
  return {
    ...actual,
    get CI_BUILD() {
      return mockStamp.value as (typeof actual)['CI_BUILD']
    },
  }
})

afterEach(() => {
  mockStamp.value = null
})

describe('CI_BUILD', () => {
  it('defaults to null — a bundle CI did not build claims no run', async () => {
    /* `vi.importActual`, not the file's mocked import: this asserts the real
     * module, in this very environment (no workflow env, nothing stamped). */
    const { CI_BUILD } = await vi.importActual<typeof import('@/screens/native/native-build')>(
      '@/screens/native/native-build'
    )
    expect(CI_BUILD).toBeNull()
  })
})

describe('the pages', () => {
  it('render no CI claim outside an artifact CI built', () => {
    renderWithProviders(<NativeAndroid />)
    expect(screen.queryByRole('link', { name: 'View the CI run' })).not.toBeInTheDocument()
    expect(screen.queryByText('Unsigned CI build — not a store build')).not.toBeInTheDocument()
    expect(screen.queryByText('Signed release built by CI')).not.toBeInTheDocument()
    /* And the version shown is the committed default the gate checks, not a
     * stamped value there is no run to back. */
    expect(screen.getAllByText(/1\.0/).length).toBeGreaterThan(0)
  })

  it('show the run, its stamped version and its signed state when CI built the artifact', () => {
    mockStamp.value = stamped
    renderWithProviders(<NativeIOS />)
    expect(screen.getByText('Unsigned CI build — not a store build')).toBeInTheDocument()
    const run = screen.getByRole('link', { name: 'View the CI run' })
    expect(run).toHaveAttribute('href', stamped.runUrl)
    /* The stamped version replaces the committed default in the facts table —
     * it is the version the artifact's own manifest carries. */
    expect(screen.getAllByText(/1\.4\.0/).length).toBeGreaterThan(0)
    expect(screen.queryByText('Signed release built by CI')).not.toBeInTheDocument()
  })

  it('say signed when the run had signing secrets', () => {
    mockStamp.value = { ...stamped, signed: true }
    renderWithProviders(<NativeAndroid />)
    expect(screen.getByText('Signed release built by CI')).toBeInTheDocument()
    expect(screen.queryByText('Unsigned CI build — not a store build')).not.toBeInTheDocument()
  })
})
