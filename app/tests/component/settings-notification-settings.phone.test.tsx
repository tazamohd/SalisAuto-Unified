import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { NotificationSettings } from '@/screens/settings/NotificationSettings'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from './_helpers/renderScreen'

const server = vi.hoisted(() => ({ rows: [] as { category: string; push: boolean }[] }))

vi.mock('@/data/repository/apis-notification-preferences', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-notification-preferences')>()),
  notificationPreferencesApi: {
    list: async () => ({ rows: server.rows }),
    devices: async () => ({ rows: [] }),
    setPush: async () => undefined,
  },
}))

/** Notification settings at 390px: no table — a row per category with its
 *  switch — and the empty and device states in one column. */
describe('NotificationSettings on a phone', () => {
  it('draws the phone header and a switch per category without a table, in both languages', async () => {
    setViewportWidth(390)
    server.rows = [
      { category: 'job', push: true },
      { category: 'stock', push: false },
    ]
    await forEachLanguage(
      NotificationSettings,
      async ({ t, label }) => {
        expect(await screen.findAllByRole('switch'), label).toHaveLength(2)
        expect(headingText(), label).toBe(t('Notification settings'))
        expect(screen.queryByRole('table'), label).toBeNull()
        expect(screen.queryByTestId('page-header'), label).toBeNull()
        expect(await screen.findByText(t('No devices registered')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })

  it('keeps the empty state when the server returns no category', async () => {
    setViewportWidth(390)
    server.rows = []
    await forEachLanguage(
      NotificationSettings,
      async ({ t, label }) => {
        expect(await screen.findByText(t('No notification categories')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })
})
