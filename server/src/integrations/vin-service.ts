/** The external VIN service — the port, an honest mock, and a live NHTSA vPIC
 *  adapter that never invents a vehicle.
 *
 *  The offline decoder (`decodeVin`, `@salis/contract`) stops at what ISO 3779
 *  fixes: structure, manufacturer, country, check digit, model-year code. The
 *  model, body and engine are in positions 4–8, which each manufacturer codes
 *  privately, so they come from a service that holds the manufacturers' own
 *  filings. Same idiom as every other provider (`config.ts`):
 *
 *   - `unconfigured` (default) — no VIN leaves this server. The decode route
 *     answers with the offline decode and says the service is not configured.
 *   - `mock` — development and tests. It looks nothing up, so it returns no
 *     details and flags itself `mock: true`.
 *   - `nhtsa` — `liveNhtsaVinService`, the U.S. NHTSA vPIC API. It needs no
 *     key. Its data is what manufacturers file for vehicles sold in the
 *     United States, so Gulf-spec VINs often decode partially or come back
 *     flagged; the adapter passes the service's own flag and wording through
 *     (`clean`, `note`) rather than presenting a partial answer as a full one.
 *
 *  **What the adapter refuses.** A reply that is not vPIC's shape, or that
 *  answers for a different VIN than the one asked, is a `ProviderFailure`, not
 *  a best-effort reading. An empty value is null — "no data" — never a default.
 *
 *  **What a failure costs.** Nothing of the offline decode: the lookup is an
 *  addition to it. `lookupVinDetails` turns an unreachable or unusable service
 *  into `{ state: 'unavailable' }` so the decode is still logged and returned.
 *
 *  Selecting `nhtsa` sends each decoded VIN, and nothing else, to a
 *  third-party service outside the Kingdom. That is the deployment owner's
 *  decision, which is why it is off until the environment says otherwise.
 */
import type { VinDecode, VinServiceDetails, VinServiceLookup, VinServiceSource } from '@salis/contract'
import type { IntegrationConfig, IntegrationStatus } from './config'
import { callProvider, ProviderFailure, type FetchLike } from './http'

export type VinServiceTransport = 'unconfigured' | 'mock' | 'nhtsa'

/** What a transport answers for one VIN. */
export interface VinServiceAnswer {
  source: VinServiceSource
  mock: boolean
  fetchedAt: string
  clean: boolean
  note: string | null
  details: VinServiceDetails | null
}

export interface VinService {
  readonly name: VinServiceTransport
  /** True only for a live transport. */
  readonly configured: boolean
  /** Expects a structurally valid, normalised 17-character VIN. */
  lookup(vin: string): Promise<VinServiceAnswer>
}

const PROVIDER = 'The VIN service'

/** vPIC answers quickly or not at all; a decode at the service desk should not
 *  wait on it for the default fifteen seconds. */
const LOOKUP_TIMEOUT_MS = 8_000

/** The default. `lookupVinDetails` never calls it; a direct call refuses. */
export const unconfiguredVinService: VinService = {
  name: 'unconfigured',
  configured: false,
  async lookup() {
    throw new ProviderFailure(PROVIDER, 'No VIN service is configured in this deployment. Nothing was sent.', null)
  },
}

/** Development / test transport. It consulted no service, so it reports no
 *  details and says why. */
export const mockVinService: VinService = {
  name: 'mock',
  configured: false,
  async lookup() {
    return { source: 'mock', mock: true, fetchedAt: new Date().toISOString(), clean: true, note: null, details: null }
  },
}

/* --------------------------------------------------------------- live */

/** vPIC writes "no data" as an empty string and "does not apply to this kind
 *  of vehicle" as `Not Applicable`. Both are null here. */
function text(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || trimmed.toLowerCase() === 'not applicable') return null
  return trimmed
}

function wholeNumber(value: unknown): number | null {
  const raw = text(value)
  if (raw === null || !/^\d+$/.test(raw)) return null
  return Number(raw)
}

/** Displacement arrives as `2.998832712`; a workshop reads that as 3.0 L. */
function litres(value: unknown): number | null {
  const raw = text(value)
  if (raw === null) return null
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= 0) return null
  return Math.round(parsed * 10) / 10
}

function refuse(message: string, reply: unknown): ProviderFailure {
  return new ProviderFailure(PROVIDER, `${PROVIDER} did not return a usable answer. ${message}`, 200, reply)
}

/** Turns a vPIC `DecodeVinValues` reply into an answer.
 *
 *    { Count, Message, Results: [{ VIN, Make, Model, ModelYear, Series, Trim,
 *      BodyClass, VehicleType, Doors, EngineModel, EngineCylinders,
 *      DisplacementL, FuelTypePrimary, DriveType, TransmissionStyle,
 *      PlantCountry, ErrorCode, ErrorText, AdditionalErrorText, … }] }
 *
 *  `ErrorCode` is `"0"` for a clean decode and a comma-separated list of codes
 *  otherwise; vPIC still fills in what it can, with its own warning that the
 *  data "may not be accurate". That warning travels with the answer. */
