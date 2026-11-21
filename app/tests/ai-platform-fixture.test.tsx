/** The AI platform on a build with no API (batch 8).
 *
 *  `aiApi` is null here, as on every fixture build: there is deliberately no
 *  mock of an assistant reply, a recommendation or a consent record. Each AI
 *  screen must say it needs the live API rather than render anything a model
 *  or a recommender might have produced — and the three retired chatbot
 *  routes must still land on the one assistant surface. */
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { ToastProvider } from '@/components/ui/Toast'
import { STORAGE_KEYS } from '@/lib/storage'
import { AppRoutes } from '@/routes'
import { SCREENS } from '@/data/generated/screens'
import { renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits the
 * three MVP screens this table renders; the loader indirection kept them
 * invisible to it. The dynamic loaders for the rest stay — they are not MVP
 * targets and their form is this file's own idiom. */
import { SmartDamageAssessment } from '@/screens/ai/SmartDamageAssessment'
import { SmartAssignment, SmartPartsRecommender } from '@/screens/ai/Recommenders'

const GAP = 'This screen needs the live API'

describe('AI screens without an API', () => {
  it.each([
    ['AIAssistant', () => import('@/screens/ai/AIAssistant').then((m) => m.AIAssistant)],
    ['ModelSettings', () => import('@/screens/ai/ModelSettings').then((m) => m.ModelSettings)],
    ['PromptLibrary', () => import('@/screens/ai/PromptLibrary').then((m) => m.PromptLibrary)],
    ['AutomationRules', () => import('@/screens/admin/AutomationRules').then((m) => m.AutomationRules)],
    ['SmartDamageAssessment', () => Promise.resolve(SmartDamageAssessment)],
    ['SmartAssignment', () => Promise.resolve(SmartAssignment)],
    ['SmartInventoryForecasting', () => import('@/screens/ai/Recommenders').then((m) => m.SmartInventoryForecasting)],
    ['SmartPartsRecommender', () => Promise.resolve(SmartPartsRecommender)],
  ])('%s shows the honest gap and nothing invented', async (_, load) => {
    const Screen = await load()
    renderScreen(Screen, { role: 'owner' })
    expect(await screen.findByText(GAP)).toBeInTheDocument()
    expect(screen.queryByText('AI-generated')).toBeNull()
  })

  it.each([
    ['MLFraudDetection', 'trained fraud-detection model service'],
    ['NeuralNetworkPrediction', 'trained model-serving infrastructure'],
  ])('%s names the external dependency it is deferred behind', async (name, dependency) => {
    const module = await import(`@/screens/ai/${name}.tsx`)
    renderScreen(module[name], { role: 'owner' })
    expect(await screen.findByText(dependency)).toBeInTheDocument()
    expect(screen.getByText('Deferred: needs an external service this deployment does not have')).toBeInTheDocument()
  })
})

describe('retired chatbot routes', () => {
  function Probe() {
    return <span data-testid="path">{useLocation().pathname}</span>
  }

  const assistant = SCREENS.find((s) => s.name === 'AIAssistant')?.route

  it('removed the three screens from the screen list', () => {
    const names = SCREENS.map((s) => s.name)
    for (const retired of ['AI-Chatbot', 'AI-Chatbot-Assistant', 'AI-Service-Advisor']) {
      expect(names).not.toContain(retired)
    }
    expect(assistant).toBeTruthy()
  })

  it.each(['/ai-chatbot', '/ai-chatbot-assistant', '/ai-service-advisor'])('%s redirects to the assistant', async (route) => {
    window.localStorage.setItem(STORAGE_KEYS.role, 'owner')
    window.localStorage.setItem(STORAGE_KEYS.lang, 'en')
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <PreferencesProvider>
          <SessionProvider>
            <RepositoryProvider>
              <ToastProvider>
                <MemoryRouter initialEntries={[route]}>
                  <AppRoutes />
                  <Probe />
                </MemoryRouter>
              </ToastProvider>
            </RepositoryProvider>
          </SessionProvider>
        </PreferencesProvider>
      </QueryClientProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe(assistant))
  })
})
