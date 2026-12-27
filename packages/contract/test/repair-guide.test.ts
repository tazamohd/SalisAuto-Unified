import { describe, expect, it } from 'vitest'
import { canFollowGuide, doneSteps, outdatedTicks, repairGuideWrite, tickFor } from '../src'

const lift = { key: 'a', text: 'Lift the car', textAr: 'ارفع السيارة' }
const pads = { key: 'b', text: 'Remove the pads', textAr: null }

describe('repair guide rules', () => {
  it('counts a tick only on the words it was made on', () => {
    const reworded = { ...lift, text: 'Raise the car' }
    const gone = { key: 'z', text: 'Check the fluid', textAr: null }
    const ticks = [reworded, pads, gone]
    expect(tickFor(lift, ticks)).toBeUndefined()
    expect(tickFor(pads, ticks)).toBe(pads)
    expect(doneSteps([lift, pads], ticks)).toBe(1)
    expect(outdatedTicks([lift, pads], ticks)).toEqual([reworded, gone])
  })

  it('treats a changed translation as a changed step', () => {
    expect(tickFor(lift, [{ ...lift, textAr: 'ارفع المركبة' }])).toBeUndefined()
  })

  it('closes with the repair', () => {
    expect(canFollowGuide('repair')).toBe(true)
    expect(canFollowGuide('qc')).toBe(true)
    for (const stage of ['delivery', 'invoiced', 'closed'] as const) expect(canFollowGuide(stage)).toBe(false)
  })

  it('refuses a guide without a title, an empty step and a value without a figure', () => {
    const refused = repairGuideWrite.safeParse({ title: ' ', steps: [{ text: '' }], values: [{ label: 'Wheel nuts', value: '' }] })
    expect(refused.success).toBe(false)
    expect(refused.error?.issues.map((issue) => issue.path.join('.'))).toEqual(
      expect.arrayContaining(['title', 'steps.0.text', 'values.0.value']),
    )
  })
})
