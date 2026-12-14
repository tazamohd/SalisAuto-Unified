/** The `odoo-partners` import (finance F1-08, G3): Odoo's contacts CSV export
 *  → `partners` (Odoo `res.partner`).
 *
 *  Same shape as the accounts import: judge, plan in memory, write only on a
 *  real run without row errors, one transaction, nothing deleted, and a second
 *  run of the same file changes no row.
 *
 *  **Matching** — by external id (`odoo_external_ids`, then the partner's own
 *  `odoo_external_id` column), else by VAT number, else by name and phone. The
 *  last two only consider a partner whose Odoo id is empty or the row's own, so
 *  two Odoo contacts that share a VAT number stay two partners.
 *
 *  **Standalone partners.** A partner made from a contact has no `customers` /
 *  `suppliers` row (F1-05: the mirror runs from those tables to the partner,
 *  never back). A partner that *does* mirror one is matched and enriched
 *  (identification, address, terms, accounts) but keeps its mirrored name,
 *  phone and e-mail, which are edited on the customer or supplier.
 *
 *  **Values of the wrong shape are findings, not errors.** A VAT number that is
 *  not 15 digits, a CR number, a postal code, an e-mail, a payment term name no
 *  term has, an account code the chart has not, an IBAN that is not a Saudi IBAN
 *  or fails its check digits: each is reported (`review`) and the value left
 *  out, so one junk cell in an Odoo database does not stop the import of the
 *  other twenty. Nothing is verified against any authority: VAT, CR and IBAN
 *  are stored by shape only.
 *
 *  **Never blanked.** An empty cell does not clear a value the partner already
 *  has; an update writes only what the file says.
 *
 *  **Tags and extra bank accounts.** Our schema has no partner-tag table and
 *  holds one IBAN per partner (`partners.iban`, F1-05), so tags are reported
 *  (`tags_not_stored`) and a second bank account of the same contact is skipped
 *  with a finding; both are recorded as open questions in the package notes.
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  ODOO_PARTNER_COLUMNS,
  crNumber,
  email as emailSchema,
  makeOdooFinding,
  odooIban,
  odooLanguage,
  parseOdooPartnerRow,
  phoneKey,
  splitOdooStreet,
  vatNumber,
  type ImportRowError,
  type OdooFindingDraft,
  type OdooImportFinding,
  type OdooImportResult,
  type OdooPartnerRow,
} from '@salis/contract'
import { chartOfAccounts, partners, paymentTerms } from '../db/schema'
import { env } from '../env'
import type { Principal, Tx } from '../db/tenant'
import { auditImported, ensureExternalId, loadExternalIds, readOdooFile, type RequestMeta } from './common'

type PartnerRecord = typeof partners.$inferSelect

interface Planned {
  row: OdooPartnerRow
  bucket: 'skipped' | 'created' | 'updated' | 'unchanged'
  findings: OdooFindingDraft[]
  write:
    | { kind: 'insert'; id: string; values: Record<string, unknown> }
    | { kind: 'update'; id: string; before: PartnerRecord; patch: Record<string, unknown> }
    | null
  externalFor: string | null
}

const norm = (text: string | null | undefined) => (text ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
/** A phone as the name + phone match compares it: the E.164 key when it is a
 *  phone number (drizzle/0181 stores customer phones that way, and the partner
 *  mirror copies them), so `+966 55 …` in a file meets `+96655…` on file. */
const phoneMatchKey = (text: string | null | undefined) => (text ? (phoneKey(text) ?? norm(text)) : '')
const flag = (kind: OdooFindingDraft['kind'], en: string, ar: string): OdooFindingDraft => ({ kind, action: 'review', message: { en, ar } })

/** Odoo writes the account as `121001 Account Receivable`: the code is the
 *  first word. A cell with only the code works too. */
const accountCodeOf = (cell: string) => cell.trim().split(/\s+/)[0] ?? ''

