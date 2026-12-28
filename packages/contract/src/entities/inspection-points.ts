/** The multi-point inspection checklist: six vehicle systems and the points
 *  asked under each, with both languages.
 *
 *  One list for the screen that asks the points and for the server that counts
 *  them before a card leaves inspection (`checkStageGates`), so the two cannot
 *  disagree about what a complete inspection is. A finding is a point's result
 *  when its category and item are these exact English names.
 *
 *  Plain data with no imports, so a public page or an end-to-end spec can read
 *  it without loading the rest of the contract. */
export interface InspectionPoint {
  en: string
  ar: string
}

export const INSPECTION_CHECKLIST = [
  {
    label: 'Engine & Transmission',
    items: ['Oil Level', 'Coolant', 'Transmission Fluid', 'Engine Noise'],
  },
  {
    label: 'Brakes & Suspension',
    items: ['Brake Pads', 'Brake Discs', 'Brake Fluid', 'Shock Absorbers'],
  },
  { label: 'Tires & Wheels', items: ['Tire Tread', 'Tire Pressure', 'Wheel Alignment'] },
  { label: 'Electrical & Lighting', items: ['Battery', 'Headlights', 'Tail Lights', 'Indicators'] },
  /* «Coolant» was on the checklist twice, here and under Engine &
   * Transmission. It is checked once, under the system it belongs to. */
  { label: 'Fluids & Filters', items: ['Power Steering', 'Air Filter'] },
  { label: 'Body & Interior', items: ['Windshield', 'Paint Condition', 'Interior Trim', 'Seats'] },
] as const

type InspectionPointName = (typeof INSPECTION_CHECKLIST)[number]['items'][number]

/** Each point's Arabic name, for a refusal that must name it in both languages. */
export const INSPECTION_POINT_AR: Readonly<Record<InspectionPointName, string>> = {
  'Oil Level': 'مستوى الزيت',
  Coolant: 'سائل التبريد',
  'Transmission Fluid': 'سائل ناقل الحركة',
  'Engine Noise': 'ضوضاء المحرك',
  'Brake Pads': 'تيل المكابح',
  'Brake Discs': 'أقراص الفرامل',
  'Brake Fluid': 'سائل الفرامل',
  'Shock Absorbers': 'ممتصات الصدمات',
  'Tire Tread': 'عمق الإطار',
  'Tire Pressure': 'ضغط الإطار',
  'Wheel Alignment': 'ترصيص العجلات',
  Battery: 'البطارية',
  Headlights: 'المصابيح الأمامية',
  'Tail Lights': 'المصابيح الخلفية',
  Indicators: 'الإشارات',
  'Power Steering': 'التوجيه المعزز',
  'Air Filter': 'فلتر الهواء',
  Windshield: 'الزجاج الأمامي',
  'Paint Condition': 'حالة الطلاء',
  'Interior Trim': 'التجهيزات الداخلية',
  Seats: 'المقاعد',
}

/** How many points the checklist asks. */
export const INSPECTION_POINT_COUNT: number = INSPECTION_CHECKLIST.reduce(
  (sum, category) => sum + category.items.length,
  0,
)

/** The checklist points with no recorded result among `findings`. Any verdict
 *  is a result, "not applicable" included. A point recorded twice counts once,
 *  and a finding that is not on the checklist counts for nothing. */
export function missingInspectionPoints(
  findings: readonly { category: unknown; item: unknown }[],
): InspectionPoint[] {
  const missing: InspectionPoint[] = []
  for (const category of INSPECTION_CHECKLIST) {
    for (const item of category.items) {
      const recorded = findings.some((finding) => finding.category === category.label && finding.item === item)
      if (!recorded) missing.push({ en: item, ar: INSPECTION_POINT_AR[item] })
    }
  }
  return missing
}
