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
