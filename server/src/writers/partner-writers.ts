/** Writers for partners and payment terms (finance F1-05, Odoo `res.partner`
 *  and `account.payment.term`).
 *
 *  Both are org-level, so `branchId` is pinned to null here, after the generic
 *  router's tenant columns, and the `*_org_level` CHECKs are the backstop.
 *
 *  Partners:
 *   - a write needs `c` (create) or `e` (update) on the module of each side
 *     the partner's kind covers — `customers` for a customer, `procurement`
 *     (the supplier directory's module) for a vendor, both for `both` — and,
 *     on a kind change, on the sides of the old kind too. The generic router
 *     has already admitted the caller on one of the two. A supplier's bank
 *     details alone may be changed on `accounting:e` instead;
 *   - a partner that mirrors a customer or supplier keeps that side in its
 *     kind, and its mirrored fields (name, phone, e-mail; the supplier's
 *     Arabic name) are edited on the customer or supplier, never here;
 *   - a receivable / payable account override must be a live, non-archived
 *     account of the organization with the matching Odoo type
 *     (`asset_receivable` / `liability_payable`); a payment term must be a
 *     live, active term of the organization (400 otherwise);
 *   - `ref` is unique in the organization (409, both languages);
 *   - Odoo's ranks follow the kind: a side the partner covers has a rank of at
 *     least 1. The back-references are never accepted from a body.
 *
 *  Payment terms: the name is unique in the organization (409), and a term a
 *  live partner names is not deleted (409, both languages) — archive it with
 *  `active` instead.
 */
import { and, eq, isNull, ne, or } from 'drizzle-orm'
import {
  PARTNER_FIELD_ACCESS,
  fieldHidden,
  partnerCreate,
  partnerIsCustomer,
  partnerIsVendor,
  partnerUpdate,
  paymentTermCreate,
  paymentTermUpdate,
  type ModuleId,
} from '@salis/contract'
import { chartOfAccounts, partners, paymentTerms } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { badRequest, conflict, forbidden } from '../http/errors'
import { maySetBankAlone } from '../security/partner-bank'
import { holdsAny, requirePermission } from '../security/permissions'
import type { Writer } from './writers'

const bilingual = (en: string, ar: string) => conflict(en, { en, ar })

/** The permission modules a partner kind's sides need. */
function modulesOfKind(kind: string | null | undefined): ModuleId[] {
  const modules: ModuleId[] = []
  if (partnerIsCustomer(kind)) modules.push('customers')
  if (partnerIsVendor(kind)) modules.push('procurement')
  return modules
}

const FIELD_REFUSALS = {
  accounting: {
    en: 'Your role cannot set a partner’s ledger account, payment term or credit limit.',
    ar: 'لا يسمح دورك بتحديد حساب الأستاذ أو شرط الدفع أو الحد الائتماني للشريك.',
  },
  registration: {
    en: 'Your role cannot set a partner’s VAT or commercial registration number.',
    ar: 'لا يسمح دورك بتحديد الرقم الضريبي أو رقم السجل التجاري للشريك.',
  },
  customerKind: {
    en: 'Your role cannot change the kind of customer, which decides how its invoices are settled.',
    ar: 'لا يسمح دورك بتغيير نوع العميل، فهو يحدد طريقة تسوية فواتيره.',
  },
  bank: {
    en: 'Your role cannot set a partner’s bank details.',
    ar: 'لا يسمح دورك بتحديد البيانات البنكية للشريك.',
  },
} satisfies Record<keyof typeof PARTNER_FIELD_ACCESS, { en: string; ar: string }>

/** Refuses a body that names a field this role may not set, whatever value it
 *  carries: comparing with the stored value would tell the caller what it is. */
function assertMaySetFields(principal: Principal, value: Record<string, unknown>): void {
  for (const group of Object.keys(PARTNER_FIELD_ACCESS) as (keyof typeof PARTNER_FIELD_ACCESS)[]) {
    const access = PARTNER_FIELD_ACCESS[group]
    if (!access.fields.some((field) => value[field] !== undefined)) continue
    const hidden = 'unlessHidden' in access && fieldHidden(access.unlessHidden, principal.role)
    if (hidden || !holdsAny(principal, access.write)) throw forbidden(FIELD_REFUSALS[group])
  }
}

const ACCOUNT_OVERRIDES = [
  { field: 'receivableAccountId', accountType: 'asset_receivable', label: 'receivable' },
  { field: 'payableAccountId', accountType: 'liability_payable', label: 'payable' },
] as const

async function assertAccountOverrides(tx: Tx, orgId: string, value: Record<string, unknown>): Promise<void> {
  for (const { field, accountType, label } of ACCOUNT_OVERRIDES) {
    const id = value[field]
    if (typeof id !== 'string') continue
    const [account] = await tx
      .select({ accountType: chartOfAccounts.accountType, deprecated: chartOfAccounts.deprecated })
      .from(chartOfAccounts)
      .where(and(eq(chartOfAccounts.orgId, orgId), eq(chartOfAccounts.id, id), isNull(chartOfAccounts.deletedAt)))
      .limit(1)
    if (!account) throw badRequest('No such account in this organization’s chart of accounts.', field)
    if (account.deprecated) throw badRequest('This account is archived and cannot be used.', field)
    if (account.accountType !== accountType) {
      throw badRequest(`The ${label} account must be an account of type ${accountType}.`, field)
    }
  }
}

