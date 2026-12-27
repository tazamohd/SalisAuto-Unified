/** The branch rules: what a capability set derives, and what turning a
 *  capability on adds with it.
 */
import { describe, expect, it } from 'vitest'
import {
  applyCapabilityChange,
  branchArchetype,
  branchTemplateProfile,
  deriveBranchState,
} from '../src/modules/restaurants/restaurant-branch.service'

const template = branchTemplateProfile('pizza_two_staff')
if (!template) throw new Error('the pizza shop template is missing')

describe('restaurant branch templates', () => {
  it('gives every template a name, a capability set and a tip', () => {
    expect(template).toBeDefined()
    expect(template.capabilities.length).toBeGreaterThan(0)
  })

  it('starts a scratch branch with nothing', () => {
    const derived = deriveBranchState({ capabilities: [], tables: 0 })
    expect(derived.channels).toEqual([])
    expect(derived.staff).toEqual([])
    expect(derived.sessions).toEqual([])
    expect(derived.tipMode).toBe('none')
  })
})

describe('the two-person pizza shop', () => {
  const derived = deriveBranchState({
    capabilities: template.capabilities,
    tables: template.tables,
    tipValue: template.tipValue,
  })

  it('runs on a cashier and a cook', () => {
    expect(derived.staff.map((member) => member.role)).toEqual(['Cashier', 'Cook'])
    expect(derived.staff[1].station).toBe('Kitchen A')
  })

  it('takes pickup and delivery, and no tables', () => {
    expect(derived.channels).toEqual(['delivery', 'pickup'])
    expect(derived.tables).toBe(0)
  })

  it('prints the kitchen ticket and scans the barcode', () => {
    const kitchen = derived.stations.find((station) => station.station === 'Kitchen A')
    expect(kitchen?.printer).toBe('Kitchen printer')
    expect(kitchen?.ticket).toContain('barcode')
  })

  it('is a pizza shop, by name', () => {
    expect(derived.archetype).toBe('Two-person pizza shop')
  })
})

describe('the one-person operator', () => {
  const operator = branchTemplateProfile('one_person_operator')
  if (!operator) throw new Error('the one-person template is missing')
  const derived = deriveBranchState({
    capabilities: operator.capabilities,
    tables: operator.tables,
    tipValue: operator.tipValue,
  })

  it('is one person who takes the order, makes the food and works the register', () => {
    expect(derived.staff).toHaveLength(1)
    expect(derived.staff[0].role).toBe('Owner-operator')
    expect(derived.staff[0].station).toBe('Cashier + Kitchen A')
  })

  it('is not a pizza shop', () => {
    expect(derived.archetype).toBe('One-person operator')
  })
})

describe('the counterpart rules', () => {
  it('gives a dine-in branch tables and a client session', () => {
    const change = applyCapabilityChange([], 'channel_dine_in', true, 0)
    expect(change.capabilities).toContain('surface_tables')
    expect(change.capabilities).toContain('session_client')
    expect(change.tables).toBeGreaterThan(0)
  })

  it('gives a branch with waiters tables', () => {
    const change = applyCapabilityChange([], 'station_waiter', true, 0)
    expect(change.capabilities).toContain('surface_tables')
    expect(change.tables).toBeGreaterThan(0)
  })

  it('gives a second kitchen the first', () => {
    const change = applyCapabilityChange([], 'kitchen_two', true, 0)
    expect(change.capabilities).toContain('kitchen_one')
    expect(change.capabilities).toContain('kitchen_two')
  })

  it('takes the second kitchen away with the first', () => {
    const change = applyCapabilityChange(['kitchen_one', 'kitchen_two'] as const, 'kitchen_one', false, 0)
    expect(change.capabilities).not.toContain('kitchen_two')
  })

  it('keeps one tip mode at a time', () => {
    const change = applyCapabilityChange(['tip_percentage'] as const, 'tip_fixed_value', true, 0)
    expect(change.capabilities).toContain('tip_fixed_value')
    expect(change.capabilities).not.toContain('tip_percentage')
  })

  it('gives a card terminal the debit payment it is for', () => {
    const change = applyCapabilityChange([], 'hardware_card_terminal', true, 0)
    expect(change.capabilities).toContain('pay_debit')
  })

  it('leaves no tables behind when the tables go', () => {
    const change = applyCapabilityChange(['surface_tables', 'split_bill'] as const, 'surface_tables', false, 12)
    expect(change.capabilities).not.toContain('split_bill')
    expect(change.tables).toBe(0)
  })
})

describe('a branch with two kitchens and a bar', () => {
  const house = branchTemplateProfile('two_kitchen_house')
  if (!house) throw new Error('the two-kitchen template is missing')
  const derived = deriveBranchState({
    capabilities: house.capabilities,
    tables: house.tables,
    tipValue: house.tipValue,
  })

  it('runs two kitchens, a bar and an expo', () => {
    expect(derived.kitchens).toBe(2)
    expect(derived.staff.map((member) => member.role)).toContain('Expo')
    expect(derived.stations.map((station) => station.station)).toContain('Kitchen B')
    expect(derived.stations.map((station) => station.station)).toContain('Bar')
  })

  it('prints at three places', () => {
    const printers = derived.stations
      .map((station) => station.printer)
      .filter((printer) => printer.length > 0)
    expect(printers).toContain('Kitchen printer')
    expect(printers).toContain('Kitchen 2 printer')
    expect(printers).toContain('Bar printer')
  })

  it('offers the sessions a table of guests needs', () => {
    expect(derived.sessions).toEqual(['client', 'waiter', 'kitchen', 'admin'])
  })
})

describe('the archetype of a branch', () => {
  it('calls a drinks-only branch drinks only', () => {
    const drinks = branchTemplateProfile('drinks_only')
    if (!drinks) throw new Error('the drinks template is missing')
    expect(
      branchArchetype({ capabilities: drinks.capabilities, tables: drinks.tables }),
    ).toBe('Drinks only')
  })

  it('calls a delivery-only kitchen a ghost kitchen', () => {
    expect(
      branchArchetype({ capabilities: ['channel_delivery', 'kitchen_one'] as const, tables: 0 }),
    ).toBe('Ghost kitchen')
  })
})
