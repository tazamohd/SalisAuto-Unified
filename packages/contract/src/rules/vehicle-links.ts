/** Who owns a vehicle and which vehicle a job card is for: the two links the
 *  counter must not leave out (audit C7 and W11), once for the screens and the
 *  server. */

/** Asked when staff add a vehicle. A customer adding their own car is its
 *  owner already, and an import may bring a car whose owner is not known. */
export const VEHICLE_OWNER_REQUIRED = 'Choose who owns this vehicle. If they are new, add them as a customer first.'
export const VEHICLE_OWNER_REQUIRED_AR = 'اختر مالك هذه المركبة. إذا كان جديدًا فأضفه عميلًا أولًا.'

/** Asked when a job card is opened with neither a vehicle picked from the
 *  register nor a plate. A card opened from a booking is not asked: it takes
 *  what the booking knows, and is marked until it is linked. */
export const JOB_VEHICLE_REQUIRED = 'Pick the vehicle from the register, or enter its plate.'
export const JOB_VEHICLE_REQUIRED_AR = 'اختر المركبة من السجل، أو أدخل لوحتها.'

/** Whether a job card being opened says which vehicle it is for. */
export const jobNamesVehicle = (card: { vehicleId?: unknown; vehiclePlate?: unknown }): boolean =>
  [card.vehicleId, card.vehiclePlate].some((value) => typeof value === 'string' && value.trim() !== '')
