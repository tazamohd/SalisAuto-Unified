import { useEffect, useMemo, useRef } from 'react'
import { z } from 'zod'
import { VEHICLE_YEAR_MIN, vehicleYearMax } from '@contract'
import { BrandMark } from '@/components/ui/BrandMark'
import { Field, ServerValidationError, useFormContext, type FieldOption } from '@/components/ui/Form'
import {
  VEHICLE_BRANDS,
  composeVehicleLabel,
  parseVehicleLabel,
  vehicleBrandById,
  vehicleBrandByName,
  type VehicleParts,
} from '@/data/vehicle-catalog'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useVinFilled } from './VinAutofill'

/** The vehicle, as four fields instead of one line.
 *
 *  "Toyota Camry 2022" typed into one box was the design's shortcut, and it
 *  made every report that wanted "how many Toyotas this month" parse a string.
 *  The brand is a picker over the built-in catalogue (with the brand's mark
 *  beside each name), the series follows the brand, the model is the trim or
 *  engine code the advisor reads off the boot lid, and the year is a list.
 *  `vehicleFormFields` is the zod fragment a form spreads into its schema;
 *  `vehicleSave` turns the parsed values into what the API takes, with the
 *  one-line label composed from the parts so the board and the search keep
 *  working unchanged.
 *
 *  Form values are strings throughout (that is what the controls hold); the
 *  schema turns the year into a number. */

const modelYear = z
  .number()
  .int()
  .min(VEHICLE_YEAR_MIN)
  .refine((year) => year <= vehicleYearMax(), 'The model year cannot be further ahead than next year.')

export const vehicleFormFields = {
  vehicleBrand: z.string().min(1, 'Select the brand.'),
  vehicleSeries: z.string().trim().max(80).optional(),
  vehicleModel: z.string().trim().max(60).optional(),
  vehicleYear: z.string().min(1, 'Select the model year.').transform(Number).pipe(modelYear),
}

/** The same four fields with the brand and the year not required — for a
 *  record saved before the parts existed (`vehicleIsLegacy`). Such a record
 *  carries only its one-line label, and a best-effort reading of it may find
 *  no catalogue brand ("Something Old") or no year; insisting on both would
 *  mean the time, the bay or the complaint could not be changed without first
 *  re-identifying the car. Untouched, the vehicle fields send nothing and the
 *  label stays as typed; touched, `vehicleSave` requires both again. */
export const vehicleFormFieldsLenient = {
  vehicleBrand: z.string(),
  vehicleSeries: z.string().trim().max(80).optional(),
  vehicleModel: z.string().trim().max(60).optional(),
  vehicleYear: z
    .string()
    .transform((value) => (value === '' ? undefined : Number(value)))
    .pipe(modelYear.optional()),
}

export const VEHICLE_FIELD_NAMES = ['vehicleBrand', 'vehicleSeries', 'vehicleModel', 'vehicleYear'] as const

export interface VehicleFormValues {
  vehicleBrand: string
  vehicleSeries?: string
  vehicleModel?: string
  vehicleYear: string
}

/** What the API takes. The series and the model are `null` rather than
 *  absent when empty: a PATCH is JSON, which drops `undefined`, so an edit
 *  that clears the series — or switches brand, which clears it — has to say
 *  so with `null` or the row keeps the old one under a recomposed label. */
export interface VehiclePayload {
  vehicleBrand: string
  vehicleSeries: string | null
  vehicleModel: string | null
  vehicleYear: number
  vehicleLabel: string
}

/** The parsed values as the API takes them. The brand is stored by name, not
 *  by catalogue id, so the column reads as "Mercedes-Benz" in a report. */
export function vehiclePayload(values: {
  vehicleBrand: string
  vehicleSeries?: string
  vehicleModel?: string
  vehicleYear: number
}): VehiclePayload {
  const brand = vehicleBrandById(values.vehicleBrand)
  const brandName = brand?.name ?? values.vehicleBrand
  const series = values.vehicleSeries?.trim() ?? ''
  const model = values.vehicleModel?.trim() ?? ''
  const parts: VehicleParts = {
    // "Other brand" is the catalogue's catch-all, not a name to print on the board.
    brand: brand?.id === 'other' ? '' : brandName,
    series,
    model,
    year: values.vehicleYear,
  }
  return {
    vehicleBrand: brandName,
    vehicleSeries: series || null,
    vehicleModel: model || null,
    vehicleYear: values.vehicleYear,
    vehicleLabel: composeVehicleLabel(parts) || brandName,
  }
}

/** A record saved before the parts existed: it has a label and no brand. Its
 *  edit form takes `vehicleFormFieldsLenient`. */
export function vehicleIsLegacy(record?: { vehicleBrand?: string | null } | null): boolean {
  return Boolean(record) && !record?.vehicleBrand
}

/** What a save sends about the vehicle.
 *
 *  Under the strict fields this is `vehiclePayload`. Under the lenient ones
 *  (a legacy record), the vehicle keys are left out entirely while none of
 *  the four fields has been changed — the record keeps the label it had —
 *  and once any of them has, the brand and the year are required again, the
 *  message landing on the field exactly as the strict schema's would. */
