# DEF-013 Arabic review sheet / ورقة مراجعة الترجمة العربية

**Defect:** DEF-013, wrong Arabic on user-facing labels. **Status:** fix on main, owner review pending.
**Reviewer:** an Arabic-speaking owner representative (the step `closeWhen` requires).
**Source of truth:** `app/src/data/ar-overrides.ts` (and `app/src/data/generated/ar.ts` for "Decline" before the override). Pinned by `app/src/data/ar-def013.test.ts`.
**Landed:** the original four fixes in Batch 13 V11 (2026-10-05); the four context-wrong labels from the Arabic audit in PR #193.

الغرض: تمكين ممثل المالك الناطق بالعربية من تأكيد صحة كل تغيير أدناه. ضع علامة في العمود الأخير عند الموافقة، أو اكتب الصيغة المقترحة.
Purpose: let the owner representative confirm each change below. Tick the last column to approve, or write the wording you want.

## 1. Entries changed / البنود المعدّلة

| # | Key / المفتاح | English source / النص الإنجليزي | Old Arabic / العربية السابقة (wrong) | New Arabic / العربية الجديدة | Where it appears / موضع الظهور | Approved / موافقة |
|---|---|---|---|---|---|---|
| 1 | `Welcome` | Welcome | ماذا حدث (means "what happened") | مرحبًا | Greeting before the user's name on the Technician and Supplier portals and the technician mobile home (`TechnicianPortal.tsx`, `SupplierPortal.tsx`, `TechnicianAppHome.tsx`) | [ ] |
| 2 | `Decline` | Decline | انخفاض (means "decrease") | رفض | Decline button on invite acceptance, the public estimate approval page and the workshop estimate detail (`InviteAcceptance.tsx`, `EstimateApproval.tsx`, `EstimateDetail.tsx`) | [ ] |
| 3 | `Job Title` | Job Title | العنوان (means "address / heading"; the generic `Title` key still maps to العنوان for document titles) | المسمى الوظيفي | Staff Directory column, mobile card row and edit form; Onboarding form (`StaffDirectory.tsx`, `Onboarding.tsx`) | [ ] |
| 4 | `Auto Financing` | Auto Financing | التمويل التلقائي للسيارات (means "automatic financing") | تمويل السيارات | Section title on the public Loans page (`Loans.tsx`) | [ ] |
| 5 | `Return` | Return | العائد (means "investment yield") | إرجاع | Action button for returning a loaned item: loaner vehicles, tool checkout list, budget management (`LoanerVehicles.tsx`, `Tools.tsx`, `BudgetManagement.tsx`) | [ ] |
| 6 | `Est. Return` | Est. Return | الوقت المتوقع (means "the expected time", without saying what returns) | موعد العودة المتوقع | System Under Maintenance page: when service is expected back (`Maintenance.tsx`) | [ ] |
| 7 | `Check In` | Check In | تسجيل دخول (means "log in", as to an account) | إيداع | Vehicle Storage: button and dialog title for putting a vehicle into a storage slot (`VehicleStorage.tsx`) | [ ] |
| 8 | `Check Out` | Check Out | تسجيل خروج (means "log out", as of an account) | إخراج | Dictionary key for taking a vehicle out of storage. No screen currently renders this exact capitalised key, so it is reviewed as a dictionary entry only. | [ ] |

Questions for the reviewer on this table:
- Is إيداع / إخراج the wording you want for vehicle storage in and out, or do you prefer استلام / تسليم?
- Is إرجاع right for all three `Return` buttons, including the budget one in `BudgetManagement.tsx`?

## 2. Needs a decision / بنود تحتاج قرارًا

**Decided by the owner on 2026-11-02 and implemented.** All three are now served and pinned by
`app/src/data/ar-def013.test.ts`. The Decision column records what was chosen; the rows are kept for the
audit trail rather than rewritten.

| # | Key / المفتاح | English source | Current Arabic | Issue / المشكلة | Question for the owner / سؤال للمالك | Decision / القرار |
|---|---|---|---|---|---|---|
| A | `Credit` | Credit | ائتمان (override, `ar-overrides.ts`); the generated dictionary says دائن | One key serves two senses. In the accounting ledger and journal columns (`Accounting.tsx`, trial balance, general ledger) it is the opposite of Debit, which in Arabic is دائن. In finance and customer-credit contexts ائتمان (credit facility) fits. | Should the ledger column be split onto its own key rendered دائن, leaving `Credit` as ائتمان elsewhere? | **[x] split** — done the other way round, because `'Credit'` is also a `PaymentMethod` member in `packages/contract/src/entities/payment.ts`, a value the API receives and so not renameable. The **bare key keeps the ledger sense** (دائن, from the generated dictionary, with no override) and the facility sense moved to the new key **`Credit (on account)` → ائتمان**, rendered through `PAYMENT_METHOD_LABEL` in `app/src/screens/finance/api.ts`. English is unchanged everywhere, in the ledger and in the payment method alike (owner decision, 2026-11-04): `paymentMethodLabel()` in that file returns the plain method name in English and the dictionary key only in Arabic, so `Credit (on account)` is a lookup key the reader never sees. Pinned by `ar-def013.test.ts`. |
| B | `Issued` | Issued | صدرت في (generated, "issued on", a date prefix) | Used as a KPI or column label in `TaxManagement.tsx` and `InvoicePreview.tsx`, where a bare status or column name is needed, and as a step title in `SupplyChain.tsx`. The phrase "صدرت في" reads as a date lead-in and is feminine plural. | Which wording for a KPI label: صادرة, تاريخ الإصدار, or keep صدرت في? | **[x] صادرة** — a bare label, which is what a KPI tile and a column header need. Override added in `ar-overrides-1.ts`. |
| C | `Keys Returned` | Keys Returned | تم إعادة المفاتيح (generated) | Grammar: with تم the verbal noun should follow (تمت إعادة المفاتيح, or تم إرجاع المفاتيح). Appears as a delivery checklist item in `WorkshopDelivery.tsx`. | Which form: تمت إعادة المفاتيح, تم إرجاع المفاتيح, or the shorter إعادة المفاتيح؟ | **[x] تمت إعادة المفاتيح** — the minimal correction: تمت agrees with the verbal noun إعادة. Override added in `ar-overrides-1.ts`. |

## 3. After the review / بعد المراجعة

- **Section 2 is settled (owner decision, 2026-11-02) and implemented.** What still blocks DEF-013 is section 1:
  the eight rows above have not been ticked by an Arabic-speaking owner representative. The strings are served and
  pinned, so this is a sign-off, not development work.
- If every row in section 1 is approved, record the reviewer's name and date in the evidence of DEF-013 in `project-control/DEFECTS.json` and close it, since `closeWhen` is then met.
- Any change the reviewer asks for is made in `app/src/data/ar-overrides.ts` and in `app/src/data/ar-def013.test.ts` together, so the test keeps pinning the served value.
- Decisions in section 2 that change Arabic need the same two-file edit.

| Reviewer / المراجع | Date / التاريخ | Signature / التوقيع |
|---|---|---|
| | | |
