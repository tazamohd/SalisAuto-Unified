/** The external VIN service — the shape of what it adds to an offline decode.
 *
 *  `decodeVin` (`./vin`) reads only what ISO 3779 fixes and returns the VDS
 *  raw, because positions 4–8 are each manufacturer's private coding. Model,
 *  body and engine come from a service that holds the manufacturers' own
 *  submissions. The one adapter that ships is NHTSA vPIC, whose data is what
 *  manufacturers file for vehicles sold in the United States — so a Gulf-spec
 *  VIN often comes back partial or flagged, and this shape carries that
 *  honestly instead of smoothing it over:
 *
 *  - every field is nullable, and null means "the service has no data", never
 *    a default;
 *  - `clean` is false whenever the service itself flagged the decode, and
 *    `note` carries its own words about why;
 *  - `mock: true` is reserved for the development transport, which looks
 *    nothing up and returns `details: null`.
 *
 *  Nothing here is a claim the offline decoder makes. A screen shows the
 *  source beside these values.
 */
import { z } from 'zod'

export const vinServiceSource = z.enum(['nhtsa_vpic', 'mock'])
export type VinServiceSource = z.infer<typeof vinServiceSource>

/** What the service reported about the vehicle. Null is "no data". */
export const vinServiceDetails = z.object({
  make: z.string().nullable(),
  model: z.string().nullable(),
  series: z.string().nullable(),
  trim: z.string().nullable(),
  modelYear: z.number().int().nullable(),
  bodyClass: z.string().nullable(),
  vehicleType: z.string().nullable(),
  doors: z.number().int().nullable(),
  engineModel: z.string().nullable(),
  engineCylinders: z.number().int().nullable(),
  displacementLitres: z.number().nullable(),
  fuelType: z.string().nullable(),
  driveType: z.string().nullable(),
  transmission: z.string().nullable(),
  plantCountry: z.string().nullable(),
})
export type VinServiceDetails = z.infer<typeof vinServiceDetails>

/** How the service lookup that rides on `POST /vin/decode` ended.
 *
 *  - `unconfigured` — this deployment has no VIN service selected; nothing
 *    was sent anywhere.
 *  - `not_sent` — the VIN is not seventeen legal characters, so there was
 *    nothing a service could decode and it was not asked.
 *  - `unavailable` — the service was asked and did not give a usable answer.
 *    The offline decode stands on its own.
 *  - `answered` — what the service said, with its source and its own caveats.
 */
export const vinServiceLookup = z.discriminatedUnion('state', [
  z.object({ state: z.literal('unconfigured') }),
  z.object({ state: z.literal('not_sent') }),
  z.object({ state: z.literal('unavailable') }),
  z.object({
    state: z.literal('answered'),
    source: vinServiceSource,
    mock: z.boolean(),
    fetchedAt: z.string(),
    /** False when the service flagged the decode (bad check digit, positions
     *  it has no data for, …). The details may then be incomplete or wrong. */
    clean: z.boolean(),
    /** The service's own explanation when `clean` is false. English, as sent. */
    note: z.string().nullable(),
    details: vinServiceDetails.nullable(),
  }),
])
export type VinServiceLookup = z.infer<typeof vinServiceLookup>

/** True when the service answered but holds nothing that describes the car. */
export function vinServiceDetailsEmpty(details: VinServiceDetails | null): boolean {
  if (details === null) return true
  return Object.values(details).every((value) => value === null)
}
