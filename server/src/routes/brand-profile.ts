/** Brand identity (V5-02 · P0-11) — the organization's logo, names, colours,
 *  type, stamp, signature, letterhead and per-branch printable details.
 *
 *    GET /brand-profile                      the profile (or null), every
 *                                            branch with its details, and the
 *                                            defaults the editor starts from
 *    PUT /brand-profile                      create or replace the profile
 *    PUT /brand-profile/branches/:branchId   a branch's printable details
 *
 *  **Why not the generic collection router:** the profile is a singleton per
 *  organization written with a null branch whatever the token names, and its
 *  save is a whole-form replace that must carry the version it was loaded at
 *  (a stale save is a 409). `org-settings.ts` makes the same choice for the
 *  same reasons.
 *
 *  **What a save can and cannot do.** The body is a strict schema from the
 *  contract: it has no field that names a ZATCA field or any locked block, a
 *  `layouts` key outside the three printable kinds is refused, and a layout can
 *  only place the optional blocks. Colours are `#RRGGBB` and must clear the
 *  contrast floor the contract sets. The four images must be live PNG / JPEG /
 *  WebP documents of this organization, at most 1 MB.
 *
 *  Gated on `admin:v` to read and `admin:e` to write, and the profile itself
 *  only by an org-wide scope — a branch manager edits their own branch's
 *  details, not the organization's identity.
 *
 *  The rules live in `modules/brand-profile/brand-profile.service.ts` and the
 *  queries in its repository; this file parses, checks the grant and presents.
 */
import type { FastifyInstance } from 'fastify'
import {
  brandBranchUpsert,
  brandProfileUpsert,
  DEFAULT_BRAND_COLOURS,
  DEFAULT_LAYOUT,
  LOCKED_BLOCKS,
  OPTIONAL_BLOCKS,
  type BrandBranchView,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { presentProfile } from '../branding/assemble'
import type { RouteDeps } from './collections'
import * as brandProfile from '../modules/brand-profile/brand-profile.service'

const MODULE = 'admin'
const BRANCH_SCOPES: readonly string[] = ['branch', 'own', 'self', 'assigned', 'external']
const orgWide = (p: Principal) => !BRANCH_SCOPES.includes(p.scope)

function parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } } }, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

export function registerBrandProfileRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/brand-profile', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => ({
      ...(await brandProfile.readBrandIdentity(tx, principal)),
      defaults: {
        colours: DEFAULT_BRAND_COLOURS,
        layout: DEFAULT_LAYOUT,
        optionalBlocks: OPTIONAL_BLOCKS,
        lockedBlocks: LOCKED_BLOCKS,
      },
    }))
  })

  app.put('/brand-profile', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    if (!orgWide(principal)) throw forbidden({
      en: 'The brand identity is changed by an owner.',
      ar: 'لا يغيّر الهوية التجارية إلا المالك.',
    })
    const input = parse(brandProfileUpsert, request.body)

    const result = await withTenant(deps.db, principal, (tx) =>
      brandProfile.saveBrandIdentity(tx, principal, input, metaOf(request)),
    )
    reply.code(result.created ? 201 : 200)
    return presentProfile(result.row)
  })

  app.put('/brand-profile/branches/:branchId', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { branchId } = request.params as { branchId: string }
    if (!orgWide(principal) && branchId !== principal.branchId) {
      throw forbidden({
        en: 'A branch-scoped role changes only its own branch details.',
        ar: 'دورك مرتبط بفرع واحد، لذا يمكنك تغيير بيانات فرعك فقط.',
      })
    }
    const input = parse(brandBranchUpsert, request.body)

    const result = await withTenant(deps.db, principal, (tx) =>
      brandProfile.saveBranchPrintDetails(tx, principal, branchId, input, metaOf(request)),
    )
    reply.code(result.created ? 201 : 200)
    const view: BrandBranchView = {
      branchId,
      branchName: result.name,
      addressAr: result.row.addressAr,
      addressEn: result.row.addressEn,
      phone: result.row.phone,
      email: result.row.email,
      hoursAr: result.row.hoursAr,
      hoursEn: result.row.hoursEn,
    }
    return view
  })
}
