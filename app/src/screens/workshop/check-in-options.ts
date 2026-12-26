import { CHECK_IN_BELONGINGS, type CheckInBelonging, type FuelLevel } from '@contract'

/** The five levels the Workshop Flow canvas's check-in board offers, which is
 *  one more than this screen had: there was no way to record an **empty** tank,
 *  so a vehicle that arrived dry was logged as a quarter full.
 *
 *  The board draws them as the mono glyphs `E · 1/4 · 1/2 · 3/4 · F`, to fit
 *  five across. They are words here because the glyphs are abbreviations, and
 *  `Empty`/`Full` already carry Arabic (`فارغ`/`كامل`) where `E`/`F` would be
 *  two new keys that mean nothing to read aloud in either language. The
 *  contract's stable keys are what the draft holds and the server stores; the
 *  label is the screen's to translate. */
export const FUEL_LABEL: Readonly<Record<FuelLevel, string>> = {
  empty: 'Empty',
  quarter: '1/4',
  half: '1/2',
  three_quarter: '3/4',
  full: 'Full',
}
export const BELONGING_LABEL: Readonly<Record<CheckInBelonging, string>> = {
  sunglasses: 'Sunglasses',
  phone_charger: 'Phone charger',
  documents: 'Documents',
  spare_key: 'Spare key',
  gps_device: 'GPS device',
}
export const BELONGING_KEYS: ReadonlySet<string> = new Set(CHECK_IN_BELONGINGS)
