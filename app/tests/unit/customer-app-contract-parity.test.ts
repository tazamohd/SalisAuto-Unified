/** The import columns and row limit the app shows must be the ones the API
 *  enforces (BLK-013, pack AH1).
 *
 *  The app deliberately does not depend on `@salis/contract`, so
 *  `IMPORT_COLUMNS` and `IMPORT_ROW_LIMIT` are transcribed into
 *  `data/repository.ts`. Tests may import the contract; this one asserts the
 *  two agree, the same guard `page-size-parity.test.ts` puts on `MAX_PAGE_SIZE`.
 *  A drifted copy would hand a customer a template the server refuses. */
import { describe, expect, it } from 'vitest'
import { IMPORT_MAX_ROWS, IMPORT_SPECS } from '../../../packages/contract/src/entities/data-import'
import { IMPORT_COLUMNS, IMPORT_ROW_LIMIT } from '@/data/repository'

describe('import contract parity', () => {
  it('offers exactly the entities and columns the contract accepts', () => {
    /* The Odoo importers (finance F1-08) have their own screen and are not in
     * the generic import/export screen's column table. */
    const generic = Object.entries(IMPORT_SPECS).filter(([entity]) => !entity.startsWith('odoo-'))
    expect(Object.keys(IMPORT_COLUMNS).sort()).toEqual(generic.map(([entity]) => entity).sort())
    for (const [entity, spec] of generic) {
      expect(IMPORT_COLUMNS[entity as keyof typeof IMPORT_COLUMNS], entity).toEqual(spec.columns.map((c) => c.name))
    }
  })

  it('states the same row limit', () => {
    expect(IMPORT_ROW_LIMIT).toBe(IMPORT_MAX_ROWS)
  })
})
