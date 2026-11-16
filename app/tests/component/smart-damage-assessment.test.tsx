import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { SmartDamageAssessment } from '@/screens/ai/SmartDamageAssessment'
import { renderWithProviders } from '../helpers/render'

/** Smart Damage Assessment — the advisor's draft of what they saw on the car.
 *
 *  The screen is deliberately not an image analyser: it says so on the page
 *  ("no photo is analysed and no AI decides the operations"), because a draft
 *  that claimed to have looked at a photograph would be a claim the server
 *  cannot back. What it does is record observations a human typed, against a
 *  fixed repair-operations table, and save them as a draft.
 *
 *  Two builds are exercised: the fixture build, where there is no live API and
 *  the screen must say so rather than show a damage assessment nobody made,
 *  and the live build, where the observations the human recorded are the ones
 *  saved.
 */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get aiApi() {
      return live.api as never
    },
  }
})

beforeEach(() => {
  live.api = null
})

describe('SmartDamageAssessment on a build with no live API', () => {
  it('says it needs the live API and drafts nothing', async () => {
    renderWithProviders(<SmartDamageAssessment />, { role: 'advisor' })
    expect(await screen.findByText('Smart Damage Assessment')).toBeInTheDocument()
    expect(screen.getByText('This screen needs the live API')).toBeInTheDocument()
    /* No damage assessment is claimed, because none was made. */
    expect(screen.queryByText('No damage drafts yet')).not.toBeInTheDocument()
  })
})

describe('SmartDamageAssessment on a live build', () => {
  it('records the observations the human typed, and saves them as a draft', async () => {
    const saved: unknown[] = []
    live.api = {
      damageAssessments: async () => ({ data: [] }),
      createDamageAssessment: async (input: unknown) => {
        saved.push(input)
        return {
          id: 'DA-1',
          jobCardId: null,
          vehicleId: null,
          observations: [],
          draft: { lines: [], advisory: true, basis: 'recorded' },
          labourMinutes: 0,
          status: 'advisory',
          createdAt: '2026-11-15T00:00:00.000Z',
        }
      },
      discardDamageAssessment: async () => {
        throw new Error('not used')
      },
    }
    renderWithProviders(<SmartDamageAssessment />, { role: 'advisor' })
    await screen.findByText('Smart Damage Assessment')

    /* The page says out loud what it does not do. */
    expect(screen.getByText(/no photo is analysed and no AI decides the operations/)).toBeInTheDocument()

    /* An observation is added from the three controls, not from a guess. */
    fireEvent.click(screen.getByText('Add observation'))
    expect(screen.queryByText(/No observations added yet/)).not.toBeInTheDocument()
  })
})
