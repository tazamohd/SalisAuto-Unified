import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Technician profiles — portal and app (BLK-013, pack T).
 *
 *  Live, the screens show the linked technician's real specialty and rating
 *  and save the technician's own phone / emergency contact through
 *  `PATCH /technician-profile/me` — sending only the whitelisted keys that
 *  changed. With no API the form is disabled with a reason, and no phone
 *  number is invented. */

type Api = Record<string, (...args: unknown[]) => Promise<unknown>>
const live = vi.hoisted(() => ({ api: null as Api | null, attendanceFails: false }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get technicianProfileApi() {
      return live.api
    },
    /* The attendance strip's read, failing on demand (A6 minor). */
    repository: new Proxy(mod.repository, {
      get(target, key: string) {
        const collection = (target as unknown as Record<string, Record<string, unknown>>)[key]
        if (key !== 'timeClockEntries' || !collection) return collection
        return {
          ...collection,
          async list(...args: unknown[]) {
            if (live.attendanceFails) throw new mod.RepositoryError('network', 'Attendance service unreachable')
            return (collection.list as (...a: unknown[]) => Promise<unknown>)(...args)
          },
        }
      },
    }),
  }
})

const ME = {
  linked: true,
  technician: { id: '01TECH00000000000000000001', name: 'Saeed Al-Zahrani', specialty: 'Electrical', rating: 4.5, activeJobs: 3 },
  profile: {
    phone: '+966 55 210 4471',
    emergencyContactName: 'Huda Al-Harbi',
    emergencyContactPhone: '0551112222',
    updatedAt: '2026-09-20T10:00:00.000Z',
  },
}

beforeEach(() => {
  live.api = null
  live.attendanceFails = false
})

const SCREENS = [
  ['TechnicianPortalProfile', () => import('@/screens/portals/technician/TechnicianPortalProfile')],
  ['TechnicianAppProfile', () => import('@/screens/portals/technician/TechnicianAppProfile')],
] as const

for (const [name, load] of SCREENS) {
  describe(name, () => {
    it('demo: disables the form and says why, inventing no contact details', async () => {
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      expect(await screen.findByText('Saving your contact details needs a live server')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Save/ })).toBeDisabled()
      expect(screen.getByLabelText('Phone')).toHaveValue('')
      expect(screen.getByLabelText('Phone')).toBeDisabled()
    })

    it('live: shows the real technician and saves only the changed whitelisted key', async () => {
      const update = vi.fn(async () => ({ ...ME.profile, phone: '0559998888' }))
      live.api = { me: async () => ME, update }
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      expect(await screen.findByText('Electrical')).toBeInTheDocument()
      expect(screen.getByText('4.5')).toBeInTheDocument()
      const phone = screen.getByLabelText('Phone')
      await waitFor(() => expect(phone).toHaveValue('+966 55 210 4471'))
      fireEvent.change(phone, { target: { value: '0559998888' } })
      fireEvent.click(screen.getByRole('button', { name: /Save/ }))

      await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
      expect(update).toHaveBeenCalledWith({ phone: '0559998888' })
    })

    it('attendance: a failed read says so and retries, instead of claiming no entries', async () => {
      live.attendanceFails = true
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      expect(await screen.findByText('Attendance could not be loaded', {}, { timeout: 5000 })).toBeInTheDocument()
      expect(screen.queryByText('No time entries recorded')).not.toBeInTheDocument()

      live.attendanceFails = false
      fireEvent.click(screen.getByRole('button', { name: /Try again|Retry/ }))
      await waitFor(() => expect(screen.queryByText('Attendance could not be loaded')).not.toBeInTheDocument())
    })

    it('live: an unlinked account cannot edit', async () => {
      live.api = { me: async () => ({ linked: false, technician: null, profile: null }), update: vi.fn() }
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      expect(await screen.findByText('Your account is not linked to a technician record')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Save/ })).toBeDisabled()
    })
  })
}
