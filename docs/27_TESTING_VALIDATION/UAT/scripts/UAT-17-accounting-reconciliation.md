# UAT-17 — Accounting reconciliation

**التسوية المحاسبية**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-17 |
| Golden path | Accounting reconciliation (Golden Path 17) |
| Spec reference | `app/e2e/accounting-reconciliation.spec.ts` (including "the two sides of the match"); live lane: `app/e2e-live/finance-bi-read.spec.ts`, `app/e2e-live/financial-settings.spec.ts` |
| Roles and logins | `accountant@uat.salisauto.test` (role `accountant`; demo-database equivalent `finance@salisauto.sa`) |
| Password | The shared UAT password from the UAT coordinator. |
| Data used | The core chart of accounts the generator writes (1000 Cash & Bank, 1100 receivables, 2100 VAT, 4000 revenue, …) at zero balances, plus whatever UAT-01 (invoice SAR 1,759.50 paid in cash), UAT-07 (goods received) and UAT-11 (claim settled) posted. |
| Time needed | About 20 minutes |

## Preconditions / الشروط المسبقة

- EN: UAT-01 has been executed, so there is at least one issued invoice, one payment and one receipt. Record the invoice number from UAT-01.
- AR: نُفّذ السيناريو UAT-01، فتوجد فاتورة صادرة ودفعة وسند قبض واحد على الأقل. دوّن رقم الفاتورة من UAT-01.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `accountant@uat.salisauto.test` and open **Chart of Accounts**. | سجّل الدخول بحساب `accountant@uat.salisauto.test` وافتح «دليل الحسابات». | **Chart of Accounts** lists the accounts by code (1000, 1100, 1200, …, 6000). Balances are not invented: they come only from postings. | يعرض «دليل الحسابات» الحسابات حسب الرمز (1000 و1100 و1200 … 6000). الأرصدة غير مُختلَقة، وتنتج عن القيود فقط. | | |
| 2 | Open **Journal Entries**. | افتح «القيود اليومية». | The entries posted by UAT-01 are listed (the invoice issue and the cash payment), each with equal debit and credit totals and a reference back to the invoice or payment. | تظهر القيود التي رحّلها UAT-01 (إصدار الفاتورة والدفعة النقدية)، ولكل قيد إجمالي مدين يساوي إجمالي الدائن ومرجع يعود إلى الفاتورة أو الدفعة. | | |
| 3 | Open the invoice-issue entry. | افتح قيد إصدار الفاتورة. | It debits receivables (1100) SAR 1,759.50 and credits revenue (4000) SAR 1,530.00 and VAT (2100) SAR 229.50. | يُقيّد مدينًا حساب الذمم المدينة (1100) بمبلغ 1,759.50 ر.س، ودائنًا حساب الإيرادات (4000) بمبلغ 1,530.00 ر.س وحساب الضريبة (2100) بمبلغ 229.50 ر.س. | | |
| 4 | Open **Bank Reconciliation** on a desktop screen. | افتح «التسوية البنكية» على شاشة حاسوب. | The book-side table **Recorded cash receipts (book side)** lists the UAT-01 receipt for SAR 1,759.50. The **Receipts in view** figure equals the number of rows in that table. | يعرض جدول «الإيصالات النقدية المسجلة (الجانب الدفتري)» سند قبض UAT-01 بمبلغ 1,759.50 ر.س، ويساوي رقم «سندات القبض المعروضة» عدد صفوف الجدول. | | Count shown / rows: |
| 5 | Look at the bank-statement side of the same screen. | راجع جانب كشف الحساب البنكي في الشاشة نفسها. | Only imported statement lines appear there. With none imported it says so (no bank feed / no lines) and never shows invented bank lines or marks a receipt as bank-confirmed. | لا تظهر هناك إلا بنود كشف الحساب المستوردة، وإن لم يُستورد شيء توضح الشاشة ذلك (لا يوجد ربط بنكي أو لا توجد بنود)، ولا تعرض أبدًا بنودًا بنكية مُختلَقة أو تعلّم سند قبض بأنه مؤكد من البنك. | | |
| 6 | Open **Financial Reports**. | افتح «التقارير المالية». | **Profit & Loss** shows revenue of at least SAR 1,530.00 for the current period. | تعرض «الأرباح والخسائر» إيرادات لا تقل عن 1,530.00 ر.س للفترة الحالية. | | |
| 7 | Open **Financial Statements**. | افتح «القوائم المالية». | **Statement Summary** opens and balances (assets equal liabilities plus equity). | تُفتح «ملخص كشف الحساب» وتكون متوازنة (الأصول تساوي الخصوم مضافًا إليها حقوق الملكية). | | |
| 8 | Open **Tax Management**. | افتح «إدارة الضرائب». | **Output VAT** includes the SAR 229.50 charged on the UAT-01 invoice. | تتضمن «ضريبة القيمة المضافة على المخرجات» مبلغ 229.50 ر.س المُحتسب على فاتورة UAT-01. | | |
| 9 | Open **Expenses** and **Receipts** in turn. | افتح «المصروفات» ثم «الإيصالات». | Both pages open. **Receipts** lists the UAT-01 receipt with its `RCP-` number and amount. | تُفتح الصفحتان، وتعرض «الإيصالات» سند قبض UAT-01 برقمه الذي يبدأ بـ `RCP-` ومبلغه. | | |
| 10 | Switch the interface language and repeat step 4. | بدّل لغة الواجهة وكرّر الخطوة 4. | The same figures appear; amounts read SAR / ر.س and tables mirror right-to-left in Arabic. | تظهر الأرقام نفسها، وتُعرض المبالغ بالريال، وتنعكس الجداول من اليمين إلى اليسار في العربية. | | |

## Result / النتيجة

| Field / الحقل | Value / القيمة |
|---|---|
| Tester / المختبِر | |
| Date / التاريخ | |
| Build / commit / الإصدار | |
| Environment URL / عنوان البيئة | |
| Language(s) run / اللغة | AR / EN |
| Overall / النتيجة العامة | Pass / Fail / Blocked |
| Defects raised (issue links or DEF ids) / العيوب المُبلَّغ عنها | |

Report each failed step through the [UAT feedback form](../FEEDBACK_TRIAGE.md). / أبلغ عن كل خطوة فاشلة عبر [نموذج ملاحظات اختبار القبول](../FEEDBACK_TRIAGE.md).
