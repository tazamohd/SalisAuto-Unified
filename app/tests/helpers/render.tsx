import type { ComponentType, ReactElement, ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { render, type RenderResult } from '@testing-library/react'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { ModalProvider } from '@/components/ui/Modal'
import { ToastProvider } from '@/components/ui/Toast'
import { STORAGE_KEYS } from '@/lib/storage'
import type { Language, RoleId } from '@/data/types'
import { AR } from '@/data/generated/ar'
import { AR_SUPPLEMENT } from '@/data/ar-supplement'
import { loadArOverrides } from '@/data/ar-overrides'

/** The overrides arrive as three lazy shard chunks (ar-overrides.ts); the test
 *  harness resolves them once, synchronously for every later call. */
const AR_OVERRIDES = await loadArOverrides()

/** What `t()` renders for `source` in Arabic: the same merge, in the same
 *  order, as PreferencesProvider. For asserting on a value that reaches the
 *  screen through a dictionary — a status, a catalogue part, a demo name. */
export function arabic(source: string): string {
  return AR_OVERRIDES[source] ?? AR_SUPPLEMENT[source] ?? AR[source] ?? source
}

/** The provider stack from `App.tsx`, minus the router which tests supply as a
 *  `MemoryRouter` so navigation is observable.
 *
 *  Screens read their role and language from providers, so a test that mounts a
 *  screen bare would exercise a program that never runs in production. Retries
 *  are off: a query that fails should fail the test immediately, not after
 *  three silent attempts. */
export interface HarnessOptions {
  role?: RoleId
  language?: Language
  route?: string
  /** Router `location.state` of the first entry: what the flow that sent the
   *  reader to `route` carried, for a screen that reads it. */
  routerState?: unknown
}

function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return (
    <QueryClientProvider client={client}>
      <PreferencesProvider>
        <SessionProvider>
          <ToastProvider>
            <ModalProvider>{children}</ModalProvider>
          </ToastProvider>
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  )
}

/** Seeds the preferences and session that the providers read at first render.
 *  They read storage in a `useState` initialiser, so this has to happen before
 *  the tree mounts.
 *
 *  `language` defaults to English here, independent of whatever the app's own
 *  default is. `initialLanguage()` in `PreferencesProvider` decides what a real
 *  session with no stored preference sees — Arabic — but this suite's ~4,300
 *  tests were written against source-language (English) assertions, and a test
 *  that does not care about language should not silently change what it
 *  renders every time the product default changes. Explicit opt-in to Arabic
 *  (`{ language: 'ar' }`) is the pattern the Arabic-specific tests already use;
 *  this makes the English case equally explicit instead of implicit. */
function seed({ role, language = 'en' }: HarnessOptions): void {
  if (role) window.localStorage.setItem(STORAGE_KEYS.role, role)
  window.localStorage.setItem(STORAGE_KEYS.lang, language)
}

export function renderWithProviders(ui: ReactElement, options: HarnessOptions = {}): RenderResult {
  seed(options)
  const route = options.route ?? '/'
  /* A plain string unless there is state to carry, so every other entry is
   *  written to the history exactly as it was before `routerState` existed. */
  const entry = options.routerState === undefined ? route : { pathname: route, state: options.routerState }
  return render(
    <Providers>
      <MemoryRouter initialEntries={[entry]}>{ui}</MemoryRouter>
    </Providers>
  )
}

/** Mounts a screen component by reference, so a `.ts` test file can render a
 *  screen without needing JSX of its own. */
export function renderScreen(
  Screen: ComponentType,
  options: HarnessOptions = {}
): RenderResult {
  return renderWithProviders(<Screen />, options)
}
