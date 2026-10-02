import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { ServerValidationError } from '@/components/ui/Form'
import {
  vehicleFormFields,
  vehicleFormFieldsLenient,
  vehicleInitialValues,
  vehicleIsLegacy,
  vehiclePayload,
  vehicleSave,
} from '@/screens/workshop/VehicleFields'

/** What a save sends about the vehicle, and what it withholds.
 *
 *  Two things a PATCH cannot say by leaving a key out: that the series was
 *  cleared (JSON drops `undefined`, the row keeps "Camry" under a Nissan), and
 *  that a record from before the parts existed should keep the label it has.
 *  The first is `null`; the second is the lenient fragment and `vehicleSave`
 *  sending nothing until a vehicle field is touched. */
describe('vehiclePayload', () => {
  it('sends a cleared series and model as null, never leaves them out', () => {
    const payload = vehiclePayload({ vehicleBrand: 'nissan', vehicleSeries: '', vehicleModel: '  ', vehicleYear: 2021 })
    expect(payload).toEqual({
      vehicleBrand: 'Nissan',
      vehicleSeries: null,
      vehicleModel: null,
      vehicleYear: 2021,
      vehicleLabel: 'Nissan 2021',
    })
    expect(JSON.parse(JSON.stringify(payload))).toHaveProperty('vehicleSeries', null)
  })

  it('composes the label from the parts it has', () => {
    expect(vehiclePayload({ vehicleBrand: 'toyota', vehicleSeries: 'Camry', vehicleModel: '2.5 GLE', vehicleYear: 2022 })).toMatchObject({
      vehicleLabel: 'Toyota Camry 2.5 GLE 2022',
      vehicleSeries: 'Camry',
    })
  })
})

describe('a record from before the parts existed', () => {
  const noDirty = {}

  it('is the one with a label and no brand', () => {
    expect(vehicleIsLegacy({ vehicleBrand: null })).toBe(true)
    expect(vehicleIsLegacy({ vehicleBrand: 'Toyota' })).toBe(false)
    expect(vehicleIsLegacy(undefined)).toBe(false)
  })

  it('opens with its label read as far as it goes, and the lenient fields accept the gaps', () => {
    const values = vehicleInitialValues({ veh: 'Something Old', vehicleBrand: null })
    expect(values).toEqual({ vehicleBrand: '', vehicleSeries: '', vehicleModel: 'Something Old', vehicleYear: '' })
    expect(z.object(vehicleFormFieldsLenient).safeParse(values).success).toBe(true)
    /* The strict fields would refuse exactly this, which is why the edit of a
     * time or a bay on such a record used to be impossible. */
    expect(z.object(vehicleFormFields).safeParse(values).success).toBe(false)
  })

  it('sends nothing about the vehicle while its fields are untouched', () => {
    expect(vehicleSave({ vehicleBrand: '', vehicleSeries: '', vehicleModel: 'Something Old' }, { legacy: true, dirtyFields: noDirty })).toEqual({})
    expect(
      vehicleSave({ vehicleBrand: 'toyota', vehicleSeries: 'Camry', vehicleYear: undefined }, { legacy: true, dirtyFields: { bay: true } }),
    ).toEqual({})
  })

  it('requires the brand and the year again once a vehicle field is touched', () => {
    const touched = { vehicleModel: true }
    expect(() => vehicleSave({ vehicleBrand: '', vehicleModel: 'New' }, { legacy: true, dirtyFields: touched })).toThrow(ServerValidationError)
    expect(() => vehicleSave({ vehicleBrand: 'toyota', vehicleModel: 'New' }, { legacy: true, dirtyFields: touched })).toThrow(
      ServerValidationError,
    )
    expect(vehicleSave({ vehicleBrand: 'toyota', vehicleModel: 'New', vehicleYear: 2020 }, { legacy: true, dirtyFields: touched })).toMatchObject(
      { vehicleBrand: 'Toyota', vehicleLabel: 'Toyota New 2020' },
    )
  })

  it('under the strict fields always sends the vehicle', () => {
    expect(vehicleSave({ vehicleBrand: 'kia', vehicleYear: 2023 }, { legacy: false, dirtyFields: noDirty })).toMatchObject({
      vehicleBrand: 'Kia',
      vehicleYear: 2023,
    })
  })
})
