/** Taxes on document lines (finance F1-06, Odoo `account.tax`).
 *
 *  Three jobs, all read under the caller's tenant context and narrowed to its
 *  organization explicitly:
 *
 *   - `defaultSaleTax` — the tax a line takes when it names none. The *rule*
 *     names the template's code (`VAT15S`) and looks the row up; the posting
 *     never names an account. An organization with no taxes at all (created
 *     before F1-06 and not yet backfilled) gets the template seeded once, as
 *     `resolveAccounts` seeds the settings;
 *   - `resolveLineTaxIds` — fills every line's tax at write time and refuses
 *     one that cannot be used on a document today;
 *   - `loadTaxes` — the rows a posting needs.
 *
 *  Until F1-07 generalises the document totals, a document's header tax is one
 *  rate (`VAT_RATE_BPS`) over the discounted net, so a line whose tax is not
 *  that rate is refused rather than posted into a total that cannot carry it.
 */
import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import { VAT_RATE_BPS } from '@salis/contract/rules'
import { accountTaxes, chartOfAccounts } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { ApiError } from '../http/errors'
import { requirePermission } from '../security/permissions'
import { seedFinanceSetup } from './templates/seed-finance-setup'

export type TaxRow = typeof accountTaxes.$inferSelect

/** The template's standard-rated sales tax. */
export const DEFAULT_SALE_TAX_CODE = 'VAT15S'

/** A 400 that carries both languages, for the refusals a person reads. */
export function bilingualBadRequest(en: string, ar: string, field?: string): ApiError {
  return new ApiError('bad_request', en, { field, messages: { en, ar } })
}

async function liveTaxes(tx: Tx, orgId: string) {
  return tx
    .select()
    .from(accountTaxes)
    .where(and(eq(accountTaxes.orgId, orgId), isNull(accountTaxes.deletedAt)))
    .orderBy(asc(accountTaxes.sequence), asc(accountTaxes.code))
}

/** The organization's default sale tax: `VAT15S` when it is live and active,
 *  else the standard-rated sale tax with the lowest sequence. Seeds the
 *  template once when the organization has no taxes. */
export async function defaultSaleTax(tx: Tx, principal: Pick<Principal, 'orgId' | 'userId'>): Promise<TaxRow> {
  let taxes = await liveTaxes(tx, principal.orgId)
  if (taxes.length === 0) {
    await seedFinanceSetup(tx, { orgId: principal.orgId, userId: principal.userId })
    taxes = await liveTaxes(tx, principal.orgId)
  }
  const usable = taxes.filter((t) => t.active && t.typeTaxUse === 'sale' && t.treatment === 'standard')
  const found = usable.find((t) => t.code === DEFAULT_SALE_TAX_CODE) ?? usable[0]
  if (!found) {
    throw bilingualBadRequest(
      'No active standard-rated sales tax is configured. Add or restore one in Accounting → Configuration → Taxes.',
      'لا توجد ضريبة مبيعات قياسية فعّالة. أضف واحدة أو استعدها من المحاسبة ← الإعدادات ← الضرائب.',
    )
  }
  return found
}

/** The tax rows with these ids (live, this organization). */
export async function loadTaxes(tx: Tx, orgId: string, ids: readonly string[]): Promise<Map<string, TaxRow>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await tx
    .select()
    .from(accountTaxes)
    .where(and(eq(accountTaxes.orgId, orgId), inArray(accountTaxes.id, unique), isNull(accountTaxes.deletedAt)))
  return new Map(rows.map((r) => [r.id, r]))
}

/** Whether a tax can sit on a document line today (the header-rate rule). */
function refusalFor(tax: TaxRow): { en: string; ar: string } | null {
  if (tax.typeTaxUse !== 'sale') {
    return {
      en: `Tax ${tax.code} is not a sales tax, so it cannot be used on an invoice line.`,
      ar: `الضريبة ${tax.code} ليست ضريبة مبيعات فلا يمكن استخدامها في بند فاتورة.`,
    }
  }
  if (!tax.active) {
    return {
      en: `Tax ${tax.code} is archived. Choose an active tax.`,
      ar: `الضريبة ${tax.code} مؤرشفة. اختر ضريبة فعّالة.`,
    }
  }
  if (tax.amountType !== 'percent' || tax.amountBps !== VAT_RATE_BPS) {
    return {
      en: `Tax ${tax.code} is not the ${VAT_RATE_BPS / 100}% rate this document is totalled at. Zero-rated, exempt and out-of-scope lines cannot be put on a ${VAT_RATE_BPS / 100}% document yet.`,
      ar: `الضريبة ${tax.code} ليست بنسبة ${VAT_RATE_BPS / 100}% التي يُحسب بها إجمالي المستند. لا يمكن حاليًا إضافة بنود بنسبة صفر أو معفاة أو خارج النطاق إلى مستند بنسبة ${VAT_RATE_BPS / 100}%.`,
    }
  }
  return null
}

/** The tax id of every line, in order: the line's own when it names one (which
 *  must be a usable tax of this organization), else the default sale tax. */
