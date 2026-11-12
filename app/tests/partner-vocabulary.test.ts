import { describe, expect, it } from 'vitest'
import {
  PARTNER_DOCUMENT_TYPES,
  PARTNER_KINDS,
  PARTNER_KIND_META,
  PARTNER_ROLES,
  PARTNER_ROLE_META,
} from '@contract'
import { ICONS } from '@/components/ui/icon-registry'
import { PARTNER_NAV, PARTNER_RAIL_LABEL } from '@/data/partner-nav'
import { PARTNER_DOCUMENT_LABEL, PARTNER_KIND_LABEL, PARTNER_ROLE_LABEL } from '@/data/partner-vocabulary'
import { SCREEN_MODULE } from '@/data/rbac'

/** The app restates the contract's labels so the entry chunk does not pull zod
 *  (`data/partner-vocabulary.ts`). This is what keeps the two copies one. */
describe('partner vocabulary', () => {
  it('names every role exactly as the contract does', () => {
    for (const role of PARTNER_ROLES) {
      expect(PARTNER_ROLE_LABEL[role].en).toBe(PARTNER_ROLE_META[role].label)
      expect(PARTNER_ROLE_LABEL[role].ar).toBe(PARTNER_ROLE_META[role].labelAr)
    }
    expect(Object.keys(PARTNER_ROLE_LABEL).sort()).toEqual([...PARTNER_ROLES].sort())
  })

  it('names every kind exactly as the contract does', () => {
    for (const kind of PARTNER_KINDS) expect(PARTNER_KIND_LABEL[kind].en).toBe(PARTNER_KIND_META[kind].label)
    expect(Object.keys(PARTNER_KIND_LABEL).sort()).toEqual([...PARTNER_KINDS].sort())
  })

  it('labels every document type the application can ask for', () => {
    expect(Object.keys(PARTNER_DOCUMENT_LABEL).sort()).toEqual([...PARTNER_DOCUMENT_TYPES].sort())
  })
})

describe('partner navigation', () => {
  const items = PARTNER_KINDS.flatMap((kind) => PARTNER_NAV[kind].flatMap((group) => group.items))

  it('uses only icons the registry can draw', () => {
    for (const item of items) expect(ICONS[item.icon], `${item.key}: ${item.icon}`).toBeDefined()
  })

  it('opens every kind on the foundation overview, which is a mapped screen', () => {
    for (const kind of PARTNER_KINDS) {
      const first = PARTNER_NAV[kind][0].items[0]
      expect(first.screen).toBe('Partner-Home')
      expect(first.to).toBe('/partner')
      expect(SCREEN_MODULE['Partner-Home']).toBe('partnerportal')
    }
  })

  it('keeps each portal agent inside its own screen-name and route prefix', () => {
    const prefix = { insurer: 'Insurer', fleet: 'Fleet', supplier: 'Supplier' } as const
    for (const kind of PARTNER_KINDS) {
      for (const item of PARTNER_NAV[kind].flatMap((group) => group.items)) {
        if (item.screen === 'Partner-Home') continue
        expect(item.screen.startsWith(`Partner-${prefix[kind]}-`), item.screen).toBe(true)
        expect(item.to.startsWith(`/partner/${kind}/`), item.to).toBe(true)
      }
    }
  })

  it('has at most four phone tabs per kind, so «More» is always reachable', () => {
    for (const kind of PARTNER_KINDS) {
      const tabs = PARTNER_NAV[kind].flatMap((group) => group.items).filter((item) => item.tab)
      expect(tabs.length).toBeLessThanOrEqual(4)
    }
  })

  it('only gives short rail labels to items that exist', () => {
    const keys = new Set(items.map((item) => item.key))
    for (const key of Object.keys(PARTNER_RAIL_LABEL)) expect(keys.has(key), key).toBe(true)
  })
})
