import { describe, expect, it } from 'vitest'
import { hasSignatureStroke, signatureSvgPath } from '../src/entities/approval'

describe('drawn approval signatures', () => {
  it.each(['', 'M 10 10', 'M 10 10 L 10 10', 'M 0 0 L nope 2', 'L 1 2']) (
    'rejects a path without a real stroke: %s',
    (path) => {
      expect(hasSignatureStroke(path)).toBe(false)
      expect(signatureSvgPath.safeParse(path).success).toBe(false)
    },
  )

  it('accepts separate strokes with finite coordinates', () => {
    const path = 'M 10 10 L 11.5 12 M 20 20 L 21 22'
    expect(hasSignatureStroke(path)).toBe(true)
    expect(signatureSvgPath.parse(path)).toBe(path)
  })
})