export async function importOdooPartners(
  tx: Tx,
  principal: Principal,
  meta: RequestMeta,
  csv: string,
  dryRun: boolean,
): Promise<OdooImportResult> {
  const orgId = principal.orgId
  const file = readOdooFile(csv, ODOO_PARTNER_COLUMNS)

  const errors: ImportRowError[] = []
  const rows: OdooPartnerRow[] = []
  file.rows.forEach((cells, index) => {
    const line = file.lines[index] ?? index + 2
    const parsed = parseOdooPartnerRow(file.canonical, cells, line)
    if (parsed.row) rows.push(parsed.row)
    else errors.push(...parsed.errors)
  })

  if (!dryRun) await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'odoo-import:partners:' + orgId}, 0))`)

  /* ── what the organization has ── */
  const existing = await tx
    .select()
    .from(partners)
    .where(and(eq(partners.orgId, orgId), isNull(partners.deletedAt)))
  const externalIds = await loadExternalIds(tx, orgId, 'res.partner')
  const terms = await tx
    .select({ id: paymentTerms.id, name: paymentTerms.name, nameAr: paymentTerms.nameAr })
    .from(paymentTerms)
    .where(and(eq(paymentTerms.orgId, orgId), isNull(paymentTerms.deletedAt), eq(paymentTerms.active, true)))
  const termByName = new Map<string, string>()
  for (const term of terms) {
    termByName.set(norm(term.name), term.id)
    if (term.nameAr) termByName.set(norm(term.nameAr), term.id)
  }
  const codes = [...new Set(rows.flatMap((r) => [accountCodeOf(r.receivableCode), accountCodeOf(r.payableCode)]).filter((c) => c !== ''))]
  const accountRows =
    codes.length === 0
      ? []
      : await tx
          .select({ id: chartOfAccounts.id, code: chartOfAccounts.code, accountType: chartOfAccounts.accountType })
          .from(chartOfAccounts)
          .where(
            and(eq(chartOfAccounts.orgId, orgId), inArray(chartOfAccounts.code, codes), isNull(chartOfAccounts.deletedAt), eq(chartOfAccounts.deprecated, false)),
          )
  const accountByCode = new Map(accountRows.map((a) => [a.code, a]))

  const byId = new Map(existing.map((p) => [p.id, p]))
  const byColumn = new Map(existing.filter((p) => p.odooExternalId).map((p) => [p.odooExternalId as string, p]))
  const records: PartnerRecord[] = [...existing]
  /* Lookups by VAT number and by name + phone, built once: a 1,000-row file
   * against a large partner list must not scan the list per row. */
  const byVat = new Map<string, PartnerRecord[]>()
  const byNamePhone = new Map<string, PartnerRecord[]>()
  const addLookup = (p: PartnerRecord) => {
    if (p.vatNumber) byVat.set(p.vatNumber, [...(byVat.get(p.vatNumber) ?? []), p])
    const key = `${norm(p.name)}|${phoneMatchKey(p.phone)}`
    byNamePhone.set(key, [...(byNamePhone.get(key) ?? []), p])
  }
  existing.forEach(addLookup)
  externalIds.isLive = (id) => byId.has(id)

  /* A partner's Odoo id as the index knows it, for the "empty or the row's own" rule. */
  const odooIdOf = (p: { id: string; odooExternalId: string | null }) => externalIds.byRecord.get(p.id) ?? p.odooExternalId ?? null

  const planned: Planned[] = []
  const seenExternal = new Map<string, number>()
  const claimed = new Set<string>()

  for (const row of rows) {
    const findings: OdooFindingDraft[] = []

    if (row.externalId) {
      const first = seenExternal.get(row.externalId)
      if (first !== undefined) {
        planned.push({
          row,
          bucket: 'skipped',
          findings: [
            {
              kind: 'duplicate',
              action: 'skip',
              message: {
                en: `The Odoo id ${row.externalId} already appears on line ${first}; this row is skipped.`,
                ar: `معرّف أودو ${row.externalId} ورد في السطر ${first}؛ يُتخطى هذا الصف.`,
              },
            },
          ],
          write: null,
          externalFor: null,
        })
        continue
      }
      seenExternal.set(row.externalId, row.line)
    }

    /* ── cells → values, a bad one is a finding and left out ── */
    const vat = row.vat === '' ? null : vatNumber.safeParse(row.vat.replace(/\s/g, '')).success ? row.vat.replace(/\s/g, '') : false
    if (vat === false) findings.push(flag('vat_invalid', `VAT number "${row.vat}" is not 15 digits in the Saudi shape; left empty.`, `الرقم الضريبي «${row.vat}» ليس بصيغة الـ15 رقماً السعودية؛ يُترك فارغاً.`))
    const cr = row.companyRegistry === '' ? null : crNumber.safeParse(row.companyRegistry.replace(/\s/g, '')).success ? row.companyRegistry.replace(/\s/g, '') : false
    if (cr === false) findings.push(flag('cr_invalid', `Commercial registration "${row.companyRegistry}" is not 10 digits; left empty.`, `السجل التجاري «${row.companyRegistry}» ليس من 10 أرقام؛ يُترك فارغاً.`))
    const postalCode = row.zip === '' ? null : /^\d{5}$/.test(row.zip) ? row.zip : false
    if (postalCode === false) findings.push(flag('zip_invalid', `Postal code "${row.zip}" is not 5 digits; left empty.`, `الرمز البريدي «${row.zip}» ليس من 5 أرقام؛ يُترك فارغاً.`))
    const email = row.email === '' ? null : emailSchema.safeParse(row.email).success ? row.email : false
    if (email === false) findings.push(flag('email_invalid', `E-mail "${row.email}" is not an address; left empty.`, `البريد «${row.email}» ليس عنواناً صالحاً؛ يُترك فارغاً.`))
    const lang = odooLanguage(row.language)
    if (row.language !== '' && lang === null) findings.push(flag('lang_unmapped', `Language "${row.language}" is neither Arabic nor English; left empty.`, `اللغة «${row.language}» ليست العربية ولا الإنجليزية؛ تُترك فارغة.`))

    const banks = row.bankAccount.split(/[;\n]/).map((b) => b.trim()).filter((b) => b !== '')
    const firstBank = banks[0] ?? ''
    const iban = firstBank === '' ? null : (odooIban(firstBank) ?? false)
    if (iban === false) findings.push(flag('iban_invalid', `Bank account "${firstBank}" is not a Saudi IBAN with valid check digits; left empty.`, `الحساب البنكي «${firstBank}» ليس آيبان سعودياً بأرقام تحقق صحيحة؛ يُترك فارغاً.`))
    if (banks.length > 1) findings.push({ kind: 'extra_bank_account', action: 'skip', message: { en: 'Only one IBAN is stored per partner; the others are not imported.', ar: 'يُحفظ آيبان واحد لكل شريك؛ لا تُستورد البقية.' } })
    if (row.tags.length > 0) findings.push(flag('tags_not_stored', `Tags (${row.tags.join(', ')}) are not stored: there is no partner tag list yet.`, `الوسوم (${row.tags.join('، ')}) غير محفوظة: لا توجد قائمة وسوم للشركاء بعد.`))

    const customerTermId = row.customerTerm === '' ? null : (termByName.get(norm(row.customerTerm)) ?? false)
    if (customerTermId === false) findings.push(flag('term_unmatched', `Payment term "${row.customerTerm}" matches no payment term by name; left empty.`, `شرط الدفع «${row.customerTerm}» لا يطابق أي شرط دفع بالاسم؛ يُترك فارغاً.`))
    const vendorTermId = row.vendorTerm === '' ? null : (termByName.get(norm(row.vendorTerm)) ?? false)
    if (vendorTermId === false) findings.push(flag('term_unmatched', `Vendor payment term "${row.vendorTerm}" matches no payment term by name; left empty.`, `شرط دفع المورد «${row.vendorTerm}» لا يطابق أي شرط دفع بالاسم؛ يُترك فارغاً.`))

    const account = (cell: string, accountType: string, label: { en: string; ar: string }) => {
      const code = accountCodeOf(cell)
      if (code === '') return null
      const found = accountByCode.get(code)
      if (found && found.accountType === accountType) return found.id
      findings.push(flag('account_unmatched', `${label.en} account "${code}" is not a live ${accountType} account in the chart; left empty.`, `حساب ${label.ar} «${code}» ليس حساباً قائماً من نوع ${accountType} في دليل الحسابات؛ يُترك فارغاً.`))
      return false
    }
    const receivableId = account(row.receivableCode, 'asset_receivable', { en: 'Receivable', ar: 'الذمم المدينة' })
    const payableId = account(row.payableCode, 'liability_payable', { en: 'Payable', ar: 'الذمم الدائنة' })

    const { buildingNumber, street } = splitOdooStreet(row.street)
    const phone = row.phone !== '' ? row.phone : row.mobile
    const wantsCustomer = row.customerRank > 0
    const wantsVendor = row.supplierRank > 0

    /* ── matching ── */
    let match: PartnerRecord | undefined
    if (row.externalId) {
      match = byId.get(externalIds.byXml.get(row.externalId) ?? '') ?? byColumn.get(row.externalId)
    }
    const eligible = (p: PartnerRecord) => {
      const own = odooIdOf(p)
      /* A row without an Odoo id may match any partner; a row with one only
       * matches a partner that has none yet or carries the same one. */
      return row.externalId === null || own === null || own === row.externalId
    }
    if (!match && typeof vat === 'string') match = (byVat.get(vat) ?? []).find((p) => eligible(p) && !claimed.has(p.id))
    if (!match) match = (byNamePhone.get(`${norm(row.name)}|${phoneMatchKey(phone)}`) ?? []).find((p) => eligible(p) && !claimed.has(p.id))
    if (match && claimed.has(match.id)) match = undefined

    const values = {
      isCompany: row.isCompany,
      vatNumber: typeof vat === 'string' ? vat : undefined,
      crNumber: typeof cr === 'string' ? cr : undefined,
      buildingNumber: buildingNumber ?? undefined,
      street: street ?? undefined,
      district: row.street2 === '' ? undefined : row.street2,
      city: row.city === '' ? undefined : row.city,
      postalCode: typeof postalCode === 'string' ? postalCode : undefined,
      lang: lang ?? undefined,
      receivableAccountId: typeof receivableId === 'string' ? receivableId : undefined,
      payableAccountId: typeof payableId === 'string' ? payableId : undefined,
      paymentTermId: typeof customerTermId === 'string' ? customerTermId : undefined,
      supplierPaymentTermId: typeof vendorTermId === 'string' ? vendorTermId : undefined,
      iban: typeof iban === 'string' ? iban : undefined,
    }

    if (!match) {
      const kind = wantsCustomer && wantsVendor ? 'both' : wantsVendor ? 'vendor' : 'customer'
      const id = ulid()
      const record = {
        id,
        orgId,
        branchId: null,
        kind,
        name: row.name,
        phone: phone === '' ? null : phone,
        email: typeof email === 'string' ? email : null,
        customerKind: row.isCompany ? 'corporate' : 'individual',
        customerRank: wantsCustomer ? row.customerRank : 0,
        supplierRank: wantsVendor ? row.supplierRank : 0,
        odooExternalId: row.externalId,
        active: true,
        ...Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)),
      }
      const created = { ...(record as unknown as PartnerRecord), deletedAt: null, customerId: null, supplierId: null }
      records.push(created)
      addLookup(created)
      claimed.add(id)
      planned.push({ row, bucket: 'created', findings, write: { kind: 'insert', id, values: record }, externalFor: row.externalId ? id : null })
      continue
    }

    claimed.add(match.id)
    const mirrored = Boolean(match.customerId || match.supplierId)
    if (mirrored) {
      findings.push({
        kind: 'mirror_kept',
        action: 'keep',
        message: {
          en: 'This partner mirrors a customer or supplier; its name, phone and e-mail are kept as they are.',
          ar: 'هذا الشريك مرآة لعميل أو مورد؛ يبقى اسمه وهاتفه وبريده كما هي.',
        },
      })
    }
    const nextCustomer = match.kind !== 'vendor' || wantsCustomer
    const nextVendor = match.kind !== 'customer' || wantsVendor
    const wanted: Record<string, unknown> = {
      ...Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)),
      kind: nextCustomer && nextVendor ? 'both' : nextVendor ? 'vendor' : 'customer',
      customerRank: Math.max(match.customerRank, wantsCustomer ? row.customerRank : 0),
      supplierRank: Math.max(match.supplierRank, wantsVendor ? row.supplierRank : 0),
      odooExternalId: row.externalId ?? match.odooExternalId,
    }
    if (!mirrored) {
      wanted.name = row.name
      if (phone !== '') wanted.phone = phone
      if (typeof email === 'string') wanted.email = email
    }
    const patch = Object.fromEntries(
      Object.entries(wanted).filter(([key, value]) => ((match as unknown as Record<string, unknown>)[key] ?? null) !== (value ?? null)),
    )
    const changed = Object.keys(patch).length > 0
    planned.push({
      row,
      bucket: changed ? 'updated' : 'unchanged',
      findings,
      write: changed ? { kind: 'update', id: match.id, before: match, patch } : null,
      externalFor: row.externalId ? match.id : null,
    })
  }

  /* ── the result ── */
  const count = (bucket: Planned['bucket']) => planned.filter((p) => p.bucket === bucket).length
  const findingsOut: OdooImportFinding[] = planned
    .flatMap((p) => p.findings.map((draft) => makeOdooFinding(p.row.line, p.row.name, draft)))
    .sort((a, b) => a.line - b.line)
  errors.sort((a, b) => a.line - b.line)
  const result: OdooImportResult = {
    entity: 'odoo-partners',
    dryRun,
    commitAvailable: env().ODOO_IMPORT_ENABLED,
    rows: file.rows.length,
    created: count('created'),
    groupsCreated: 0,
    updated: count('updated'),
    unchanged: count('unchanged'),
    skipped: count('skipped'),
    archived: 0,
    typeCounts: [],
    findings: findingsOut,
    errors,
  }
  if (dryRun || errors.length > 0) return result

  for (const item of planned) {
    const write = item.write
    if (write?.kind === 'insert') {
      const { id, orgId: _org, branchId: _branch, ...rest } = write.values
      await tx.insert(partners).values({ id, orgId, branchId: null, ...rest, createdBy: principal.userId, updatedBy: principal.userId } as never)
      await auditImported(tx, principal, meta, 'create', 'partner', write.id, null, write.values)
    } else if (write?.kind === 'update') {
      await tx
        .update(partners)
        .set({ ...write.patch, updatedBy: principal.userId, updatedAt: new Date() } as never)
        .where(and(eq(partners.orgId, orgId), eq(partners.id, write.id)))
      await auditImported(tx, principal, meta, 'update', 'partner', write.id, write.before, write.patch)
    }
    if (item.externalFor && item.row.externalId) {
      await ensureExternalId(tx, principal, externalIds, 'res.partner', item.row.externalId, item.externalFor)
    }
  }
  return result
}
