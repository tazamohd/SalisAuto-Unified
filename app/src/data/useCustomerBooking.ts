import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RepositoryError } from './repository'
import { customerBookingApi, type CustomerBookingCreate } from './repository/apis-customer-booking'
import { queryKeys } from './useCollection'

const KEY = ['customer-booking'] as const

/** Whether this build has a server to book with. */
export const canBook = customerBookingApi.book !== null

export function useBookingOptions() {
  return useQuery({ queryKey: [...KEY, 'options'], queryFn: () => customerBookingApi.options() })
}

/** The times on a day for the services picked. Read again when the reader comes
 *  back to the page, as other customers are booking too. */
export function useBookingSlots(date: string, serviceIds: readonly string[]) {
  return useQuery({
    queryKey: [...KEY, 'slots', date, ...serviceIds],
    queryFn: () => customerBookingApi.slots(date, serviceIds),
    enabled: date !== '',
    refetchOnWindowFocus: true,
  })
}

/** Whether a failed booking may still have been saved: the request, or its
 *  answer, was lost on the way. Any 4xx is the server saying it was not. */
export const answerLost = (error: unknown) =>
  !(error instanceof RepositoryError && error.status !== undefined && error.status >= 400 && error.status < 500)

export function useBookVisit() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: CustomerBookingCreate) => {
      if (!customerBookingApi.book) throw new Error("This build is not connected to the workshop's server.")
      return customerBookingApi.book(input)
    },
    /* A refusal means the times shown were out of date, so it reads them again,
     * as a booking does. A lost answer does not: the time may be full because
     * this customer has it, and asking again is how they find out. */
    onSettled: (_made, error) => {
      if (error && answerLost(error)) return
      void client.invalidateQueries({ queryKey: [...KEY, 'slots'] })
      void client.invalidateQueries({ queryKey: queryKeys.all('appointments') })
    },
  })
}
