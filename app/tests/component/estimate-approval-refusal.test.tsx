import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { EstimateDetail } from '@/screens/workshop/EstimateDetail'
import { renderWithProviders } from '../helpers/render'

const REASON = {
  en: 'The person who raised this cannot also approve it.',
  ar: 'لا يمكن لمن أنشأ هذا الطلب أن يعتمده أيضًا. يجب أن يعتمده شخص آخر.',
}

vi.mock('@/screens/workshop/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/workshop/api')>()),
  approveEstimate: () =>
    Promise.reject(new RepositoryError('forbidden', REASON.en, { status: 403, messages: REASON })),
}))

/** Whoever raised an estimate cannot approve it. The screen has to say that,
 *  not that their role is at fault, and in the language they read. */
describe('an approval refused because the approver raised it', () => {
  it.each(['en', 'ar'] as const)('gives the reason in %s', async (language) => {
    renderWithProviders(<EstimateDetail />, {
      role: 'owner',
      language,
      route: '/estimate-detail?id=EST-0230',
    })
    await screen.findByRole('heading', { name: 'EST-0230' })
    await userEvent.click(screen.getByRole('button', { name: language === 'ar' ? 'اعتماد' : 'Approve' }))
    expect(await screen.findByText(REASON[language])).toBeInTheDocument()
  })
})
