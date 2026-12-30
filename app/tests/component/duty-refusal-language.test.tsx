import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { bilingualReason } from '@/lib/refusal-text'
import { asFormError } from '@/screens/feature/inventory/movement-modal'
import { errorText } from '@/screens/portals/technician/time-clock-parts'
import { useJobStage } from '@/screens/workshop/useJobStage'
import { renderWithProviders } from '../helpers/render'

const REASON = { en: 'You performed the repair. Someone else must.', ar: 'نفّذت الإصلاح. يجب أن يقوم بذلك شخص آخر.' }
const refusal = () => new RepositoryError('forbidden', REASON.en, { status: 403, messages: REASON })

vi.mock('@/screens/workshop/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/workshop/api')>()),
  transitionJob: () => Promise.reject(refusal()),
}))

function PassQc() {
  const stage = useJobStage()
  return (
    <>
      <button type="button" disabled={!stage.job} onClick={() => void stage.advance('delivery')}>
        go
      </button>
      <p data-testid="error">{stage.error}</p>
    </>
  )
}

/** Being on both sides of a duty is refused by the server with the reason in
 *  English and Arabic. Each screen has to show the reader's half. */
describe('a refusal because the same person did both halves', () => {
  it.each(['en', 'ar'] as const)('is shown in %s when a job card cannot move', async (language) => {
    renderWithProviders(<PassQc />, { role: 'owner', language, route: '/workshop-qc?id=A3F8B2C1' })
    const go = await screen.findByRole('button', { name: 'go' })
    await vi.waitFor(() => expect(go).toBeEnabled())
    await userEvent.click(go)
    await vi.waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent(REASON[language]))
  })

  it('is shown in Arabic by the stock movement and time entry forms', () => {
    expect(JSON.stringify([asFormError(refusal(), true).message, errorText(refusal(), true)?.message])).toBe(
      JSON.stringify([REASON.ar, REASON.ar]),
    )
    expect(errorText(refusal())?.message).toBe(REASON.en)
  })

  it('leaves a refusal without an Arabic half to the screen', () => {
    expect(bilingualReason(new RepositoryError('forbidden', 'No.'), true)).toBeUndefined()
    expect(bilingualReason(new Error('No.'), true)).toBeUndefined()
  })
})
