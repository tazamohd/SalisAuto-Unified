import { describe, expect, it } from 'vitest'
import {
  VEHICLE_BRANDS,
  composeVehicleLabel,
  parseVehicleLabel,
  vehicleBrandById,
  vehicleBrandByName,
} from '@/data/vehicle-catalog'
import { AR_SUPPLEMENT } from '@/data/ar-supplement'

/** The built-in brand catalogue the job card and the booking pick from. */
describe('the vehicle catalogue', () => {
  it('has unique ids and names, and every real brand lists at least one series', () => {
    const ids = VEHICLE_BRANDS.map((brand) => brand.id)
    const names = VEHICLE_BRANDS.map((brand) => brand.name.toLowerCase())
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(names).size).toBe(names.length)
    for (const brand of VEHICLE_BRANDS) {
      if (brand.id === 'other') continue
      expect(brand.series.length, brand.name).toBeGreaterThan(0)
      expect(new Set(brand.series).size, `${brand.name} repeats a series`).toBe(brand.series.length)
      expect(brand.monogram.length, brand.name).toBeGreaterThan(0)
      expect(brand.monogram.length, brand.name).toBeLessThanOrEqual(3)
    }
  })

  it('carries the brands a Saudi workshop meets most, with a mark or a lettermark each', () => {
    for (const name of ['Toyota', 'Hyundai', 'Nissan', 'Kia', 'Ford', 'Chevrolet', 'GMC', 'Lexus', 'Mercedes-Benz', 'Changan', 'Geely', 'MG']) {
      const brand = vehicleBrandByName(name)
      expect(brand, name).toBeDefined()
    }
    // simple-icons carries Toyota's mark; it declines Lexus and GMC, which fall
    // back to the monogram rather than a hand-drawn approximation.
    expect(vehicleBrandByName('Toyota')?.icon).toBeDefined()
    expect(vehicleBrandByName('Lexus')?.icon).toBeUndefined()
    expect(vehicleBrandByName('GMC')?.icon).toBeUndefined()
  })

  it('finds a brand by id or by name, case-insensitively', () => {
    expect(vehicleBrandById('mercedes-benz')?.name).toBe('Mercedes-Benz')
    expect(vehicleBrandByName('mercedes-benz')?.id).toBe('mercedes-benz')
    expect(vehicleBrandByName('TOYOTA')?.id).toBe('toyota')
    expect(vehicleBrandByName('')).toBeUndefined()
    expect(vehicleBrandByName(null)).toBeUndefined()
  })

  it('has an Arabic spelling for every brand name, so the picker reads in Arabic', () => {
    for (const brand of VEHICLE_BRANDS) {
      expect(AR_SUPPLEMENT[brand.name], brand.name).toBeDefined()
    }
  })
})

describe('the one-line label and its parts', () => {
  it('composes the label the board shows', () => {
    expect(composeVehicleLabel({ brand: 'Toyota', series: 'Camry', model: '2.5 GLE', year: 2022 })).toBe(
      'Toyota Camry 2.5 GLE 2022'
    )
    expect(composeVehicleLabel({ brand: '', series: 'Custom', model: '', year: null })).toBe('Custom')
  })

  it('reads an old label back into parts when the brand is in the catalogue', () => {
    expect(parseVehicleLabel('Toyota Camry 2022')).toEqual({ brand: 'Toyota', series: 'Camry', model: '', year: 2022 })
    expect(parseVehicleLabel('Land Rover Range Rover Sport 2019')).toEqual({
      brand: 'Land Rover',
      series: 'Range Rover Sport',
      model: '',
      year: 2019,
    })
    expect(parseVehicleLabel('Nissan Patrol Platinum 2021')).toEqual({
      brand: 'Nissan',
      series: 'Patrol',
      model: 'Platinum',
      year: 2021,
    })
  })

  it('keeps everything it does not recognise, so nothing the advisor wrote is lost', () => {
    expect(parseVehicleLabel('Something Old 1999')).toEqual({ brand: '', series: '', model: 'Something Old', year: 1999 })
    expect(parseVehicleLabel('Peugeot 2008')).toEqual({ brand: 'Peugeot', series: '2008', model: '', year: null })
    expect(parseVehicleLabel('Peugeot 2008 2021')).toEqual({ brand: 'Peugeot', series: '2008', model: '', year: 2021 })
    expect(parseVehicleLabel('')).toEqual({ brand: '', series: '', model: '', year: null })
    expect(parseVehicleLabel('Toyota')).toEqual({ brand: 'Toyota', series: '', model: '', year: null })
  })
})
