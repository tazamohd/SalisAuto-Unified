/** Screens owned by MM-01 — the driver master record.
 *
 *  The roster of who may drive, under which licence, and until when. It is a
 *  *record*, not an account: nothing here signs anybody in, and the record
 *  carries no credential of any kind.
 *
 *  The barrel is this domain's own file, like every other domain's: the route
 *  table composes the barrels and refuses to let two of them claim the same
 *  screen name, which is why several features can add routes at once without
 *  meeting in `routes/index.tsx`. */
import type { DomainScreens } from '../registry'
import { Drivers } from '../registry/Drivers'
import { DriverDetail } from '../registry/DriverDetail'

export const SCREENS: DomainScreens = {
  'Drivers-List': Drivers,
  'DriverDetail': DriverDetail,
}
