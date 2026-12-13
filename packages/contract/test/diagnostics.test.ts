import { describe, expect, it } from 'vitest'
import {
  diagnosticCopyCreateBody,
  diagnosticFindingCreateBody,
  diagnosticLabourCreateBody,
  diagnosticPartCreateBody,
  diagnosticStageCreateBody,
} from '../src'

/** The five bodies of `POST /job-cards/:id/diagnostic-…`: what a diagnostic
 *  record may carry, what it defaults to, and what it refuses. The job card
 *  itself is deliberately not among them — it is the URL's, never the body's. */
describe('the diagnostic record bodies', () => {
  it('trim the required text and refuse a blank one', () => {
    expect(diagnosticFindingCreateBody.parse({ finding: '  Worn front pads  ' }).finding).toBe('Worn front pads')
    for (const body of [
      diagnosticFindingCreateBody,
      diagnosticStageCreateBody,
      diagnosticPartCreateBody,
      diagnosticLabourCreateBody,
      diagnosticCopyCreateBody,
    ]) {
      /* Each body is its own shape, so the loop sees a union of them; indexed
       * by the key `Object.keys` just handed us, which no union member
       * declares. The cast is the reading, not a change to the schemas. */
      const shape = body.shape as Record<string, { isOptional(): boolean }>
      const required = Object.keys(shape).find((key) => shape[key]?.isOptional() === false)
      expect(required, body.constructor.name).toBeTruthy()
      expect(body.safeParse({ [required!]: '   ' }).success, `${required} may not be blank`).toBe(false)
    }
  })

  it('default what the report can show without', () => {
    expect(diagnosticFindingCreateBody.parse({ finding: 'Weak battery' })).toMatchObject({ severity: 'advisory' })
    expect(diagnosticPartCreateBody.parse({ partSku: 'BP-1', description: 'Pads' })).toMatchObject({ qty: 1, priceHalalas: 0, stock: 'in' })
    expect(diagnosticLabourCreateBody.parse({ task: 'Fit pads', hours: 1.5 })).toMatchObject({ rateHalalas: 0 })
    expect(diagnosticCopyCreateBody.parse({ recipient: 'Reception' })).toMatchObject({ state: 'saved' })
  })

  it('accept a finding made by eye — no scan code and no Arabic yet', () => {
    const parsed = diagnosticFindingCreateBody.safeParse({ finding: ' scored', severity: 'critical', evidence: 'photo' })
    expect(parsed.success).toBe(true)
    expect(parsed.data?.dtc).toBeUndefined()
    expect(parsed.data?.findingAr).toBeUndefined()
  })

  it('keep money whole and non-negative, and time and quantity positive', () => {
    expect(diagnosticPartCreateBody.safeParse({ partSku: 'BP-1', description: 'Pads', priceHalalas: 199.5 }).success).toBe(false)
    expect(diagnosticPartCreateBody.safeParse({ partSku: 'BP-1', description: 'Pads', priceHalalas: -1 }).success).toBe(false)
    expect(diagnosticPartCreateBody.safeParse({ partSku: 'BP-1', description: 'Pads', qty: 0 }).success).toBe(false)
    expect(diagnosticLabourCreateBody.safeParse({ task: 'Fit pads', hours: 0 }).success).toBe(false)
    expect(diagnosticLabourCreateBody.safeParse({ task: 'Fit pads', hours: 1, rateHalalas: 15000 }).success).toBe(true)
  })

  it('refuse a value off the ladders the report tints', () => {
    expect(diagnosticFindingCreateBody.safeParse({ finding: 'x', severity: 'urgent' }).success).toBe(false)
    expect(diagnosticPartCreateBody.safeParse({ partSku: 'BP-1', description: 'Pads', stock: 'maybe' }).success).toBe(false)
    expect(diagnosticCopyCreateBody.safeParse({ recipient: 'Reception', state: 'queued' }).success).toBe(false)
  })

  it('hold the column widths: a finding longer than the column is refused, not cut', () => {
    const long = 'x'.repeat(301)
    expect(diagnosticFindingCreateBody.safeParse({ finding: long }).success).toBe(false)
    expect(diagnosticStageCreateBody.safeParse({ role: 'technician', label: 'x'.repeat(160) }).success).toBe(true)
  })
})
