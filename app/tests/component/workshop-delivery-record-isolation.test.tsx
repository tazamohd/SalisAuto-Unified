import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { Link } from 'react-router'
import { JOBS } from '@/data/generated/tables'
import { WorkshopDelivery } from '@/screens/workshop/WorkshopDelivery'
import { renderWithProviders } from '../helpers/render'

/** Query-string navigation keeps the route mounted. Handover observations
 * belong to the selected car, never to the next car opened in that route. */
describe('Delivery record isolation', () => {
  it('clears unsaved checks, mileage and override when another job is selected', async () => {
    const first = JOBS[0]!
    const second = JOBS[1]!
    renderWithProviders(
      <>
        <Link to={`/workshop-delivery?id=${second.id}`}>Select another job</Link>
        <WorkshopDelivery />
      </>,
      { role: 'advisor', route: `/workshop-delivery?id=${first.id}` },
    )
    await screen.findAllByText(new RegExp(first.id))
    fireEvent.click(screen.getByRole('checkbox', { name: /Keys handed over/ }))
    /*  The odometer strip labels its one field «At Delivery», beside the
     *  read-only check-in reading; «Reading (km)» was the pre-board label. */
    fireEvent.change(screen.getByLabelText(/At Delivery/), { target: { value: '50000' } })
    fireEvent.change(screen.getByLabelText('Supervisor override reason'), {
      target: { value: 'Replacement instrument cluster on the first vehicle' },
    })
    expect(screen.getByRole('checkbox', { name: /Keys handed over/ })).toBeChecked()

    fireEvent.click(screen.getByRole('link', { name: 'Select another job' }))
    await screen.findAllByText(new RegExp(second.id))
    expect(screen.getByRole('checkbox', { name: /Keys handed over/ })).not.toBeChecked()
    expect(screen.getByLabelText(/At Delivery/)).toHaveValue('')
    expect(screen.getByLabelText('Supervisor override reason')).toHaveValue('')
  })
})
