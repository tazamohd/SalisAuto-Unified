/** The segment wire types the app transcribes must be the contract's (V5-SEG).
 *
 *  `apis-segments.ts` carries its own copy of the shapes because the repository
 *  layer does not import `@salis/contract`. This imports both and asks the
 *  compiler to prove each assignable to the other — but only when the file is
 *  part of a tsc program (`app/tsconfig.json` includes `src` only, so
 *  `npm run typecheck` does not see it). The runtime assertions check the
 *  criteria schema accepts what the editor can send and refuses what it must not.
 */
import { describe, expect, it } from 'vitest'
import {
  segmentCriteria,
  type CampaignSegmentSend as ContractCampaignSend,
  type SegmentAudience as ContractAudience,
  type SegmentCriteria as ContractCriteria,
  type SegmentMember as ContractMember,
  type SegmentMembersPage as ContractPage,
  type SegmentPreview as ContractPreview,
  type SegmentUpsert as ContractUpsert,
  type SegmentView as ContractView,
} from '../../../packages/contract/src/entities/customer-segment'
import type {
  SegmentAudience,
  SegmentCriteria,
  SegmentMember,
  SegmentMembersPage,
  SegmentPreview,
  SegmentUpsert,
  SegmentView,
} from '@/data/repository'
import type { CampaignSegmentSendSummary } from '@/screens/crm/campaign-api'

type Mutual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
const checks: boolean[] = [
  true satisfies Mutual<SegmentCriteria, ContractCriteria>,
  true satisfies Mutual<SegmentView, ContractView>,
  true satisfies Mutual<SegmentMember, ContractMember>,
  true satisfies Mutual<SegmentPreview, ContractPreview>,
  true satisfies Mutual<SegmentMembersPage, ContractPage>,
  true satisfies Mutual<SegmentAudience, ContractAudience>,
  true satisfies Mutual<SegmentUpsert, ContractUpsert>,
  true satisfies Mutual<CampaignSegmentSendSummary, ContractCampaignSend>,
]

describe('segments contract parity', () => {
  it('holds each transcribed type to the contract’s', () => {
    expect(checks.every(Boolean)).toBe(true)
  })

  it('the criteria schema takes what the editor sends and refuses what it must not', () => {
    expect(segmentCriteria.safeParse({ minTotalSpentHalalas: 25_000, servicedKeyword: { text: 'brake' } }).success).toBe(true)
    expect(segmentCriteria.safeParse({}).success).toBe(false)
    expect(segmentCriteria.safeParse({ minVehicleCount: 1, sql: 'x' }).success).toBe(false)
  })
})
