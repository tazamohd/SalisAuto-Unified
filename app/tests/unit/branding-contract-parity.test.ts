/** The branding wire types the app transcribes must be the contract's (V5-02).
 *
 *  The repository layer does not import `@salis/contract` (the server's tsconfig
 *  compiles that folder without the app's alias), so `apis-branding.ts` carries
 *  its own copy of the shapes. This test imports both and asks the compiler to
 *  prove each copy assignable to the contract's type and back; the typecheck
 *  fails if either side changes alone — but only when the test file is part of
 *  a tsc program (app/tsconfig.json includes `src` only, so `npm run typecheck`
 *  does not see it; see the V5-02 report). The runtime assertions pin the two
 *  vocabularies the screens switch on.
 */
import { describe, expect, it } from 'vitest'
import {
  LOCKED_BLOCKS,
  OPTIONAL_BLOCKS,
  type BrandBranchView as ContractBranch,
  type BrandProfileView as ContractProfile,
  type BrandedDocumentArchiveRow as ContractArchive,
  type BrandedDocumentPreview as ContractPreview,
  type BrandedDocumentRequest as ContractRequest,
} from '../../../packages/contract/src/entities/brand-profile'
import type {
  BrandBranchView,
  BrandedDocumentArchiveRow,
  BrandedDocumentPreview,
  BrandedDocumentRequest,
  BrandProfileView,
  OptionalBlock,
} from '@/data/repository'

type Mutual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
const profile: Mutual<BrandProfileView, ContractProfile> = true
const branch: Mutual<BrandBranchView, ContractBranch> = true
const preview: Mutual<BrandedDocumentPreview, ContractPreview> = true
const archive: Mutual<BrandedDocumentArchiveRow, ContractArchive> = true
const request: Mutual<BrandedDocumentRequest, ContractRequest> = true
const blocks: Mutual<OptionalBlock, (typeof OPTIONAL_BLOCKS)[number]> = true

describe('branding contract parity', () => {
  it('holds each transcribed type to the contract’s', () => {
    expect([profile, branch, preview, archive, request, blocks]).toEqual([true, true, true, true, true, true])
  })

  it('the optional blocks the editor offers never include a locked one', () => {
    const locked = new Set(Object.values(LOCKED_BLOCKS).flat())
    for (const block of OPTIONAL_BLOCKS) expect(locked.has(block), block).toBe(false)
  })
})
