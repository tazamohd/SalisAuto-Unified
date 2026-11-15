import { describe, expect, it } from 'vitest'
import { hasSignatureStroke, parseSignaturePath } from '@/lib/signature-path'

describe('signature paths', () => {
  it('does not treat a pointer click or zero-length line as ink', () => {
    expect(hasSignatureStroke('M 10 10')).toBe(false)
    expect(hasSignatureStroke('M 10 10 L 10 10')).toBe(false)
  })

  it('parses and validates real M/L strokes', () => {
    const path = 'M 1 2 L 3 4 M 8 9 L 8 12'
    expect(parseSignaturePath(path)).toEqual([
      { command: 'M', x: 1, y: 2 },
      { command: 'L', x: 3, y: 4 },
      { command: 'M', x: 8, y: 9 },
      { command: 'L', x: 8, y: 12 },
    ])
    expect(hasSignatureStroke(path)).toBe(true)
  })

  it('rejects malformed coordinates and paths not starting with M', () => {
    expect(parseSignaturePath('M nope 2 L 3 4')).toBeNull()
    expect(parseSignaturePath('L 1 2')).toBeNull()
  })
})
