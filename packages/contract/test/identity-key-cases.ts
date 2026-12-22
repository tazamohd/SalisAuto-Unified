/** One table of cases for the identity keys (`drizzle/0184`), read by both
 *  implementations: the contract's TypeScript (`identity-keys.test.ts` here)
 *  and the database's SQL functions (`server/tests/identity-keys.test.ts`).
 *  A case added here is a case both have to agree on. */
export const PHONE_CASES: readonly (readonly [input: string, e164: string | null, key: string | null])[] = [
  ['055 123 4567', '+966551234567', '+966551234567'],
  ['0551234567', '+966551234567', '+966551234567'],
  ['(05) 5123-4567', '+966551234567', '+966551234567'],
  ['551234567', '+966551234567', '+966551234567'],
  ['+966 55 123 4567', '+966551234567', '+966551234567'],
  ['00966551234567', '+966551234567', '+966551234567'],
  ['+966 055 123 4567', '+966551234567', '+966551234567'],
  ['٠٥٥١٢٣٤٥٦٧', '+966551234567', '+966551234567'],
  ['۰۵۵۱۲۳۴۵۶۷', '+966551234567', '+966551234567'],
  ['+1 202 555 0100', '+12025550100', '+12025550100'],
  ['0110000000', null, '0110000000'],
  ['anon:01JABCDEF', null, 'anon:01jabcdef'],
  ['   ', null, null],
]

export const PLATE_CASES: readonly (readonly [input: string, key: string | null])[] = [
  ['RUH 4821', 'RUH4821'],
  ['ruh4821', 'RUH4821'],
  ['ruh-4821', 'RUH4821'],
  [' Ruh · 4821 ', 'RUH4821'],
  ['JED_9012', 'JED9012'],
  ['أ ب ح ١٢٣٤', 'أبح1234'],
  ['  ', null],
]

export const SKU_CASES: readonly (readonly [input: string, key: string | null])[] = [
  ['abc-100', 'ABC-100'],
  ['ABC-100', 'ABC-100'],
  [' abc 100 ', 'ABC100'],
  ['flt.٢٠', 'FLT.20'],
  ['', null],
]
