import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { z } from 'zod'
import { Form, useZodForm } from '@/components/ui/Form'
import { BayPicker } from '@/components/appointments/BayPicker'
import { renderWithProviders } from '../helpers/render'

/** With no active service bay the picker keeps the free-text Bay field, so an
 *  organization that has not set its bays up yet can still take a booking. */
function Harness() {
  const form = useZodForm({
    schema: z.object({ bay: z.string().trim().min(1, 'Pick a bay.'), bayId: z.string().optional() }),
    initial: { bay: '', bayId: '' },
    onSubmit: async () => {},
  })
  return (
    <Form form={form}>
      <BayPicker />
    </Form>
  )
}

describe('BayPicker with no bays', () => {
  it('falls back to the free-text Bay field and says why', async () => {
    renderWithProviders(<Harness />, { role: 'advisor' })
    await waitFor(() => expect(screen.getByLabelText(/Bay/).tagName).toBe('INPUT'))
    expect(screen.getByText('No bays set up yet — type the bay name.')).toBeInTheDocument()
  })
})
