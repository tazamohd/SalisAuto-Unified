/** The named zones and kinds a damage mark may carry (`damageMark` in the
 *  contract) and what the screens call them. Shared by the walkaround register
 *  and the check-in, which record the same marks. */
export const ZONES = ['front', 'rear', 'left', 'right', 'roof', 'bonnet', 'boot', 'windscreen', 'wheels', 'interior'] as const
export const ZONE_LABEL: Record<string, string> = {
  front: 'Front',
  rear: 'Rear',
  left: 'Left side',
  right: 'Right side',
  roof: 'Roof',
  bonnet: 'Bonnet',
  boot: 'Boot',
  windscreen: 'Windscreen',
  wheels: 'Wheels',
  interior: 'Interior',
}
export const DAMAGE = ['scratch', 'dent', 'crack', 'chip', 'scuff', 'missing', 'other'] as const
export const DAMAGE_LABEL: Record<string, string> = {
  scratch: 'Scratch',
  dent: 'Dent',
  crack: 'Crack',
  chip: 'Chip',
  scuff: 'Scuff',
  missing: 'Missing part',
  other: 'Other',
}
