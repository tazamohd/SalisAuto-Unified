import { describe, expect, it } from 'vitest'
import {
  INTEGRATION_CATALOG,
  PARTS_CATALOG_CREDENTIAL_KEYS,
  TECDOC_CREDENTIAL_KEYS,
  integrationCatalogEntry,
  normalizePartNumber,
  partCatalogReferenceInput,
  partsCatalogSearchQuery,
  partsCatalogSearchResult,
  partsCatalogStatus,
} from '../src'

/** The parts catalogue (TecDoc) shapes: what a lookup may say, and the one
 *  normalisation rule the uniqueness of a part's references rests on. */
describe('parts catalogue contract', () => {
  it('normalises a part number the way references are compared', () => {
    expect(normalizePartNumber(' 34 11 6 794 300 ')).toBe('34116794300')
    expect(normalizePartNumber('0 986 494 104')).toBe(normalizePartNumber('0986494104'))
    expect(normalizePartNumber('13.0460-7218.2')).toBe('13046072182')
    expect(normalizePartNumber('gdb1728')).toBe('GDB1728')
  })

  it('shares one set of credential field names with the Integration Center entry', () => {
    const entry = integrationCatalogEntry('tecdoc')
    expect(entry).toMatchObject({ scope: 'tenant', hasAdapter: true, category: 'automotive' })
    expect(entry?.credentialKeys).toEqual([...TECDOC_CREDENTIAL_KEYS])
    expect(PARTS_CATALOG_CREDENTIAL_KEYS).toBe(TECDOC_CREDENTIAL_KEYS)
    expect(INTEGRATION_CATALOG.filter((e) => e.key === 'tecdoc')).toHaveLength(1)
  })

  it('bounds a search and defaults its type and page', () => {
    expect(partsCatalogSearchQuery.parse({ q: ' GDB1728 ' })).toEqual({ q: 'GDB1728', type: 'article_number', limit: 25 })
    expect(partsCatalogSearchQuery.parse({ q: 'brake pad', type: 'text', limit: '5' }).limit).toBe(5)
    expect(partsCatalogSearchQuery.safeParse({ q: 'a' }).success).toBe(false)
    expect(partsCatalogSearchQuery.safeParse({ q: 'abc', type: 'serial' }).success).toBe(false)
    expect(partsCatalogSearchQuery.safeParse({ q: 'abc', limit: 500 }).success).toBe(false)
  })

  it('a result always says where it came from', () => {
    const base = {
      providerKey: 'tecdoc',
      query: 'GDB1728',
      searchType: 'article_number',
      articles: [],
      total: 0,
      fetchedAt: '2026-11-07T08:00:00.000Z',
      cached: false,
      lookupId: '01JA0K7PAAAAAAAAAAAAAAAAAA',
    }
    expect(partsCatalogSearchResult.safeParse({ ...base, source: 'mock', mock: true }).success).toBe(true)
    expect(partsCatalogSearchResult.safeParse({ ...base, source: 'live', mock: false }).success).toBe(true)
    expect(partsCatalogSearchResult.safeParse({ ...base, mock: true }).success).toBe(false)
    expect(partsCatalogSearchResult.safeParse({ ...base, source: 'mock' }).success).toBe(false)
    expect(partsCatalogSearchResult.safeParse({ ...base, source: 'mock', mock: true, providerKey: 'other' }).success).toBe(false)
  })

  it('a status carries the Center status and never a credential value', () => {
    const status = partsCatalogStatus.parse({
      providerKey: 'tecdoc',
      transport: 'unconfigured',
      configured: false,
      integrationStatus: 'not_connected',
      credentialKeys: ['TECDOC_API_KEY', 'TECDOC_PROVIDER_ID'],
      missingCredentialKeys: ['TECDOC_API_KEY', 'TECDOC_PROVIDER_ID'],
      detail: { en: 'Not available.', ar: 'غير متاح.' },
      integrationCenterRoute: '/system-integrations',
    })
    expect(status.transport).toBe('unconfigured')
    expect(Object.keys(status)).not.toContain('values')
    expect(partsCatalogStatus.safeParse({ ...status, transport: 'live' }).success).toBe(false)
  })

  it('a reference needs a brand and an article number, and infers nothing else', () => {
    const parsed = partCatalogReferenceInput.parse({ brandName: 'Bosch', articleNumber: '0 986 494 104' })
    expect(parsed).toEqual({ brandName: 'Bosch', articleNumber: '0 986 494 104', oeNumbers: [], articleId: null, note: null })
    expect(partCatalogReferenceInput.safeParse({ brandName: '', articleNumber: 'X' }).success).toBe(false)
    expect(partCatalogReferenceInput.safeParse({ brandName: 'Bosch', articleNumber: 'X', oeNumbers: [''] }).success).toBe(false)
  })
})
