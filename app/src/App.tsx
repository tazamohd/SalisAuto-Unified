import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { ModalProvider } from '@/components/ui/Modal'
import { ToastProvider } from '@/components/ui/Toast'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { AppRoutes } from '@/routes'
import { TestRoleBar } from '@/components/shell/TestRoleBar'
import { ImpersonationBannerMount } from '@/components/shell/ImpersonationBannerMount'
import { NativeBridge } from '@/providers/NativeProvider'
import { PushBridge } from '@/providers/PushBridge'
import { UnhandledErrorToaster } from '@/components/shell/UnhandledErrorToaster'

// Mock data never goes stale, and won't once it's real either — the screens
// here are dashboards and registries, not tickers.
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false } },
})

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <SessionProvider>
          <RepositoryProvider>
            <ToastProvider>
              {/* The safety net for server refusals no screen caught (H2):
                  renders nothing, listens for unhandled RepositoryError
                  rejections and toasts them in the reader's language. At the
                  app root because the silent-failure audit found cases in
                  three different shells. */}
              <UnhandledErrorToaster />
              <ModalProvider>
                <BrowserRouter basename={import.meta.env.BASE_URL}>
                  {/* Splash, status bar, Android back, keyboard and deep
                      links. Renders nothing, and every call it makes is inert
                      off native — inside the router because back is a
                      navigation decision. */}
                  <NativeBridge />
                  {/* Push opt-in, registration and tap-to-open. Renders
                      nothing off native or before sign-in. */}
                  <PushBridge />
                  {/* OC-07. Renders nothing unless platform support is
                      acting as this account. At the app root rather than in a
                      shell for the same reason as the role bar below: an
                      impersonated session can be in the back office, a portal
                      or the customer app, and a banner only one shell rendered
                      would vanish exactly where it matters most.

                      The mount is a few lines; the banner itself is behind a
                      dynamic import, so it costs the entry chunk nothing for
                      the sessions that will never show it — which is all of
                      them but a handful. `check-bundle` is why: the entry
                      budget is the one every first paint pays. */}
                  <ImpersonationBannerMount />
                  <AppRoutes />
                  {/* Renders nothing unless the signed-in account is the
                      all-access test identity. Mounted here rather than in a
                      shell because the roles it can act as span three of
                      them. */}
                  <TestRoleBar />
                </BrowserRouter>
              </ModalProvider>
            </ToastProvider>
          </RepositoryProvider>
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  )
}
