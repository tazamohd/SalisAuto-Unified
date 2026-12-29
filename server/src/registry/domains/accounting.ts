/** Accounting: the chart, groups, journals, journal entries, terms, taxes, partners, expenses, bank statements and saved reports.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import { LEGACY_JOURNAL_LABEL, moveStateOfStatus } from '@salis/contract'
import { and, inArray, isNull } from 'drizzle-orm'
import * as s from '../../db/schema'
import { count, dateUS, meta, sarString } from '../../present'
import { partnersByAnyId, partnerOfRow } from '../derive'
import { maySetBankAlone } from '../../security/partner-bank'
import { define, type CollectionDef } from '../types'

export const ACCOUNTING_COLLECTIONS: readonly CollectionDef[] = [
  /* ------------------------------------------------------------ accounting */
  define({
    key: 'chartOfAccounts',
    path: 'accounting/coa',
    table: s.chartOfAccounts,
    module: 'accounting',
    entity: 'account',
    search: ['code', 'name', 'nameAr'],
    sortable: ['code', 'name', 'balanceHalalas'],
    filterable: ['type', 'parentId', 'accountType', 'groupId', 'deprecated'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    /* Finance F1-01: an accountant adds, edits and archives accounts here.
     * `type` is derived from `accountType` (the 0147 trigger), and the balance
     * moves only by posting — neither is in `accountCreate`. Deleting an
     * account the ledger has used is refused by its writer. */
    writable: true,
    deletable: true,
    present: (row) => ({
      ...meta(row),
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? '',
      type: row.type,
      accountType: row.accountType,
      reconcile: row.reconcile,
      deprecated: row.deprecated,
      currency: row.currency ?? '',
      note: row.note ?? '',
      groupId: row.groupId,
      parentId: row.parentId,
      odooExternalId: row.odooExternalId ?? '',
      balance: sarString(row.balanceHalalas),
      balanceHalalas: count(row.balanceHalalas),
      children: count(row.childrenCount),
    }),
  }),

  define({
    /* Odoo's `account.group` (finance F1-01, `drizzle/0147`): headings over
     * ranges of account codes. Org-level; the writer pins `branchId` null. */
    key: 'accountGroups',
    path: 'accounting/account-groups',
    table: s.accountGroups,
    module: 'accounting',
    entity: 'account_group',
    search: ['name', 'nameAr', 'codePrefixStart'],
    sortable: ['codePrefixStart', 'name'],
    filterable: ['parentId'],
    defaultSort: { column: 'codePrefixStart', dir: 'asc' },
    writable: true,
    deletable: true,
    present: (row) => ({
      ...meta(row),
      codePrefixStart: row.codePrefixStart,
      codePrefixEnd: row.codePrefixEnd,
      name: row.name,
      nameAr: row.nameAr ?? '',
      parentId: row.parentId,
      odooExternalId: row.odooExternalId ?? '',
    }),
  }),

  define({
    /* Odoo's `account.journal` (finance F1-03, `drizzle/0149`). Org-level but
     * for cash journals, which may belong to a branch; `r_branch` shows a
     * branch the organization's journals and its own cash journal. Retired
     * with `active`, never deleted: entries and their numbers name it. */
    key: 'accountJournals',
    path: 'accounting/journals',
    table: s.accountJournals,
    module: 'accounting',
    entity: 'account_journal',
    search: ['code', 'name', 'nameAr'],
    sortable: ['code', 'name', 'type'],
    filterable: ['type', 'active', 'branchId'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    deletable: false,
    present: (row) => ({
      ...meta(row),
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? '',
      type: row.type,
      defaultAccountId: row.defaultAccountId,
      suspenseAccountId: row.suspenseAccountId,
      profitAccountId: row.profitAccountId,
      lossAccountId: row.lossAccountId,
      branchId: row.branchId,
      cashBranchId: row.type === 'cash' ? row.branchId : null,
      active: row.active,
      odooExternalId: row.odooExternalId ?? '',
    }),
  }),

  define({
    key: 'journalEntries',
    path: 'accounting/journal-entries',
    table: s.journalEntries,
    module: 'accounting',
    entity: 'journal_entry',
    search: ['code', 'ref', 'narration'],
    /* The ledger's search reaches the lines an entry posted to and the
     * accounts those lines hit — "Accounts Payable" and "2000" are how a
     * bookkeeper remembers a posting, and neither word is on the header. The
     * lines are read through an `exists` correlated on the entry's id, so they
     * are read under the entry's own row-level security.
     *
     * The facets this answers are named in the contract
     * (`journalSearchFacet`: code, reference, narration, accountCode,
     * accountName, lineNarration) and `server/tests/journal-entry-search.test.ts`
     * proves each one is reachable. */
    searchRelations: [
      {
        table: s.journalLines,
        foreignKey: 'journalEntryId',
        columns: ['accountCode', 'narration'],
        join: {
          table: s.chartOfAccounts,
          foreignKey: 'accountId',
          columns: ['name'],
        },
      },
    ],
    sortable: ['code', 'entryDate', 'debitHalalas', 'status'],
    filterable: ['status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    /* Finance F1-04: the payment state and residual live in the entry's
     * mutable twin (`journal_entry_payment_state`), not on the frozen row. One
     * query per page; an entry with no twin (a plain entry, or any posted
     * before 0150) simply has no payment state. */
    augment: async (tx, rows) => {
      const ids = rows.map((row) => String(row.id))
      if (ids.length === 0) return rows
      const twins = await tx
        .select({
          id: s.journalEntryPaymentState.journalEntryId,
          paymentState: s.journalEntryPaymentState.paymentState,
          residual: s.journalEntryPaymentState.amountResidualHalalas,
        })
        .from(s.journalEntryPaymentState)
        .where(inArray(s.journalEntryPaymentState.journalEntryId, ids))
      const byId = new Map(twins.map((twin) => [twin.id, twin]))
      /* `reversed_entry_id` is set on the mirror, never on the entry it undoes,
       * so whether a row has been reversed is asked of the entries naming it.
       * The same question `ledger.repository.ts` `findMirrorOf` asks before it
       * lets one be reversed. */
      const mirrors = await tx
        .select({ originalId: s.journalEntries.reversedEntryId })
        .from(s.journalEntries)
        .where(and(inArray(s.journalEntries.reversedEntryId, ids), isNull(s.journalEntries.deletedAt)))
      const reversed = new Set(mirrors.map((mirror) => mirror.originalId))
      /* Finance F1-05: the partner, by its own id (postings from F1-05 on) or
       * by the customer / supplier id F1-04 stored (resolved through the
       * partner's back-reference; 0106 forbids rewriting those rows). */
      const partnerKeys = [...new Set(rows.flatMap((row) => (row.partnerId ? [String(row.partnerId)] : [])))]
      const partnerByKey = await partnersByAnyId(tx, partnerKeys)
      return rows.map((row) => ({
        ...row,
        twin: byId.get(String(row.id)) ?? null,
        reversed: reversed.has(String(row.id)),
        partner: row.partnerId ? (partnerByKey.get(String(row.partnerId)) ?? null) : null,
      }))
    },
    present: (row) => ({
      ...meta(row),
      id: row.code,
      date: dateUS(row.entryDate),
      ref: row.ref ?? '',
      narration: row.narration ?? '',
      debit: sarString(row.debitHalalas),
      credit: sarString(row.creditHalalas),
      status: row.status,
      /* Finance F1-03: the journal's code, which is the prefix of the
       * entry's own number (`INV/2026/00001`; a journal's code cannot change
       * once it has numbered an entry). An entry posted before journals has
       * no journal and is shown as a legacy entry. */
      journal: row.journalId ? row.code.split('/')[0] : LEGACY_JOURNAL_LABEL.en,
      journalAr: row.journalId ? row.code.split('/')[0] : LEGACY_JOURNAL_LABEL.ar,
      journalId: row.journalId,
      /* Finance F1-04 (Odoo `account.move`). `moveType` of an entry posted
       * before 0150 is the column default `entry`; its `state` is derived from
       * `status`, as the trigger does for new rows. */
      moveType: row.moveType,
      state: row.state ?? moveStateOfStatus(row.status),
      partnerId: row.partnerId,
      /* F1-05: the resolved partner (see `augment`). */
      resolvedPartnerId: partnerOfRow(row)?.id ?? null,
      partnerName: partnerOfRow(row)?.name ?? null,
      partnerNameAr: partnerOfRow(row)?.nameAr ?? null,
      invoiceDate: row.invoiceDate,
      invoiceDateDue: row.invoiceDateDue,
      reversedEntryId: row.reversedEntryId,
      /* What posted the entry, null for one written by hand, and whether it has
       * already been reversed (FI6): a screen offers to reverse only a manual
       * entry with no mirror yet. */
      source: row.source,
      reversed: Boolean((row as typeof row & { reversed?: boolean }).reversed),
      paymentState: (row as typeof row & { twin?: { paymentState: string } | null }).twin?.paymentState ?? null,
      amountResidualHalalas:
        (row as typeof row & { twin?: { residual: number } | null }).twin?.residual ?? null,
    }),
  }),

  /* Odoo's `account.payment.term` (finance F1-05, `drizzle/0151`).
   * Org-level. Deletable only while no partner names it (the writer's
   * `beforeDelete`, 409 in both languages); `active` retires one otherwise. */
  define({
    key: 'paymentTerms',
    path: 'accounting/payment-terms',
    table: s.paymentTerms,
    module: 'accounting',
    entity: 'payment_term',
    search: ['name', 'nameAr'],
    sortable: ['name', 'createdAt'],
    filterable: ['active'],
    defaultSort: { column: 'name', dir: 'asc' },
    writable: true,
    deletable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      nameAr: row.nameAr ?? '',
      lines: row.lines,
      active: row.active,
      odooExternalId: row.odooExternalId ?? '',
    }),
  }),

  /* Odoo's `account.tax` (finance F1-06, `drizzle/0152`). Org-level.
   * Deletable only while no document line or journal line names it (the
   * writer's `beforeDelete`, 409 in both languages); `active` retires one
   * otherwise. `accountCode` / `refundAccountCode` are read-only conveniences
   * so a list needs no second query. */
  define({
    key: 'accountTaxes',
    path: 'accounting/taxes',
    table: s.accountTaxes,
    module: 'accounting',
    entity: 'account_tax',
    search: ['code', 'name', 'nameAr'],
    sortable: ['code', 'name', 'sequence', 'createdAt'],
    filterable: ['active', 'typeTaxUse', 'treatment'],
    defaultSort: { column: 'sequence', dir: 'asc' },
    writable: true,
    deletable: true,
    augment: async (tx, rows) => {
      const ids = [
        ...new Set(rows.flatMap((r) => [r.accountId, r.refundAccountId]).filter((v): v is string => typeof v === 'string')),
      ]
      if (ids.length === 0) return rows
      const accounts = await tx
        .select({ id: s.chartOfAccounts.id, code: s.chartOfAccounts.code })
        .from(s.chartOfAccounts)
        .where(inArray(s.chartOfAccounts.id, ids))
      const codeById = new Map(accounts.map((a) => [a.id, a.code]))
      return rows.map((r) => ({
        ...r,
        accountCode: r.accountId ? (codeById.get(String(r.accountId)) ?? null) : null,
        refundAccountCode: r.refundAccountId ? (codeById.get(String(r.refundAccountId)) ?? null) : null,
      }))
    },
    present: (row) => ({
      ...meta(row),
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? null,
      typeTaxUse: row.typeTaxUse,
      amountType: row.amountType,
      amountBps: count(row.amountBps),
      treatment: row.treatment,
      accountId: row.accountId ?? null,
      accountCode: (row as { accountCode?: string | null }).accountCode ?? null,
      refundAccountId: row.refundAccountId ?? null,
      refundAccountCode: (row as { refundAccountCode?: string | null }).refundAccountCode ?? null,
      priceInclude: row.priceInclude,
      sequence: row.sequence,
      active: row.active,
      odooExternalId: row.odooExternalId ?? null,
    }),
  }),

  /* The boxes of the VAT return (finance F1-06). Read-only. */
  define({
    key: 'taxGrids',
    path: 'accounting/tax-grids',
    table: s.taxGrids,
    module: 'accounting',
    entity: 'tax_grid',
    search: ['code', 'name', 'nameAr'],
    sortable: ['code', 'name', 'createdAt'],
    filterable: ['kind'],
    defaultSort: { column: 'code', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? null,
      kind: row.kind,
      sign: row.sign,
    }),
  }),

  /* Odoo's `res.partner` (finance F1-05, `drizzle/0151`): the one
   * counterparty table, a mirror of each customer and supplier (kept in step
   * by triggers) plus the accounting fields neither carries. Read on
   * `customers:v` or `procurement:v` (the supplier directory's module); a
   * write needs `c` / `e` on the module of each side the partner's kind
   * covers (`WRITERS.partners`), or, for a supplier's bank details alone,
   * `accounting:e` (`maySetBankAlone`). Archived with `active`, never deleted. */
  define({
    key: 'partners',
    path: 'partners',
    table: s.partners,
    module: 'customers',
    alsoModules: ['procurement'],
    mayPatch: maySetBankAlone,
    entity: 'partner',
    search: ['name', 'nameAr', 'ref', 'vatNumber', 'crNumber', 'phone', 'email'],
    sortable: ['name', 'ref', 'kind', 'createdAt'],
    filterable: ['kind', 'active', 'customerKind', 'customerId', 'supplierId', 'isCompany'],
    defaultSort: { column: 'name', dir: 'asc' },
    writable: true,
    deletable: false,
    present: (row) => ({
      ...meta(row),
      kind: row.kind,
      isCompany: row.isCompany,
      name: row.name,
      nameAr: row.nameAr ?? null,
      ref: row.ref ?? null,
      active: row.active,
      odooExternalId: row.odooExternalId ?? null,
      customerId: row.customerId,
      supplierId: row.supplierId,
      vatNumber: row.vatNumber ?? null,
      crNumber: row.crNumber ?? null,
      email: row.email ?? null,
      phone: row.phone ?? null,
      website: row.website ?? null,
      lang: row.lang ?? null,
      buildingNumber: row.buildingNumber ?? null,
      street: row.street ?? null,
      streetAr: row.streetAr ?? null,
      district: row.district ?? null,
      districtAr: row.districtAr ?? null,
      city: row.city ?? null,
      cityAr: row.cityAr ?? null,
      postalCode: row.postalCode ?? null,
      additionalNumber: row.additionalNumber ?? null,
      unitNumber: row.unitNumber ?? null,
      shortAddress: row.shortAddress ?? null,
      customerKind: row.customerKind,
      receivableAccountId: row.receivableAccountId,
      creditLimitHalalas: row.creditLimitHalalas == null ? null : count(row.creditLimitHalalas),
      paymentTermId: row.paymentTermId,
      payableAccountId: row.payableAccountId,
      supplierPaymentTermId: row.supplierPaymentTermId,
      bankName: row.bankName ?? null,
      iban: row.iban ?? null,
      customerRank: row.customerRank,
      supplierRank: row.supplierRank,
    }),
  }),

  define({
    key: 'expenses',
    path: 'accounting/expenses',
    table: s.expenses,
    /* Its own module, as `routes/expenses.ts` gates the lifecycle on (FI11):
     * the list, the row, its history and the export are read under the grant
     * an expense is recorded and approved under, not under the ledger's. */
    module: 'expenses',
    entity: 'expense',
    search: ['code', 'category', 'vendor'],
    sortable: ['code', 'expenseDate', 'amountHalalas', 'status'],
    filterable: ['status', 'category'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      date: dateUS(row.expenseDate),
      category: row.category ?? '',
      vendor: row.vendor ?? '',
      amount: sarString(row.amountHalalas),
      status: row.status,
    }),
  }),

  define({
    /** Bank statement lines (F-028) — the bank side BankReconciliation matches
     *  the recorded receipts against. Gated on `accounting`, the module the
     *  reconciliation surface declares (ReportSuite). Read-only through the
     *  generic router; the reconciling write is `POST /bank-statements/:id/match`
     *  (routes/bank.ts), gated on `accounting:e`. */
    key: 'bankStatements',
    path: 'bank-statements',
    table: s.bankStatements,
    module: 'accounting',
    entity: 'bank_statement',
    search: ['description', 'reference'],
    sortable: ['statementDate', 'amountHalalas', 'createdAt'],
    filterable: ['matched', 'direction'],
    defaultSort: { column: 'statementDate', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      date: dateUS(row.statementDate),
      description: row.description,
      reference: row.reference ?? '',
      account: row.bankAccount ?? '',
      amount: sarString(row.amountHalalas),
      amountHalalas: count(row.amountHalalas),
      direction: row.direction,
      matched: row.matched,
      matchedReceiptId: row.matchedReceiptId,
      /* The other two book-side targets (finance F2-10, `drizzle/0159`). At
       * most one of the three is non-null — the database holds that as
       * `bank_statements_one_book_side_check` — so which one it is *is* the
       * match kind, and `matchKind` is derived here rather than stored: a
       * stored copy could disagree with the columns it describes. */
      matchedAccountPaymentId: row.matchedAccountPaymentId,
      matchedJournalEntryId: row.matchedJournalEntryId,
      matchKind: row.matchedReceiptId
        ? 'receipt'
        : row.matchedAccountPaymentId
          ? 'account_payment'
          : row.matchedJournalEntryId
            ? 'journal_entry'
            : 'none',
    }),
  }),

  define({
    /** Saved report definitions (F-028) so CustomReports can persist a report.
     *  Gated on `accounting`, the module the Custom Reports surface declares;
     *  writable through the generic router, and tenant-scoped by RLS so a user
     *  sees their organization's saved reports. */
    key: 'savedReports',
    path: 'saved-reports',
    table: s.savedReports,
    module: 'accounting',
    entity: 'saved_report',
    search: ['name', 'source'],
    sortable: ['name', 'createdAt'],
    filterable: ['source'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      source: row.source ?? '',
      owner: row.ownerName ?? '',
      definition: row.definition ?? {},
    }),
  }),
]
