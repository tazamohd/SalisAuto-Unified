import { RepositoryError } from '@/data/repository'

/** True when the server refused a save because the odometer reading is lower
 *  than the vehicle's highest earlier one (CC-04). The server names the field,
 *  so this does not match on the message text. */
export function isOdometerRollback(cause: unknown): cause is RepositoryError {
  return cause instanceof RepositoryError && cause.field === 'odometerKm'
}
