/** The road test, between the boxes it is typed in and the record it becomes.
 *
 *  The distance is typed in kilometres to one decimal place and saved in whole
 *  metres (`roadTestM`), so «6.4» is 6400 and never a float. */
export interface RoadTestDraft {
  distanceKm: string
  odometerKm: string
}

export const EMPTY_ROAD_TEST: RoadTestDraft = { distanceKm: '', odometerKm: '' }

export interface RoadTestReading {
  roadTestM?: number
  odometerAfterKm?: number
  /** True when what is typed cannot be a distance. */
  distanceInvalid: boolean
  odometerInvalid: boolean
  /** A real number, but less than the car arrived with. */
  odometerBelowCheckIn: boolean
}

/** Read the two boxes. An empty box is a figure nobody recorded, not a zero. */
export function readRoadTest(draft: RoadTestDraft, checkInKm: number | null): RoadTestReading {
  const distance = draft.distanceKm.trim()
  const odometer = draft.odometerKm.trim()
  const distanceOk = /^\d{1,3}(\.\d)?$/.test(distance) && Number(distance) > 0
  const odometerOk = /^\d{1,7}$/.test(odometer)
  const below = odometerOk && checkInKm !== null && Number(odometer) < checkInKm
  return {
    ...(distanceOk ? { roadTestM: Math.round(Number(distance) * 10) * 100 } : {}),
    ...(odometerOk && !below ? { odometerAfterKm: Number(odometer) } : {}),
    distanceInvalid: distance !== '' && !distanceOk,
    odometerInvalid: odometer !== '' && !odometerOk,
    odometerBelowCheckIn: below,
  }
}

/** `6400` → `6.4 km`. */
export function formatRoadTest(meters: number): string {
  return `${(meters / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })} km`
}
