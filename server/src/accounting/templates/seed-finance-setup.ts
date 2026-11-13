/** Opens an organization's books from the Saudi garage template (finance F1-02).
 *
 *  Runs inside the caller's transaction and never opens one: at sign-up that is
 *  the authentication plane (`register()`), in the backfill it is a transaction
 *  whose `app.org_id` is already set. Either way RLS is what keeps every row
 *  inside `orgId`; this function only has to name it.
 *
 *  Idempotent. A group is skipped when the organization already has a live one
 *  with the same prefix range, an account when it already has that code (a
 *  soft-deleted or archived one included — someone retired it on purpose, and
 *  the `(org_id, code)` unique index would refuse a second row anyway). An
 *  organization's own 1100 is therefore never renamed or duplicated.
 *
 *  Finance F1-03 adds the journals and the default-account settings row:
 *  a journal is skipped when its code is taken (and a branch's cash journal
 *  when that branch already has one), and an existing settings row only has
 *  its NULL roles filled — a role an accountant mapped elsewhere keeps their
 *  choice. A role whose template account is missing or archived stays NULL.
 *
 *  Finance F1-05 adds the template's payment terms, skipped by name.
 *
 *  Finance F1-06 adds the template's taxes and VAT-return grids, skipped by
 *  code (a tax an accountant edited keeps their edit).
 *
 *  Finance F1-07 adds the template's payment method lines, organization-level,
 *  skipped by journal + method + direction (a line an accountant edited or
 *  archived keeps its state).
 *
 *  Concurrent seeds of one organization — two first postings racing through
 *  `resolveAccounts` — are serialised by a transaction-scoped advisory lock on
 *  the organization, so the second sees the first's rows and inserts nothing.
 */
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  ACCOUNT_ROLE_VALUES,
  accountClassOf,
  accountRoleSettingKey,
  narrowestCoveringGroup,
  type FinanceSeedResult,
} from '@salis/contract'
import {
  accountGroups,
  accountJournals,
  branches,
  accountTaxGrids,
  accountTaxes,
  chartOfAccounts,
  companyAccountingSettings,
  paymentMethodLines,
  paymentTerms,
  taxGrids,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import {
  SA_GARAGE_ACCOUNTS,
  SA_GARAGE_GROUPS,
  SA_GARAGE_JOURNALS,
  SA_GARAGE_PAYMENT_METHOD_LINES,
  SA_GARAGE_PAYMENT_TERMS,
  SA_GARAGE_ROLE_ACCOUNTS,
  SA_GARAGE_TAXES,
  SA_GARAGE_TAX_GRIDS,
} from './sa-garage'

/** Serialises every seed of one organization inside the caller's transaction. */
async function lockOrgSetup(tx: Tx, orgId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'finance-setup:' + orgId}, 0))`)
}

/** Live, non-archived accounts of the organization by code. */
async function postableAccountIds(tx: Tx, orgId: string): Promise<Map<string, string>> {
  const rows = await tx
    .select({ id: chartOfAccounts.id, code: chartOfAccounts.code })
    .from(chartOfAccounts)
    .where(
      and(eq(chartOfAccounts.orgId, orgId), isNull(chartOfAccounts.deletedAt), eq(chartOfAccounts.deprecated, false)),
    )
  return new Map(rows.map((r) => [r.code, r.id]))
}

/** The template's journals (Odoo `account.journal`): the cash journal once per
 *  live branch, the main branch first (`CSH1`, then `CSH2` …, the next code
 *  not yet taken), the rest once per organization. A template journal that
 *  already exists with no default account gets the template's, once that
 *  account exists. Returns the number of journals created. */
export async function seedTemplateJournals(tx: Tx, input: { orgId: string; userId: string | null }): Promise<number> {
  const { orgId, userId } = input
  await lockOrgSetup(tx, orgId)
  const accountIds = await postableAccountIds(tx, orgId)
  const existing = await tx
    .select({
      id: accountJournals.id,
      code: accountJournals.code,
      type: accountJournals.type,
      branchId: accountJournals.branchId,
      defaultAccountId: accountJournals.defaultAccountId,
    })
    .from(accountJournals)
    .where(and(eq(accountJournals.orgId, orgId), isNull(accountJournals.deletedAt)))
  const takenCodes = new Set(existing.map((j) => j.code))
  /* A branch-narrowed caller (a branch manager's first posting seeding on
   * demand) can neither see nor write another branch's cash journal — RLS's
   * `r_branch` WITH CHECK refuses the insert — so it opens only its own
   * branch's; the backfill and sign-up (org-wide scopes) open every branch's. */
  const [context] = (await tx.execute(
    sql`select app_scope() as scope, app_branch() as branch`,
  )) as unknown as { scope: string | null; branch: string | null }[]
  const narrowed = ['branch', 'own', 'self', 'assigned', 'external'].includes(context?.scope ?? '')
  const branchRows = (
    await tx
      .select({ id: branches.id })
      .from(branches)
      .where(and(eq(branches.orgId, orgId), isNull(branches.deletedAt)))
      .orderBy(desc(branches.isMain), asc(branches.createdAt), asc(branches.id))
  ).filter((b) => !narrowed || b.id === context?.branch)

  const fresh: (typeof accountJournals.$inferInsert)[] = []
  for (const j of SA_GARAGE_JOURNALS) {
    const defaultAccountId = j.defaultAccountCode ? (accountIds.get(j.defaultAccountCode) ?? null) : null
    const base = { orgId, name: j.name, nameAr: j.nameAr, type: j.type, defaultAccountId, createdBy: userId, updatedBy: userId }
    if (!j.perBranch) {
      if (!takenCodes.has(j.code)) {
        takenCodes.add(j.code)
        fresh.push({ id: ulid(), ...base, code: j.code, branchId: null })
      }
      continue
    }
    const stem = j.code.replace(/\d+$/, '')
    let n = 1
    for (const branch of branchRows) {
      if (existing.some((e) => e.type === j.type && e.branchId === branch.id)) continue
      while (takenCodes.has(`${stem}${n}`)) n += 1
      const code = `${stem}${n}`
      takenCodes.add(code)
      fresh.push({ id: ulid(), ...base, code, branchId: branch.id })
    }
  }
  /* DO NOTHING on a taken code: a branch-scoped caller cannot see another
   * branch's cash journal, so its `takenCodes` may miss one; the unique index
   * still sees it, and that branch simply gets no journal from this run. */
  const created =
    fresh.length > 0
      ? await tx.insert(accountJournals).values(fresh).onConflictDoNothing().returning({ id: accountJournals.id })
      : []

  /* Fill-only: a template journal still waiting for its default account. */
  for (const j of SA_GARAGE_JOURNALS) {
    if (!j.defaultAccountCode) continue
    const accountId = accountIds.get(j.defaultAccountCode)
    if (!accountId) continue
    for (const e of existing) {
      const matches = j.perBranch ? e.type === j.type && e.branchId !== null : e.code === j.code
      if (!matches || e.defaultAccountId) continue
      await tx
        .update(accountJournals)
        .set({ defaultAccountId: accountId, updatedBy: userId })
        .where(eq(accountJournals.id, e.id))
    }
  }
  return created.length
}

/** The organization's default-account row, created from the template or, if
 *  it exists, with only its NULL roles filled. Returns the roles mapped. */
export async function seedAccountingSettings(tx: Tx, input: { orgId: string; userId: string | null }): Promise<number> {
  const { orgId, userId } = input
  await lockOrgSetup(tx, orgId)
  const accountIds = await postableAccountIds(tx, orgId)
  const [current] = await tx
    .select()
    .from(companyAccountingSettings)
    .where(eq(companyAccountingSettings.orgId, orgId))
    .limit(1)
  const fill: Partial<typeof companyAccountingSettings.$inferInsert> = {}
  let mapped = 0
  for (const role of ACCOUNT_ROLE_VALUES) {
    const key = accountRoleSettingKey(role)
    if (current && current[key]) continue
    const accountId = accountIds.get(SA_GARAGE_ROLE_ACCOUNTS[role])
    if (!accountId) continue
    fill[key] = accountId
    mapped += 1
  }
  if (!current) {
    await tx.insert(companyAccountingSettings).values({
      id: ulid(),
      orgId,
      branchId: null,
      ...fill,
      createdBy: userId,
      updatedBy: userId,
    })
  } else if (mapped > 0) {
    await tx
      .update(companyAccountingSettings)
      .set({ ...fill, updatedBy: userId })
      .where(eq(companyAccountingSettings.id, current.id))
  }
  return mapped
}

/** The template's payment terms (Odoo `account.payment.term`, finance F1-05):
 *  each one balance line due `netDays` after the invoice date, at the month's
 *  end when `endOfMonth`. A term is skipped when the organization already has
 *  a live term of that name — one it renamed keeps its own. Returns the number
 *  created. */
export async function seedPaymentTerms(tx: Tx, input: { orgId: string; userId: string | null }): Promise<number> {
  const { orgId, userId } = input
  await lockOrgSetup(tx, orgId)
  const taken = new Set(
    (
      await tx
        .select({ name: paymentTerms.name })
        .from(paymentTerms)
        .where(and(eq(paymentTerms.orgId, orgId), isNull(paymentTerms.deletedAt)))
    ).map((t) => t.name),
  )
  const fresh = SA_GARAGE_PAYMENT_TERMS.filter((t) => !taken.has(t.name)).map((t) => ({
    id: ulid(),
    orgId,
    branchId: null,
    name: t.name,
    nameAr: t.nameAr,
    lines: [{ valueType: 'balance', days: t.netDays, endOfMonth: t.endOfMonth }],
    createdBy: userId,
    updatedBy: userId,
  }))
  if (fresh.length === 0) return 0
  const created = await tx.insert(paymentTerms).values(fresh).onConflictDoNothing().returning({ id: paymentTerms.id })
  return created.length
}

/** The template's taxes (Odoo `account.tax`, finance F1-06) and the VAT-return
 *  grids they report into. A tax is skipped when the organization already has a
 *  live one of that code; its `accountCode` resolves to the organization's
 *  account (an archived or missing account leaves `account_id` NULL, counted in
 *  `withoutAccount`). Grids and the tax↔grid rows are created by code too, so a
 *  re-run completes a half-seeded organization. */
export async function seedTemplateTaxes(
  tx: Tx,
  input: { orgId: string; userId: string | null },
): Promise<{ created: number; withoutAccount: number }> {
  const { orgId, userId } = input
  await lockOrgSetup(tx, orgId)
  const accountIds = await postableAccountIds(tx, orgId)

  const gridRows = await tx
    .select({ id: taxGrids.id, code: taxGrids.code })
    .from(taxGrids)
    .where(and(eq(taxGrids.orgId, orgId), isNull(taxGrids.deletedAt)))
  const gridIdByCode = new Map(gridRows.map((g) => [g.code, g.id]))
  const freshGrids = SA_GARAGE_TAX_GRIDS.filter((g) => !gridIdByCode.has(g.code)).map((g) => {
    const id = ulid()
    gridIdByCode.set(g.code, id)
    return {
      id,
      orgId,
      branchId: null,
      code: g.code,
      name: g.name,
      nameAr: g.nameAr,
      kind: g.kind,
      sign: g.sign,
      createdBy: userId,
      updatedBy: userId,
    }
  })
  if (freshGrids.length > 0) await tx.insert(taxGrids).values(freshGrids)

  const taxRows = await tx
    .select({ id: accountTaxes.id, code: accountTaxes.code })
    .from(accountTaxes)
    .where(and(eq(accountTaxes.orgId, orgId), isNull(accountTaxes.deletedAt)))
  const taxIdByCode = new Map(taxRows.map((t) => [t.code, t.id]))
  let withoutAccount = 0
  const freshTaxes: (typeof accountTaxes.$inferInsert)[] = []
  SA_GARAGE_TAXES.forEach((t, index) => {
    if (taxIdByCode.has(t.code)) return
    const id = ulid()
    taxIdByCode.set(t.code, id)
    const accountId = t.accountCode ? (accountIds.get(t.accountCode) ?? null) : null
    if (t.accountCode && !accountId) withoutAccount += 1
    freshTaxes.push({
      id,
      orgId,
      branchId: null,
      code: t.code,
      name: t.name,
      nameAr: t.nameAr,
      typeTaxUse: t.use,
      amountType: 'percent',
      amountBps: t.rateBasisPoints,
      treatment: t.treatment,
      accountId,
      refundAccountId: null,
      sequence: index,
      createdBy: userId,
      updatedBy: userId,
    })
  })
  if (freshTaxes.length > 0) await tx.insert(accountTaxes).values(freshTaxes)

  const links = SA_GARAGE_TAXES.flatMap((t) =>
    t.grids.flatMap((g) => {
      const taxId = taxIdByCode.get(t.code)
      const gridId = gridIdByCode.get(g.gridCode)
      return taxId && gridId
        ? [
            {
              id: ulid(),
              orgId,
              branchId: null,
              taxId,
              gridId,
              appliesTo: g.appliesTo,
              kind: g.kind,
              createdBy: userId,
              updatedBy: userId,
            },
          ]
        : []
    }),
  )
  if (links.length > 0) await tx.insert(accountTaxGrids).values(links).onConflictDoNothing()
  return { created: freshTaxes.length, withoutAccount }
}

/** The template's payment method lines (Odoo `account.payment.method.line`,
 *  finance F1-07), organization-level (`branch_id` NULL). A line of a
 *  per-branch template journal (the cash box) opens on every live journal of
 *  that type the caller can see; the others on the journal of that code. An
 *  immediate line lands on the journal's own default account; the rest leave
 *  `payment_account_id` NULL (the outstanding account of their direction).
 *  Skipped by journal + method + direction when a live organization-level line
 *  exists — archived (`active = false`) included, so an accountant's choice
 *  stands. Returns the number created. */
export async function seedPaymentMethodLines(tx: Tx, input: { orgId: string; userId: string | null }): Promise<number> {
  const { orgId, userId } = input
  await lockOrgSetup(tx, orgId)
  const journals = await tx
    .select({
      id: accountJournals.id,
      code: accountJournals.code,
      type: accountJournals.type,
      branchId: accountJournals.branchId,
      defaultAccountId: accountJournals.defaultAccountId,
    })
    .from(accountJournals)
    .where(and(eq(accountJournals.orgId, orgId), isNull(accountJournals.deletedAt)))
  const existing = await tx
    .select({
      journalId: paymentMethodLines.journalId,
      methodCode: paymentMethodLines.methodCode,
      paymentType: paymentMethodLines.paymentType,
    })
    .from(paymentMethodLines)
    .where(
      and(eq(paymentMethodLines.orgId, orgId), isNull(paymentMethodLines.deletedAt), isNull(paymentMethodLines.branchId)),
    )
  const taken = new Set(existing.map((l) => `${l.journalId}|${l.methodCode}|${l.paymentType}`))
  const templateJournal = new Map(SA_GARAGE_JOURNALS.map((j) => [j.code, j]))
  const fresh: (typeof paymentMethodLines.$inferInsert)[] = []
  SA_GARAGE_PAYMENT_METHOD_LINES.forEach((line, index) => {
    const template = templateJournal.get(line.journalCode)
    const targets = template?.perBranch
      ? journals.filter((j) => j.type === template.type && j.branchId !== null)
      : journals.filter((j) => j.code === line.journalCode)
    for (const journal of targets) {
      const key = `${journal.id}|${line.methodCode}|${line.paymentType}`
      if (taken.has(key)) continue
      taken.add(key)
      fresh.push({
        id: ulid(),
        orgId,
        branchId: null,
        journalId: journal.id,
        methodCode: line.methodCode,
        paymentType: line.paymentType,
        name: line.name,
        nameAr: line.nameAr,
        paymentAccountId: line.immediate ? journal.defaultAccountId : null,
        sequence: (index + 1) * 10,
        createdBy: userId,
        updatedBy: userId,
      })
    }
  })
  if (fresh.length === 0) return 0
  const created = await tx
    .insert(paymentMethodLines)
    .values(fresh)
    .onConflictDoNothing()
    .returning({ id: paymentMethodLines.id })
  return created.length
}

export async function seedFinanceSetup(
  tx: Tx,
  input: { orgId: string; userId: string | null },
): Promise<FinanceSeedResult> {
  const { orgId, userId } = input
  await lockOrgSetup(tx, orgId)

  const existingGroups = await tx
    .select({
      id: accountGroups.id,
      codePrefixStart: accountGroups.codePrefixStart,
      codePrefixEnd: accountGroups.codePrefixEnd,
    })
    .from(accountGroups)
    .where(and(eq(accountGroups.orgId, orgId), isNull(accountGroups.deletedAt)))
  const groupIdByRange = new Map(existingGroups.map((g) => [`${g.codePrefixStart}|${g.codePrefixEnd}`, g.id]))
  const groupIdByKey = new Map<string, string>()
  for (const g of SA_GARAGE_GROUPS) {
    const known = groupIdByRange.get(`${g.codePrefixStart}|${g.codePrefixEnd}`)
    if (known) groupIdByKey.set(g.key, known)
  }

  const newGroups: (typeof accountGroups.$inferInsert)[] = []
  for (const g of SA_GARAGE_GROUPS) {
    if (groupIdByKey.has(g.key)) continue
    const id = ulid()
    groupIdByKey.set(g.key, id)
    newGroups.push({
      id,
      orgId,
      branchId: null,
      codePrefixStart: g.codePrefixStart,
      codePrefixEnd: g.codePrefixEnd,
      name: g.name,
      nameAr: g.nameAr,
      parentId: g.parentKey ? (groupIdByKey.get(g.parentKey) ?? null) : null,
      createdBy: userId,
      updatedBy: userId,
    })
  }
  if (newGroups.length > 0) await tx.insert(accountGroups).values(newGroups)

  /* Placement uses every live group the organization has — its own as well as
   * the template's — by the same rule the account writer applies. */
  const liveGroups = await tx
    .select({
      id: accountGroups.id,
      codePrefixStart: accountGroups.codePrefixStart,
      codePrefixEnd: accountGroups.codePrefixEnd,
    })
    .from(accountGroups)
    .where(and(eq(accountGroups.orgId, orgId), isNull(accountGroups.deletedAt)))

  const existingCodes = new Set(
    (await tx.select({ code: chartOfAccounts.code }).from(chartOfAccounts).where(eq(chartOfAccounts.orgId, orgId))).map(
      (a) => a.code,
    ),
  )
  const missing = SA_GARAGE_ACCOUNTS.filter((a) => !existingCodes.has(a.code))
  if (missing.length > 0) {
    await tx.insert(chartOfAccounts).values(
      missing.map((a) => ({
        id: ulid(),
        orgId,
        branchId: null,
        code: a.code,
        name: a.name,
        nameAr: a.nameAr,
        /* The 0147 trigger derives `type` from `accountType` again; naming it
         * here keeps the insert valid on its own. */
        type: accountClassOf(a.accountType),
        accountType: a.accountType,
        reconcile: a.reconcile,
        groupId: narrowestCoveringGroup(liveGroups, a.code)?.id ?? null,
        balanceHalalas: 0,
        childrenCount: 0,
        parentId: null,
        createdBy: userId,
        updatedBy: userId,
      })),
    )
  }
  const journalsCreated = await seedTemplateJournals(tx, { orgId, userId })
  const rolesMapped = await seedAccountingSettings(tx, { orgId, userId })
  const paymentTermsCreated = await seedPaymentTerms(tx, { orgId, userId })
  const taxes = await seedTemplateTaxes(tx, { orgId, userId })
  const methodLinesCreated = await seedPaymentMethodLines(tx, { orgId, userId })
  return {
    groupsCreated: newGroups.length,
    accountsCreated: missing.length,
    journalsCreated,
    rolesMapped,
    paymentTermsCreated,
    taxesCreated: taxes.created,
    taxesWithoutAccount: taxes.withoutAccount,
    methodLinesCreated,
  }
}
