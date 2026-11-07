import { useEffect, useMemo, useRef } from 'react'
import { decodeVin } from '@contract'
import { Field, useFormContext } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { VEHICLE_BRANDS, vehicleBrandByName } from '@/data/vehicle-catalog'
import { normalizeVin } from '@/lib/vin'

/** A VIN field that fills the vehicle fields beside it.
 *
 *  The decoder is the contract's own, offline one (`decodeVin`): the first
 *  three characters name the manufacturer and the tenth names the model year,
 *  and both are read the moment seventeen characters are in the box — no
 *  network call, so the counter never waits. What the VIN does **not** encode
 *  in any public way is the series or the trim (positions 4–8 are each
 *  maker's private coding), so those two stay the advisor's to type; a tool
 *  that printed "Camry" from a VIN would be guessing.
 *
 *  Autofill never overwrites: a brand or year already chosen stays, so a VIN
 *  typed after the car was named cannot silently change it. The decoded
 *  reading is shown under the field either way, so a disagreement is visible. */
export function VinAutofill({ disabled }: { disabled?: boolean }) {
  const { t } = usePreferences()
  const form = useFormContext()
  const raw = typeof form.values.vin === 'string' ? form.values.vin : ''
  const vin = normalizeVin(raw)

  const decoded = useMemo(() => (vin.length === 17 ? decodeVin(vin) : null), [vin])
  const brand = decoded?.make ? matchBrand(decoded.make) : undefined

  // Fill once per distinct VIN, and only the fields still empty.
  const filledFor = useRef<string>('')
  useEffect(() => {
    if (!decoded || filledFor.current === decoded.vin) return
    filledFor.current = decoded.vin
    if (brand && !form.values.vehicleBrand) form.setValue('vehicleBrand', brand.id)
    if (decoded.modelYear && !form.values.vehicleYear) form.setValue('vehicleYear', String(decoded.modelYear))
  }, [decoded, brand, form])

  return (
    <div className="flex flex-col gap-1">
      <Field
        name="vin"
        label="VIN"
        kind="vin"
        hint="Optional. 17 characters; the brand and model year fill in from it."
        disabled={disabled}
      />
      {decoded && decoded.problems.length === 0 ? (
        <span role="status" className="flex items-center gap-1.5 text-xs text-blue-ink">
          <Icon name="ScanLine" size={14} className="flex-shrink-0" />
          {decoded.make || decoded.modelYear ? (
            <>
              {t('Decoded')}
              {': '}
              <span dir="ltr">
                {[brand ? t(brand.name) : decoded.make, decoded.modelYear ? String(decoded.modelYear) : '']
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </>
          ) : (
            t('This manufacturer code is not in the decoder. Pick the brand by hand.')
          )}
        </span>
      ) : null}
    </div>
  )
}

/** Which vehicle fields currently hold exactly what the VIN decodes to — the
 *  fields `VinAutofill` filled, or that agree with it. `VehicleFields` paints
 *  those in the blue auto-filled tint (MASTER §5 "Forms") so the advisor can
 *  tell a decoded value from a typed one; a value changed by hand loses the
 *  tint because it no longer matches. */
export function useVinFilled(values: Record<string, unknown>): { brand: boolean; year: boolean } {
  const raw = typeof values.vin === 'string' ? values.vin : ''
  const vin = normalizeVin(raw)
  const decoded = useMemo(() => (vin.length === 17 ? decodeVin(vin) : null), [vin])
  if (!decoded || decoded.problems.length > 0) return { brand: false, year: false }
  const brand = decoded.make ? matchBrand(decoded.make) : undefined
  return {
    brand: Boolean(brand) && values.vehicleBrand === brand?.id,
    year: decoded.modelYear !== null && values.vehicleYear === String(decoded.modelYear),
  }
}

/** The catalogue brand a decoder make names — "Toyota" exactly, "Mercedes" as
 *  the start of "Mercedes-Benz", "General Motors" nowhere (null). */
function matchBrand(make: string) {
  const exact = vehicleBrandByName(make)
  if (exact) return exact
  const needle = make.trim().toLowerCase()
  return VEHICLE_BRANDS.find(
    (entry) =>
      entry.id !== 'other' &&
      (entry.name.toLowerCase().startsWith(needle) || needle.startsWith(entry.name.toLowerCase()))
  )
}
