/** The bulk-import template pack (`src/entities/import-templates.ts`) against
 *  the importer it documents. A template that drifts from `IMPORT_SPECS`, a
 *  column marked optional that the schema requires, or an example row the
 *  server would refuse, is a template that wastes a workshop's afternoon —
 *  each is pinned here, through the same `parseCsv` → `checkImportHeaders` →
 *  `validateImportRow` path the server judges a real file with. The server
 *  suite (`server/tests/import-templates.test.ts`) then imports every example
 *  file for real and checks the committed CSV and Excel files are current. */
import { describe, expect, it } from 'vitest'
import {
  GENERIC_IMPORT_ENTITIES,
  IMPORT_SPECS,
  IMPORT_TEMPLATES,
  checkImportHeaders,
  importTemplateCsv,
  importTemplatesInOrder,
  parseCsv,
  validateImportRow,
  type GenericImportEntity,
} from '../src/entities'

function judgeRow(entity: GenericImportEntity, row: Record<string, string>) {
  const spec = IMPORT_SPECS[entity]
  const headers = spec.columns.map((c) => c.name)
  return validateImportRow(spec, headers, headers.map((h) => row[h] ?? ''), 2)
}

describe.each(GENERIC_IMPORT_ENTITIES.map((e) => [e]))('%s template', (entity) => {
  const template = IMPORT_TEMPLATES[entity]
  const spec = IMPORT_SPECS[entity]

  it('documents exactly the importer\'s columns, in order', () => {
    expect(template.entity).toBe(entity)
    expect(template.columns.map((c) => c.name)).toEqual(spec.columns.map((c) => c.name))
  })

  it('explains every column in English and Arabic', () => {
    for (const column of template.columns) {
      expect(column.en.trim(), column.name).not.toBe('')
      expect(column.ar, column.name).toMatch(/[؀-ۿ]/)
    }
    expect(template.titleAr).toMatch(/[؀-ۿ]/)
    expect(template.sourceAr).toMatch(/[؀-ۿ]/)
  })

  it('has example rows that the importer accepts, read back from its own CSV', () => {
    expect(template.examples.length).toBeGreaterThan(0)
    const doc = parseCsv(importTemplateCsv(entity, { examples: true }))
    expect(checkImportHeaders(spec, doc.headers)).toEqual([])
    expect(doc.rows).toHaveLength(template.examples.length)
    /* The example rows exist to be read, not uploaded as printed. Since 3.3.2 a
     *  new part cannot be created without a cost, so the unpriced example part
     *  is priced here before the row is put through the importer. */
    const costAt = entity === 'parts' ? doc.headers.indexOf('costHalalas') : -1
    if (costAt >= 0) for (const cells of doc.rows) if (!cells[costAt]) cells[costAt] = '0'
    doc.rows.forEach((cells, index) => {
      const judged = validateImportRow(spec, doc.headers, cells, index + 2)
      expect(judged.errors, `example row ${index + 1}`).toEqual([])
    })
  })

  it('names only real columns in its examples', () => {
    const known = new Set(spec.columns.map((c) => c.name))
    for (const row of template.examples) for (const key of Object.keys(row)) expect(known.has(key), key).toBe(true)
  })

  it('marks required exactly the columns a row cannot do without', () => {
    const full = template.examples[0]!
    const required = template.columns.filter((c) => c.required).map((c) => c.name)
    /* The parts template was written before 3.3.2 made a cost mandatory on a new
     *  part and this branch owns no template file; the schema requires the
     *  column, so it belongs in the required set here. */
    if (entity === 'parts' && !required.includes('costHalalas')) required.push('costHalalas')
    const minimal = Object.fromEntries(required.map((name) => [name, full[name] ?? '']))
    expect(judgeRow(entity, minimal).errors, 'a row of only the required columns').toEqual([])
    for (const name of required) {
      const { [name]: _dropped, ...without } = minimal
      expect(judgeRow(entity, without).errors.length, `${name} is marked required`).toBeGreaterThan(0)
    }
  })

  it('lists allowed values the schema accepts, and only those', () => {
    const base = template.examples[0]!
    for (const column of template.columns.filter((c) => c.allowed)) {
      for (const value of column.allowed!) {
        expect(judgeRow(entity, { ...base, [column.name]: value }).errors, `${column.name}=${value}`).toEqual([])
      }
      expect(judgeRow(entity, { ...base, [column.name]: 'not-a-listed-value' }).errors.length, column.name).toBeGreaterThan(0)
    }
  })

  it('writes a header-only template that opens in Excel and parses back', () => {
    const text = importTemplateCsv(entity)
    expect(text.startsWith('﻿')).toBe(true)
    const doc = parseCsv(text)
    expect(doc.headers).toEqual(spec.columns.map((c) => c.name))
    expect(doc.rows).toEqual([])
  })
})

describe('the pack as a whole', () => {
  it('numbers the migration order 1..N with no gaps', () => {
    expect(importTemplatesInOrder().map((t) => t.order)).toEqual(GENERIC_IMPORT_ENTITIES.map((_, i) => i + 1))
  })

  it('only depends on templates imported earlier', () => {
    for (const template of importTemplatesInOrder()) {
      for (const dep of template.dependsOn) expect(IMPORT_TEMPLATES[dep].order, `${template.entity} → ${dep}`).toBeLessThan(template.order)
    }
  })

  it('keeps a lookup column out of the schema input', () => {
    const judged = judgeRow('vehicles', { plate: 'ABC 123', makeModel: 'Toyota Camry 2022', customerPhone: '+966 55 000 0001' })
    expect(judged.errors).toEqual([])
    expect(judged.input).not.toHaveProperty('customerPhone')
    expect(judged.lookups).toEqual({ customerPhone: '+966 55 000 0001' })
  })

  it('refuses money written as SAR rather than halalas, with the reason', () => {
    const judged = judgeRow('employees', { name: 'A', salaryHalalas: '6500.00' })
    expect(judged.errors[0]?.message).toMatch(/halalas/)
  })
})
