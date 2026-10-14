import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { ModalProvider } from '@/components/ui/Modal'
import { ToastProvider } from '@/components/ui/Toast'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { AppRoutes } from '@/routes'
import { TestRoleBar } from '@/components/shell/TestRoleBar'
import { NativeBridge } from '@/providers/NativeProvider'
import { PushBridge } from '@/providers/PushBridge'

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
