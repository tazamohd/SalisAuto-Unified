/** The drill-scale generator's safety rails (RC3, Batch 12 S14-T4).
 *
 *  It bypasses triggers, so the refusals are the part worth pinning: it must
 *  never run against anything but a dedicated `*_drill_scale` database, and
 *  never in production. The copy expressions are pinned too, because a wrong
 *  one either collides on a unique index (the run aborts, harmless) or leaves
 *  a dangling foreign key that only the restore discovers (the drill then
 *  fails for a reason that is not the backup's). */
import { describe, expect, it } from 'vitest'
import { assertScaleTarget, copyExpression } from '../scripts/scale-drill-dataset'

describe('assertScaleTarget', () => {
  it('accepts only a *_drill_scale database outside production', () => {
    expect(assertScaleTarget('postgresql://u:p@h:5432/salis_drill_scale', 'test')).toBe('salis_drill_scale')
    expect(() => assertScaleTarget('postgresql://u:p@h:5432/salis_auto', 'test')).toThrow(/_drill_scale/)
    expect(() => assertScaleTarget('postgresql://u:p@h:5432/salis_drill_scale_x', undefined)).toThrow(/_drill_scale/)
    expect(() => assertScaleTarget('postgresql://u:p@h:5432/salis_drill_scale', 'production')).toThrow(/production/)
  })
})

describe('copyExpression', () => {
  const column = (name: string, dataType: string, maxLength: number | null = null, nullable = true) => ({
    name,
    dataType,
    maxLength,
    nullable,
  })
  const pk = new Set(['id'])
  const unique = new Set(['code', 'estimate_id', 'zatca_uuid', 'icv', 'token'])
  const fks = new Set(['estimate_id', 'customer_id'])

  it('gives every copy a fresh primary key of the column length', () => {
    expect(copyExpression(column('id', 'character varying', 26, false), pk, unique)).toMatch(/substr\(md5\(.*1, 26\)\)/)
  })

  it('suffixes unique text within its length and keeps NULL as NULL', () => {
    const expression = copyExpression(column('code', 'character varying', 32), pk, unique, 'invoices', fks)
    expect(expression).toContain('left("code", 24)')
    expect(expression).toMatch(/^case when "code" is null then null/)
    expect(expression).toContain("lpad(n::text, 7, '0')")
  })

  it('drops a unique foreign key rather than inventing a parent', () => {
    expect(copyExpression(column('estimate_id', 'character varying', 26), pk, unique, 'invoices', fks)).toBe('NULL')
    expect(() =>
      copyExpression(column('estimate_id', 'character varying', 26, false), pk, unique, 'invoices', fks),
    ).toThrow(/foreign key/)
  })

  it('keeps an ordinary foreign key pointing at the original parent', () => {
    expect(copyExpression(column('customer_id', 'character varying', 26), pk, unique, 'invoices', fks)).toBe('"customer_id"')
  })

  it('mints a new UUID and the next free integer for unique non-text columns', () => {
    expect(copyExpression(column('token', 'uuid'), pk, unique, 'links', fks)).toContain('gen_random_uuid()')
    expect(copyExpression(column('icv', 'bigint'), pk, unique, 'invoices', fks)).toContain('max("icv")')
  })
})