export function vehicleSave(
  values: { vehicleBrand: string; vehicleSeries?: string; vehicleModel?: string; vehicleYear?: number },
  options: { legacy: boolean; dirtyFields: Record<string, boolean> },
): VehiclePayload | Record<string, never> {
  if (options.legacy && !VEHICLE_FIELD_NAMES.some((name) => options.dirtyFields[name])) return {}
  if (!values.vehicleBrand) throw new ServerValidationError({ vehicleBrand: 'Select the brand.' })
  if (values.vehicleYear === undefined) throw new ServerValidationError({ vehicleYear: 'Select the model year.' })
  return vehiclePayload({ ...values, vehicleYear: values.vehicleYear })
}

/** Initial form values for a record: its recorded parts when it has them, or
 *  a best-effort reading of its one-line label when it was saved before the
 *  parts existed, so the edit form opens filled rather than empty. */
export function vehicleInitialValues(record?: {
  veh?: string
  vehicleBrand?: string | null
  vehicleSeries?: string | null
  vehicleModel?: string | null
  vehicleYear?: number | null
}): VehicleFormValues {
  if (!record) return { vehicleBrand: '', vehicleSeries: '', vehicleModel: '', vehicleYear: '' }
  if (record.vehicleBrand) {
    return {
      vehicleBrand: vehicleBrandByName(record.vehicleBrand)?.id ?? 'other',
      vehicleSeries: record.vehicleSeries ?? '',
      vehicleModel: record.vehicleModel ?? '',
      vehicleYear: record.vehicleYear ? String(record.vehicleYear) : '',
    }
  }
  const parsed = parseVehicleLabel(record.veh)
  return {
    vehicleBrand: vehicleBrandByName(parsed.brand)?.id ?? '',
    vehicleSeries: parsed.series,
    vehicleModel: parsed.model,
    vehicleYear: parsed.year ? String(parsed.year) : '',
  }
}

const BRAND_OPTIONS: readonly FieldOption[] = VEHICLE_BRANDS.map((brand) => ({
  value: brand.id,
  label: brand.name,
  icon: <BrandMark brand={brand} size={18} />,
}))

/** Next year down to the oldest year the contract accepts. */
function yearOptions(): FieldOption[] {
  const out: FieldOption[] = []
  for (let year = vehicleYearMax(); year >= VEHICLE_YEAR_MIN; year--) {
    out.push({ value: String(year), label: String(year) })
  }
  return out
}

export function VehicleFields({ disabled }: { disabled?: boolean }) {
  const form = useFormContext()
  const { t } = usePreferences()
  const brandId = typeof form.values.vehicleBrand === 'string' ? form.values.vehicleBrand : ''
  const brand = vehicleBrandById(brandId)
  const typedSeries = typeof form.values.vehicleSeries === 'string' ? form.values.vehicleSeries : ''

  const years = useMemo(yearOptions, [])
  const fromVin = useVinFilled(form.values)

  // A series belongs to its brand: switching Toyota to Nissan with "Camry"
  // still in the series box would save a car that does not exist. A series
  // set in the same update as the brand (the catalogue picker fills both at
  // once) is the new brand's own, and stays.
  const previousBrand = useRef(brandId)
  const previousSeries = useRef(typedSeries)
  useEffect(() => {
    const seriesSetWithBrand = previousSeries.current !== typedSeries
    previousSeries.current = typedSeries
    if (previousBrand.current === brandId) return
    previousBrand.current = brandId
    if (typedSeries && !seriesSetWithBrand) form.setValue('vehicleSeries', '')
  }, [brandId, typedSeries, form])

  // The series the brand sells, narrowed by what has been typed so far. The
  // field is a combobox, so a series the list lacks is still accepted.
  const seriesOptions = useMemo<FieldOption[]>(() => {
    const list = brand?.series ?? []
    const needle = typedSeries.trim().toLowerCase()
    // The list shows `t(series)`, so the name as displayed matches as well as
    // the catalogue's own: in Arabic the advisor types what they can read.
    const matches = needle
      ? list.filter((series) => [series, t(series)].some((name) => name.toLowerCase().includes(needle)))
      : list
    // An exact match is already chosen; suggesting it again is noise.
    if (matches.length === 1 && matches[0].toLowerCase() === needle) return []
    return matches.map((series) => ({ value: series, label: series }))
  }, [brand, typedSeries, t])

  return (
    <>
      <Field
        name="vehicleBrand"
        label="Brand"
        kind="searchselect"
        options={BRAND_OPTIONS}
        placeholder="Select brand"
        required
        disabled={disabled}
        hint={fromVin.brand ? 'Filled from the VIN' : undefined}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          name="vehicleSeries"
          label="Series"
          kind="combobox"
          options={seriesOptions}
          placeholder={brand?.series[0] ?? 'Camry'}
          disabled={disabled || !brandId}
          hint={brand && brand.series.length > 0 ? 'Pick from the list or type a series it does not carry yet.' : undefined}
        />
        <Field
          name="vehicleModel"
          label="Model"
          placeholder="2.5 GLE"
          hint="The trim or engine code on the boot lid."
          disabled={disabled}
        />
      </div>
      <Field
        name="vehicleYear"
        label="Model Year"
        kind="select"
        options={years}
        placeholder="Select year"
        required
        disabled={disabled}
        autoFilled={fromVin.year}
        hint={fromVin.year ? 'Filled from the VIN' : undefined}
      />
    </>
  )
}
