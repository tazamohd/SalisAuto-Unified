import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  REGISTRATION_ACTIVITY_LABELS,
  REGISTRATION_FORM_FIELD_STRINGS,
  REGISTRATION_FORM_SECTIONS,
  REGISTRATION_FORM_TITLES,
  REGISTRATION_SERVER_STRINGS,
} from '@/data/registration-vocabulary'
import { loadArOverrides } from '@/data/ar-overrides'
import { AR_SUPPLEMENT } from '@/data/ar-supplement'

const AR_OVERRIDES = await loadArOverrides()

/** V5-01: the registration strings the server supplies.
 *
 *  An activity label and an industry form's questions are stored once in
 *  English — in the contract's catalogue and in the `registration_form_definitions`
 *  rows seeded by migration 0103 — and translated at render. This keeps the
 *  app's list in step with both, so a new activity or a new industry form
 *  cannot land with a label an Arabic reader sees in English. Same arrangement
 *  as `notification-events.test.ts`, and the same reason.
 *
 *  Both sources are read from disk rather than imported: the app does not
 *  build against the server, and a migration is not importable at all. */
function contractActivityLabels(): string[] {
  const source = readFileSync(
    resolve(__dirname, '../../../packages/contract/src/entities/registration.ts'),
    'utf8',
  )
  const block = source.slice(
    source.indexOf('export const BUSINESS_ACTIVITIES'),
    source.indexOf('export const BUSINESS_ACTIVITY_CODES'),
  )
  return [...block.matchAll(/label:\s*'([^']+)'/g)].map((match) => match[1]!)
}

/** The seeded form definitions, read out of the migration's JSON literals. */
function migrationForms(): { titles: string[]; sections: string[]; fields: string[] } {
  const source = readFileSync(
    resolve(__dirname, '../../../server/drizzle/0114_business_registration.sql'),
    'utf8',
  )
  const block = source.slice(source.indexOf('INSERT INTO "registration_form_definitions"'))
  /* The row's own title is the fourth quoted value of each VALUES tuple; the
   * JSON that follows carries `"title"` for a section and `"label"` for a
   * field or an option. Read as text, because the migration's JSON is split
   * across lines for readability. */
  return {
    titles: [...block.matchAll(/,\s*\d+,\s*'([^']+)',\s*$/gm)].map((match) => match[1]!),
    sections: [...block.matchAll(/"title"\s*:\s*"([^"]+)"/g)].map((match) => match[1]!),
    fields: [
      ...[...block.matchAll(/"label"\s*:\s*"([^"]+)"/g)].map((match) => match[1]!),
      ...[...block.matchAll(/"help"\s*:\s*"([^"]+)"/g)].map((match) => match[1]!),
    ],
  }
}

describe('the registration strings the server supplies', () => {
  it('lists every activity label the contract catalogues', () => {
    expect([...REGISTRATION_ACTIVITY_LABELS].sort()).toEqual(contractActivityLabels().sort())
  })

  it('lists every title, section and field string the seeded forms carry', () => {
    const forms = migrationForms()
    expect([...REGISTRATION_FORM_TITLES].sort()).toEqual([...new Set(forms.titles)].sort())
    expect([...REGISTRATION_FORM_SECTIONS].sort()).toEqual([...new Set(forms.sections)].sort())
    expect([...REGISTRATION_FORM_FIELD_STRINGS].sort()).toEqual([...new Set(forms.fields)].sort())
  })

  it('has Arabic for each one, so an Arabic reader never sees an English label', () => {
    for (const text of REGISTRATION_SERVER_STRINGS) {
      expect(AR_SUPPLEMENT[text] ?? AR_OVERRIDES[text], text).toMatch(/[؀-ۿ]/)
    }
  })
})