async function assertPaymentTerms(tx: Tx, orgId: string, value: Record<string, unknown>): Promise<void> {
  for (const field of ['paymentTermId', 'supplierPaymentTermId'] as const) {
    const id = value[field]
    if (typeof id !== 'string') continue
    const [term] = await tx
      .select({ active: paymentTerms.active })
      .from(paymentTerms)
      .where(and(eq(paymentTerms.orgId, orgId), eq(paymentTerms.id, id), isNull(paymentTerms.deletedAt)))
      .limit(1)
    if (!term) throw badRequest('No such payment term in this organization.', field)
    if (!term.active) throw badRequest('This payment term is archived and cannot be assigned.', field)
  }
}

export const PARTNER_WRITERS: Record<string, Writer> = {
  partners: {
    create: partnerCreate,
    update: partnerUpdate,
    async toColumns(input, ctx, existing) {
      const { tx, principal } = ctx
      const value: Record<string, unknown> = { ...input }
      const kind = String(value.kind ?? existing?.kind)

      const needed = new Set([...modulesOfKind(kind), ...modulesOfKind(existing?.kind as string | undefined)])
      const bankAlone =
        existing !== undefined && existing !== null && partnerIsVendor(String(existing.kind)) && maySetBankAlone(principal, input)
      if (!bankAlone) for (const module of needed) requirePermission(principal, module, existing ? 'e' : 'c')
      assertMaySetFields(principal, value)

      if (existing?.customerId && !partnerIsCustomer(kind)) {
        throw badRequest('This partner is a customer’s; its kind must stay customer or both.', 'kind')
      }
      if (existing?.supplierId && !partnerIsVendor(kind)) {
        throw badRequest('This partner is a supplier’s; its kind must stay vendor or both.', 'kind')
      }
      if (existing && (existing.customerId || existing.supplierId)) {
        const mirrored = existing.supplierId ? ['name', 'nameAr', 'phone', 'email'] : ['name', 'phone', 'email']
        for (const field of mirrored) {
          if (field in value && (value[field] ?? null) !== (existing[field] ?? null)) {
            throw badRequest(
              existing.customerId
                ? 'Edit this on the customer; the partner copies it from there.'
                : 'Edit this on the supplier; the partner copies it from there.',
              field,
            )
          }
        }
      }

      await assertAccountOverrides(tx, principal.orgId, value)
      await assertPaymentTerms(tx, principal.orgId, value)

      if (typeof value.ref === 'string' && value.ref !== existing?.ref) {
        const [taken] = await tx
          .select({ id: partners.id })
          .from(partners)
          .where(
            and(
              eq(partners.orgId, principal.orgId),
              eq(partners.ref, value.ref),
              isNull(partners.deletedAt),
              existing ? ne(partners.id, String(existing.id)) : undefined,
            ),
          )
          .limit(1)
        if (taken) throw bilingual('Another partner already has this reference.', 'لشريك آخر هذا المرجع بالفعل.')
      }

      const customerRank = Number(existing?.customerRank ?? 0)
      const supplierRank = Number(existing?.supplierRank ?? 0)
      value.customerRank = partnerIsCustomer(kind) ? Math.max(customerRank, 1) : customerRank
      value.supplierRank = partnerIsVendor(kind) ? Math.max(supplierRank, 1) : supplierRank
      value.branchId = null
      return value
    },
  },

  paymentTerms: {
    create: paymentTermCreate,
    update: paymentTermUpdate,
    async toColumns(input, ctx, existing) {
      const value: Record<string, unknown> = { ...input, branchId: null }
      if (typeof value.name === 'string' && value.name !== existing?.name) {
        const [taken] = await ctx.tx
          .select({ id: paymentTerms.id })
          .from(paymentTerms)
          .where(
            and(
              eq(paymentTerms.orgId, ctx.principal.orgId),
              eq(paymentTerms.name, value.name),
              isNull(paymentTerms.deletedAt),
              existing ? ne(paymentTerms.id, String(existing.id)) : undefined,
            ),
          )
          .limit(1)
        if (taken) throw bilingual('A payment term with this name already exists.', 'يوجد شرط دفع بهذا الاسم بالفعل.')
      }
      return value
    },
    async beforeDelete(ctx, existing) {
      const [user] = await ctx.tx
        .select({ id: partners.id })
        .from(partners)
        .where(
          and(
            eq(partners.orgId, String(existing.orgId)),
            isNull(partners.deletedAt),
            or(eq(partners.paymentTermId, String(existing.id)), eq(partners.supplierPaymentTermId, String(existing.id))),
          ),
        )
        .limit(1)
      if (user) {
        throw bilingual(
          'A partner uses this payment term; it cannot be deleted. Archive it instead.',
          'يستخدم أحد الشركاء شرط الدفع هذا؛ لا يمكن حذفه. أرشفه بدلاً من ذلك.',
        )
      }
    },
  },
}
