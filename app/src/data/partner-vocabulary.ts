import type { PartnerKind, PartnerRole } from '@contract'

/** The partner kinds and roles, named for people.
 *
 *  A restatement of `PARTNER_KIND_META` and `PARTNER_ROLE_META` in
 *  `packages/contract`, kept here for one reason: the contract barrel pulls
 *  zod at runtime, and the shell that needs these names is part of the entry
 *  chunk `check-bundle` holds to a budget. The imports above are type-only and
 *  cost nothing.
 *
 *  The `Record` types make the tables exhaustive — a kind or role added to the
 *  contract fails the typecheck here — and `partner-vocabulary.test.ts`
 *  compares every label with the contract's, so the two cannot drift. */
export const PARTNER_KIND_LABEL: Readonly<Record<PartnerKind, { en: string; ar: string }>> = {
  fleet: { en: 'Fleet or rental company', ar: 'شركة أسطول أو تأجير' },
  supplier: { en: 'Parts supplier', ar: 'مورد قطع' },
  insurer: { en: 'Insurance company', ar: 'شركة تأمين' },
}

export const PARTNER_ROLE_LABEL: Readonly<Record<PartnerRole, { en: string; ar: string }>> = {
  partner_owner: { en: 'Account owner', ar: 'مالك الحساب' },
  ins_reviewer: { en: 'Claims reviewer', ar: 'مراجع مطالبات' },
  ins_surveyor: { en: 'Field surveyor', ar: 'معاين ميداني' },
  ins_finance: { en: 'Finance', ar: 'مالية' },
  ins_manager: { en: 'Claims manager', ar: 'مدير المطالبات' },
  flt_requester: { en: 'Maintenance coordinator', ar: 'منسق صيانة' },
  flt_manager: { en: 'Fleet manager', ar: 'مدير الأسطول' },
  flt_finance: { en: 'Finance manager', ar: 'المدير المالي' },
  flt_driver: { en: 'Driver', ar: 'سائق' },
  sup_manager: { en: 'Supplier manager', ar: 'مدير المورد' },
  sup_sales: { en: 'Sales and quotations', ar: 'مبيعات وعروض أسعار' },
  sup_warehouse: { en: 'Warehouse', ar: 'المستودع' },
  sup_finance: { en: 'Finance', ar: 'مالية' },
  sup_driver: { en: 'Delivery driver', ar: 'سائق توصيل' },
  sup_viewer: { en: 'View only', ar: 'مشاهدة فقط' },
}

/** Document types as the application form lists them. */
export const PARTNER_DOCUMENT_LABEL = {
  commercial_registration: { en: 'Commercial registration', ar: 'السجل التجاري' },
  vat_certificate: { en: 'VAT certificate', ar: 'شهادة الرقم الضريبي' },
  regulator_licence: { en: 'Regulator licence', ar: 'ترخيص الجهة المنظمة' },
  authorization_letter: { en: 'Authorisation letter', ar: 'خطاب تفويض' },
} as const
