/** The English strings the registration API sends, listed so each one has
 *  Arabic (V5-01).
 *
 *  Two kinds of string reach `t()` from outside this app:
 *
 *  - the **activity catalogue** — `BUSINESS_ACTIVITIES` in
 *    `packages/contract/src/entities/registration.ts`, whose `label` the
 *    registration screens render for every declared activity;
 *  - the **industry forms** — the titles, section headings, field labels,
 *    option labels and help text seeded by `server/drizzle/0114_business_registration.sql`
 *    into `registration_form_definitions`, which the form renderer passes
 *    through `t()` one field at a time.
 *
 *  Both are stored once, in English, so each reader sees them in their own
 *  language — the same arrangement `notification-events.ts` documents for
 *  notification titles. The Arabic for every string here is in
 *  `ar-supplement.ts`, and `tests/unit/registration-vocabulary.test.ts` keeps
 *  this list in step with the contract and the migration, so a new activity or
 *  a new industry form cannot land with an untranslated label.
 *
 *  Nothing reads these arrays at runtime: the screens render what the API
 *  sends. They exist so the translation of a server-supplied string is
 *  vouched for by a test instead of by memory. */

/** `BUSINESS_ACTIVITIES[code].label`, every code. */
export const REGISTRATION_ACTIVITY_LABELS = [
  'General vehicle repair and maintenance',
  'Bodywork and paint',
  'Roadside assistance and towing',
  'Spare parts retail',
  'Periodic technical inspection',
  'Insurance claims handling',
  'Spare parts import and distribution',
] as const

/** Every `title` of a seeded industry form. */
export const REGISTRATION_FORM_TITLES = [
  'Workshop registration',
  'Parts business registration',
  'Insurance company registration',
  'Fleet operator registration',
] as const

/** Every section heading inside those forms. */
export const REGISTRATION_FORM_SECTIONS = [
  'Workshop operations',
  'Parts trade',
  'Supervision',
  'Fleet',
] as const

/** Every field label, option label and piece of help text inside them. */
export const REGISTRATION_FORM_FIELD_STRINGS = [
  /* garage */
  'Number of service bays',
  'Number of technicians',
  'Municipality licence number',
  'Civil defence certificate held',
  'Environmental permit number (paint and bodywork)',
  'Required before bodywork and paint can be reviewed.',
  /* parts_store */
  'Number of warehouses',
  'Sells genuine manufacturer parts',
  'Import licence number',
  'Required before parts import and distribution can be reviewed.',
  'SASO conformity certificate reference',
  /* insurer */
  'Insurance supervisory licence number',
  'Licence expiry date',
  'Motor lines written',
  'Comprehensive',
  'Third party liability',
  'Both',
  'Claims department email',
  /* fleet */
  'Number of vehicles operated',
  'Operates heavy vehicles',
  'Transport authority permit number',
  'Required before vehicle leasing can be reviewed.',
  'Cities operated in',
] as const

/** Everything above, for the test that asserts each has Arabic. */
export const REGISTRATION_SERVER_STRINGS = [
  ...REGISTRATION_ACTIVITY_LABELS,
  ...REGISTRATION_FORM_TITLES,
  ...REGISTRATION_FORM_SECTIONS,
  ...REGISTRATION_FORM_FIELD_STRINGS,
] as const
