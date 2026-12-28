import {
  INSPECTION_CHECKLIST,
  INSPECTION_POINT_COUNT,
} from '../../../../packages/contract/src/entities/inspection-points'

/** The inspection checklist: six vehicle systems and the points asked under each.
 *
 *  The points are the contract's own list, which the server counts before a
 *  card leaves inspection; this adds the icon each system is drawn with. The
 *  one import is a module of plain data, so the end-to-end specs and the
 *  public estimate can still read this without the rest of the contract. */
const CATEGORY_ICON: Readonly<Record<(typeof INSPECTION_CHECKLIST)[number]['label'], string>> = {
  'Engine & Transmission': 'Cog',
  'Brakes & Suspension': 'Disc',
  'Tires & Wheels': 'CircleDot',
  'Electrical & Lighting': 'Zap',
  'Fluids & Filters': 'Droplets',
  'Body & Interior': 'Car',
}

export const INSPECTION_CATEGORIES = INSPECTION_CHECKLIST.map((category) => ({
  icon: CATEGORY_ICON[category.label],
  ...category,
}))

/** How many points the checklist asks. The end-to-end specs use it to know how
 *  many verdicts to record, rather than counting them off the page. */
export { INSPECTION_POINT_COUNT }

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