export async function resolveLineTaxIds(
  tx: Tx,
  principal: Pick<Principal, 'orgId' | 'userId'>,
  lines: readonly { taxId?: string | null }[],
): Promise<string[]> {
  const named = lines.flatMap((l) => (l.taxId ? [l.taxId] : []))
  const known = await loadTaxes(tx, principal.orgId, named)
  for (const id of new Set(named)) {
    const tax = known.get(id)
    if (!tax) {
      throw bilingualBadRequest(
        'No such tax in this organization.',
        'لا توجد ضريبة بهذا المعرّف في هذه المنشأة.',
        'taxId',
      )
    }
    const refusal = refusalFor(tax)
    if (refusal) throw bilingualBadRequest(refusal.en, refusal.ar, 'taxId')
  }
  /* The default is looked up only when a line needs it, and is held to the
   * same rule as a named tax: an organization whose only standard tax was
   * edited to another rate refuses the document rather than mis-posting it. */
  return withDefaultTax(
    lines.map((l) => l.taxId),
    async () => {
      const fallback = await defaultSaleTax(tx, principal)
      const refusal = refusalFor(fallback)
      if (refusal) throw bilingualBadRequest(refusal.en, refusal.ar, 'taxId')
      return fallback.id
    },
  )
}

/** Refuses any named account that is not a live, non-archived account of this
 *  organization (bilingual 400 on the field that named it). With
 *  `incomeOnly`, the account must also be an income type. One check for the
 *  tax accounts (`tax-writers.ts`) and the line income overrides. */
export async function assertUsableAccounts(
  tx: Tx,
  orgId: string,
  named: readonly { field: string; id: unknown }[],
  options: { incomeOnly?: boolean } = {},
): Promise<void> {
  const wanted = named.filter((n): n is { field: string; id: string } => typeof n.id === 'string')
  /* An empty id names no account: refused as unknown, before the query. */
  const empty = wanted.find((n) => n.id === '')
  if (empty) {
    throw bilingualBadRequest(
      'No such account in this organization’s chart of accounts.',
      'لا يوجد حساب بهذا المعرّف في دليل حسابات هذه المنشأة.',
      empty.field,
    )
  }
  if (wanted.length === 0) return
  const rows = await tx
    .select({ id: chartOfAccounts.id, deprecated: chartOfAccounts.deprecated, accountType: chartOfAccounts.accountType })
    .from(chartOfAccounts)
    .where(
      and(
        eq(chartOfAccounts.orgId, orgId),
        inArray(chartOfAccounts.id, [...new Set(wanted.map((n) => n.id))]),
        isNull(chartOfAccounts.deletedAt),
      ),
    )
  const byId = new Map(rows.map((r) => [r.id, r]))
  for (const { field, id } of wanted) {
    const row = byId.get(id)
    if (!row) {
      throw bilingualBadRequest(
        'No such account in this organization’s chart of accounts.',
        'لا يوجد حساب بهذا المعرّف في دليل حسابات هذه المنشأة.',
        field,
      )
    }
    if (row.deprecated) {
      throw bilingualBadRequest('This account is archived and cannot be used.', 'هذا الحساب مؤرشف ولا يمكن استخدامه.', field)
    }
    if (options.incomeOnly && !row.accountType.startsWith('income')) {
      throw bilingualBadRequest(
        'The income account of a line must be an income account.',
        'يجب أن يكون حساب إيرادات البند من حسابات الإيرادات.',
        field,
      )
    }
  }
}

/** Validates income-account overrides: each must be a live, non-archived
 *  income account of this organization (400 otherwise). */
export async function assertIncomeAccounts(
  tx: Tx,
  orgId: string,
  ids: readonly (string | null | undefined)[],
): Promise<void> {
  /* A line with no override (null, undefined or '') keeps the product's account. */
  const named = ids.filter((id): id is string => !!id).map((id) => ({ field: 'incomeAccountId', id }))
  await assertUsableAccounts(tx, orgId, named, { incomeOnly: true })
}

/** Each id as given; a missing one takes the default, which is looked up once
 *  and only when a line needs it. */
async function withDefaultTax(
  ids: readonly (string | null | undefined)[],
  loadDefault: () => Promise<string>,
): Promise<string[]> {
  let fallback: string | null = null
  const out: string[] = []
  for (const id of ids) {
    if (id) {
      out.push(id)
      continue
    }
    fallback ??= await loadDefault()
    out.push(fallback)
  }
  return out
}

/** What a document's lines need before they are written: every line's tax id
 *  (named, else the default) and a check that an income-account override is a
 *  live account — and that the caller may see the chart to choose one
 *  (`accounting:v`, as the editor's select is). */
export async function prepareDocumentLines(
  tx: Tx,
  principal: Principal,
  lines: readonly { taxId?: string | null; incomeAccountId?: string | null }[],
): Promise<string[]> {
  const overrides = lines.map((l) => l.incomeAccountId)
  if (overrides.some(Boolean)) requirePermission(principal, 'accounting', 'v')
  await assertIncomeAccounts(tx, principal.orgId, overrides)
  return resolveLineTaxIds(tx, principal, lines)
}

/** The tax a credit-note line takes: the line it credits already carries one,
 *  which stays even if that tax has since been archived (the note corrects the
 *  invoice as it was issued); a source line with none takes the default. */
export async function inheritedLineTaxIds(
  tx: Tx,
  principal: Pick<Principal, 'orgId' | 'userId'>,
  sourceTaxIds: readonly (string | null | undefined)[],
): Promise<string[]> {
  return withDefaultTax(sourceTaxIds, async () => (await defaultSaleTax(tx, principal)).id)
}