export function vpicAnswer(vin: string, reply: unknown, fetchedAt: string): VinServiceAnswer {
  if (typeof reply !== 'object' || reply === null) throw refuse('The reply was not a JSON object.', reply)
  const results = (reply as { Results?: unknown }).Results
  if (!Array.isArray(results) || results.length === 0) throw refuse('The reply carried no result.', reply)
  const row = results[0] as Record<string, unknown> | null
  if (typeof row !== 'object' || row === null) throw refuse('The result was not an object.', reply)

  const answeredFor = text(row.VIN)
  /* vPIC always echoes the VIN it decoded. A reply that does not is not known
   * to be about this vehicle, so it is refused rather than assumed to be. */
  if (answeredFor === null) throw refuse('The reply did not say which VIN it was for.', reply)
  if (answeredFor.toUpperCase() !== vin) {
    throw refuse('The reply was for a different VIN than the one asked.', reply)
  }
  const errorCode = text(row.ErrorCode)
  if (errorCode === null) throw refuse('The reply did not say whether the decode was clean.', reply)

  const clean = errorCode === '0'
  const note = clean ? null : [text(row.ErrorText), text(row.AdditionalErrorText)].filter(Boolean).join(' ') || null
  return {
    source: 'nhtsa_vpic',
    mock: false,
    fetchedAt,
    clean,
    note,
    details: {
      make: text(row.Make),
      model: text(row.Model),
      series: text(row.Series),
      trim: text(row.Trim),
      modelYear: wholeNumber(row.ModelYear),
      bodyClass: text(row.BodyClass),
      vehicleType: text(row.VehicleType),
      doors: wholeNumber(row.Doors),
      engineModel: text(row.EngineModel),
      engineCylinders: wholeNumber(row.EngineCylinders),
      displacementLitres: litres(row.DisplacementL),
      fuelType: text(row.FuelTypePrimary),
      driveType: text(row.DriveType),
      transmission: text(row.TransmissionStyle),
      plantCountry: text(row.PlantCountry),
    },
  }
}

/** The live transport: `GET {base}/vehicles/DecodeVinValues/{vin}?format=json`.
 *  No credentials — vPIC is a public API. `fetchImpl` is injected so the
 *  contract tests drive this adapter with no test-only path inside it. */
export function liveNhtsaVinService(config: IntegrationConfig, fetchImpl: FetchLike = fetch): VinService {
  const base = config.NHTSA_VPIC_API_BASE.replace(/\/+$/, '')
  return {
    name: 'nhtsa',
    configured: true,
    async lookup(vin) {
      const { body } = await callProvider<unknown>(
        PROVIDER,
        {
          method: 'GET',
          url: `${base}/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`,
          timeoutMs: LOOKUP_TIMEOUT_MS,
        },
        fetchImpl,
      )
      return vpicAnswer(vin, body, new Date().toISOString())
    },
  }
}

export function vinServiceFor(config: IntegrationConfig): VinService {
  switch (config.VIN_SERVICE_TRANSPORT) {
    case 'mock':
      return mockVinService
    /* `nhtsa` needs no credential, only a base URL to call. Blanked out, it
     * stays unconfigured — the same no-silent-fallback rule as every provider. */
    case 'nhtsa':
      return config.vinServiceConfigured ? liveNhtsaVinService(config) : unconfiguredVinService
    default:
      return unconfiguredVinService
  }
}

/** What `POST /vin/decode` reports beside the offline decode. Never throws for
 *  a provider failure: the offline decode is complete without the service, so
 *  an unreachable vPIC is reported, logged, and does not fail the request. */
export async function lookupVinDetails(
  service: VinService,
  decoded: Pick<VinDecode, 'vin' | 'problems'>,
  log: { warn: (details: Record<string, unknown>, message: string) => void },
): Promise<VinServiceLookup> {
  if (service.name === 'unconfigured') return { state: 'unconfigured' }
  if (decoded.problems.length > 0) return { state: 'not_sent' }
  try {
    return { state: 'answered', ...(await service.lookup(decoded.vin)) }
  } catch (cause) {
    if (!(cause instanceof ProviderFailure)) throw cause
    log.warn(
      { provider: cause.provider, upstreamStatus: cause.upstreamStatus, reason: cause.message },
      'VIN service lookup failed; returning the offline decode alone',
    )
    return { state: 'unavailable' }
  }
}

export function vinServiceStatus(config: IntegrationConfig, service: VinService): IntegrationStatus {
  return {
    id: 'vin_service',
    configured: service.configured,
    requires: ['VIN_SERVICE_TRANSPORT'],
    state:
      service.name === 'nhtsa'
        ? 'live NHTSA vPIC: each decoded VIN is looked up for model, body and engine; an unusable reply leaves the offline decode standing'
        : service.name === 'mock'
          ? 'mock transport: every lookup is flagged mock and returns no vehicle details'
          : config.VIN_SERVICE_TRANSPORT === 'nhtsa'
            ? 'selected without a base URL (NHTSA_VPIC_API_BASE is empty): VINs are decoded offline only'
            : 'unconfigured: VINs are decoded offline only and none is sent to an external service',
    dependency: 'NHTSA vPIC public API (U.S.-market manufacturer filings; Gulf-spec coverage is partial)',
  }
}
