import { describe, expect, it } from 'vitest'
import { assertSignaturePng } from '../src/storage/signature-png'
import { rgbaPng } from './helpers/signature-png'

describe('delivery signature PNG validation', () => {
  it('rejects a transparent canvas and a uniformly painted image', () => {
    expect(() => assertSignaturePng(rgbaPng(4, 3, () => [0, 0, 0, 0]))).toThrow(/blank/)
    expect(() => assertSignaturePng(rgbaPng(4, 3, () => [255, 255, 255, 255]))).toThrow(/blank/)
  })

  it('accepts an image with a visible stroke', () => {
    const png = rgbaPng(4, 3, (x, y) => y === 1 && x > 0 ? [20, 80, 160, 255] : [0, 0, 0, 0])
    expect(() => assertSignaturePng(png)).not.toThrow()
  })

  it('rejects mislabeled bytes and damaged PNG data', () => {
    expect(() => assertSignaturePng(Buffer.from('not-a-png'))).toThrow(/valid PNG/)
    const damaged = rgbaPng(2, 2, () => [255, 255, 255, 255])
    damaged[20] = damaged[20]! ^ 1
    expect(() => assertSignaturePng(damaged)).toThrow(/valid PNG/)
  })
})
