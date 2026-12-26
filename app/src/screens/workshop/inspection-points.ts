/** The inspection checklist: six vehicle systems and the points asked under each.
 *
 *  Plain data with no imports, so the end-to-end specs can count the points
 *  without loading the screen and everything it depends on. */
export const INSPECTION_CATEGORIES = [
  {
    icon: 'Cog',
    label: 'Engine & Transmission',
    items: ['Oil Level', 'Coolant', 'Transmission Fluid', 'Engine Noise'],
  },
  {
    icon: 'Disc',
    label: 'Brakes & Suspension',
    items: ['Brake Pads', 'Brake Discs', 'Brake Fluid', 'Shock Absorbers'],
  },
  { icon: 'CircleDot', label: 'Tires & Wheels', items: ['Tire Tread', 'Tire Pressure', 'Wheel Alignment'] },
  {
    icon: 'Zap',
    label: 'Electrical & Lighting',
    items: ['Battery', 'Headlights', 'Tail Lights', 'Indicators'],
  },
  /* «Coolant» was on the checklist twice — item 2 under Engine & Transmission
   *  and again here as item 16 — so the same point was asked and answered
   *  twice and the board counted it twice. It is checked once, under the
   *  system it belongs to. */
  { icon: 'Droplets', label: 'Fluids & Filters', items: ['Power Steering', 'Air Filter'] },
  {
    icon: 'Car',
    label: 'Body & Interior',
    items: ['Windshield', 'Paint Condition', 'Interior Trim', 'Seats'],
  },
] as const

/** How many points the checklist asks.
 *
 *  The count belongs to the checklist, not to the page it is drawn on, so it
 *  is exported rather than written down in a test. The end-to-end specs use
 *  it to know how many verdicts to record; a literal twenty-two in the spec
 *  was stale the moment «Coolant» was de-duplicated, and counting the
 *  radiogroups off the page instead is circular — on the live lane the cards
 *  arrive after the job card does, so the count is zero when the assertion
 *  runs. */
export const INSPECTION_POINT_COUNT = INSPECTION_CATEGORIES.reduce((sum, category) => sum + category.items.length, 0)

/** FIX-008 · the readings each point takes, and what they are measured in.
 *
 *  Mirrors `INSPECTION_MEASUREMENTS` in
 *  `packages/contract/src/entities/inspection.ts`, which the server enforces:
 *  the key fixes the unit, values are integer hundredths of it, and
 *  `maxHundredths` is the bound past which the server refuses a typo. Only the
 *  points the inspection board draws a figure for take one; every other point
 *  is a verdict alone. */
export const INSPECTION_READINGS = {
  pad_thickness: { label: 'Pad thickness', unit: 'mm', maxHundredths: 2_000 },
  tread_depth: { label: 'Tread depth', unit: 'mm', maxHundredths: 2_000 },
  battery_voltage: { label: 'Battery voltage', unit: 'V', maxHundredths: 2_000 },
  battery_charge: { label: 'State of charge', unit: '%', maxHundredths: 10_000 },
} as const

export type InspectionReadingKey = keyof typeof INSPECTION_READINGS

/** Which point takes which readings, by the checklist item's name. */
export const READINGS_FOR_ITEM: Readonly<Record<string, readonly InspectionReadingKey[]>> = {
  'Brake Pads': ['pad_thickness'],
  'Tire Tread': ['tread_depth'],
  Battery: ['battery_voltage', 'battery_charge'],
}

/** The review states in which the customer can see a finding, and so its
 *  readings are fixed with its severity (the server answers a PATCH with 409).
 *  Mirrors `CUSTOMER_VISIBLE_REVIEW_STATUSES` in the contract. */
export const RELEASED_REVIEW_STATUSES: ReadonlySet<string> = new Set([
  'advisor_released',
  'customer_approved',
  'customer_declined',
])
