/** The call an agent is on while they book for the caller.
 *
 *  A call is only saved once it is finished, so an agent who leaves the console
 *  to book would lose what they had typed, and the saved call would not name
 *  the booking. The console hands the call to the booking page and the booking
 *  page hands it back with the booking. It travels in the router's state, not
 *  the address: a phone number does not belong in a link or a server log. */
export interface CallInHand {
  direction: string
  phone: string
  disposition: string
  startedAt: string
  endedAt: string
  notes: string
  status: string
  followUpDue: string
  customer: { id: string; label: string } | null
  vehicleId: string
  jobCardId: string
  /** The booking made for the caller, once there is one. */
  appointment: { id: string; label: string } | null
}

/** The call carried by the page the reader came from, or `null`. */
export function callInHand(state: unknown): CallInHand | null {
  const call = (state as { call?: Partial<CallInHand> } | null | undefined)?.call
  return call && typeof call.phone === 'string' && typeof call.direction === 'string' ? (call as CallInHand) : null
}
