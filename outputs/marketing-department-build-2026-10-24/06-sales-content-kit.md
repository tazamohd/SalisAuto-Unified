# 06 — SalisAuto bilingual sales content kit

**Author:** Manus AI  
**Status:** **DRAFT / مسودة** — prepared for internal review only; not approved to publish, send, quote, or present.  
**Required review before use:** product owner (current demonstrable scope), owner (commercial scope and release), qualified native-Arabic reviewer, and legal/privacy review where a proposal or procurement response is involved.  
**Audience hypothesis:** established independent Saudi workshops are the candidate initial audience; small two-to-three-branch workshop groups are a secondary candidate. This is not buyer-research validation. [4]

This kit deliberately makes no pricing, customer-result, customer-reference, certification, hosting-region, encryption-at-rest, SLA, integration, or production-onboarding promise. It uses only supported qualitative capabilities and controlled-data demonstrations.

**Fixed CTA:** **Request a workflow walkthrough** / **اطلب عرضًا لسير العمل**

## 1. Product one-pager

### English — DRAFT

**SalisAuto: controlled workshop workflows from check-in to delivery**

SalisAuto is designed for workshops that want to evaluate a controlled operational record across check-in, inspection, estimate, repair, quality check, and delivery. The candidate initial use case is an established independent workshop; a small multi-branch group may evaluate the same workflow where its operating model fits. This positioning is a draft hypothesis, not a claim that a segment has been validated. [4]

**A workflow a buyer can inspect**

- Move a job through a defined lifecycle: check-in, inspection, estimate, repair, quality check, and delivery.
- Require the customer’s estimate approval before work starts.
- Keep quality-check accountability separate from the technician who performed the repair.
- Work in Arabic and English, including right-to-left use.
- Scope access by organisation and branch, with role and permission controls and an audit record of changes and refusals.
- Support multi-branch operation and stock transfer where those capabilities are configured for the workshop’s approved scope.
- Calculate VAT on the server and store monetary amounts as integer halalas, rounding at the total. [1]

**E-invoicing status — state precisely**

SalisAuto has a ZATCA Phase 2 e-invoicing pipeline implemented for UBL 2.1 invoice generation, TLV QR, hash-chain, and signature handling. **Production onboarding is in progress.** A production Fatoora status must be confirmed for the specific environment before a buyer relies on it. It is not described as ZATCA certified, approved, or guaranteed compliant. [2]

**What a workflow walkthrough will show**

A controlled demonstration can show the lifecycle, estimate-approval gate, repair and quality-check separation, role-based access, auditability, and invoicing preparation. Any figures or customer-like records in the demonstration are **Sample data / بيانات توضيحية**, not a live tenant, customer result, or production commitment. [1][3]

**Request a workflow walkthrough**

### العربية — مسودة

**سالس أوتو: مسارات عمل مضبوطة للورشة من الاستقبال إلى التسليم**

صُمم سالس أوتو للورش التي ترغب في تقييم سجل تشغيلي مضبوط يمتد عبر الاستقبال والفحص والتقدير والإصلاح وفحص الجودة والتسليم. حالة الاستخدام الأولية المقترحة هي الورشة المستقلة القائمة؛ ويمكن لمجموعة ورش صغيرة متعددة الفروع تقييم المسار نفسه إذا كان مناسبًا لطريقة عملها. هذا تموضع مقترح قيد الاختبار، وليس ادعاءً بأن هذه الشرائح تم التحقق منها بحثيًا. [4]

**مسار عمل يمكن للمشتري فحصه**

- نقل أمر العمل عبر دورة محددة: الاستقبال، الفحص، التقدير، الإصلاح، فحص الجودة، ثم التسليم.
- اشتراط موافقة العميل على التقدير قبل بدء العمل.
- فصل مسؤولية فحص الجودة عن الفني الذي نفّذ الإصلاح.
- العمل بالعربية والإنجليزية، بما في ذلك واجهة من اليمين إلى اليسار.
- ضبط الوصول بحسب المؤسسة والفرع، مع أدوار وصلاحيات وسجل تدقيق للتغييرات والعمليات المرفوضة.
- دعم العمل متعدد الفروع ونقل المخزون بينها عندما تكون هذه الإمكانات مهيأة ضمن النطاق المعتمد للورشة.
- احتساب ضريبة القيمة المضافة على الخادم وتخزين المبالغ بوحدة الهللة مع التقريب عند الإجمالي. [1]

**حالة الفوترة الإلكترونية — بصياغة دقيقة**

يتضمن سالس أوتو مسارًا مطبقًا للفوترة الإلكترونية للمرحلة الثانية لتوليد فواتير UBL 2.1 ورمز QR بصيغة TLV وسلسلة التجزئة ومعالجة التوقيع. **إجراءات التهيئة للإنتاج قيد التقدم.** يجب تأكيد حالة فاتورة/الإنتاج في البيئة المحددة قبل اعتماد المشتري عليها. لا يوصف المنتج بأنه معتمد أو مصدق من الهيئة ولا تُضمن المطابقة. [2]

**ما الذي سيعرضه استعراض مسار العمل**

يمكن للعرض المضبوط أن يبيّن دورة العمل وبوابة اعتماد التقدير والفصل بين الإصلاح وفحص الجودة والوصول بحسب الدور وقابلية التدقيق والتحضير للفوترة. أي أرقام أو سجلات تبدو كسجلات عملاء في العرض هي **بيانات توضيحية / Sample data**، وليست مستأجرًا حيًا أو نتيجة عميل أو التزامًا بالإنتاج. [1][3]

**اطلب عرضًا لسير العمل**

## 2. Fifteen-minute workflow walkthrough run sheet

**Use condition:** This is an internal facilitator script, not evidence that a demonstration has happened. Before each use, the facilitator must confirm the exact build and permitted screens with product. Never substitute a planned, provider-dependent, or unverified capability.

### Demonstration controls before the call

- Open only a product-approved controlled demo environment. Do not show a customer tenant, personal information, production credential, live clearance result, or other confidential screen.
- Place a visible bilingual `Sample data / بيانات توضيحية` label on every shown screen, dashboard, chart, invoice, counter, or map containing numbers or records. [3]
- Say: “This is a controlled demonstration using sample data. We will distinguish what is demonstrated today from any item that requires confirmation for your environment.” / “هذا عرض مضبوط يستخدم بيانات توضيحية. وسنميز بين ما يُعرض اليوم وما يحتاج إلى تأكيد لبيئتكم.”
- Use the capability check below as a live gate. Mark an item only after it is observed. If it is not available in the approved demo, say so and do not describe it as demonstrated.
- Do not claim production Fatoora completion, data residency, encryption at rest, certifications, integration availability, pricing, timing, capacity, or outcomes.

### Timed facilitator flow and demonstrated-capability checks

**00:00–01:00 — Confirm evaluation context / تأكيد سياق التقييم**

English: “We will use a controlled sample record to examine the workshop workflow, not to claim a customer result. Which role and workflow question should we prioritise today?”

العربية: “سنستخدم سجلًا توضيحيًا مضبوطًا لفحص مسار عمل الورشة، وليس لادعاء نتيجة لعميل. ما الدور وما سؤال سير العمل الذي تودون إعطاءه الأولوية اليوم؟”

Check: `□ Buyer role/question recorded  □ No qualification answer assumed`

**01:00–03:00 — Check-in and inspection / الاستقبال والفحص**

Show a controlled job record entering check-in and moving to inspection. Point to the record as shared operating context, not a productivity promise.

English: “The workflow begins at check-in and moves to inspection before an estimate is considered.”

العربية: “تبدأ دورة العمل بالاستقبال ثم تنتقل إلى الفحص قبل النظر في التقدير.”

Check: `□ Check-in shown  □ Inspection shown  □ Sample-data label visible`

**03:00–06:00 — Estimate and approval gate / التقدير وبوابة الاعتماد**

Show an estimate at approval stage and demonstrate the gate that prevents it proceeding into repair until customer approval is recorded.

English: “The estimate must be approved before work starts.”

العربية: “يجب اعتماد التقدير قبل بدء العمل.”

Check: `□ Estimate shown  □ Approval-before-work gate observed  □ No approval-rate or speed claim made`

**06:00–08:30 — Repair and parts context / الإصلاح وسياق قطع الغيار**

Show the repair stage and, only if present in the approved demo, the relevant parts or stock movement context. If the buyer operates branches, say that branch scope and stock-transfer needs will be validated during discovery rather than assumed.

English: “For a multi-branch buyer, we validate branch scope and stock-transfer needs during discovery.”

العربية: “بالنسبة للمشتري متعدد الفروع، نتحقق من نطاق الفروع واحتياجات نقل المخزون خلال الاستكشاف.”

Check: `□ Repair stage shown  □ Parts context shown or explicitly unavailable  □ Branch assumptions not made`

**08:30–10:30 — Quality check / فحص الجودة**

Show the quality-check stage and the rule that the technician who performed the repair cannot pass its quality check.

English: “Repair and quality-check decisions are separated so the same technician cannot approve their own work.”

العربية: “يتم فصل قرار الإصلاح عن قرار فحص الجودة، بحيث لا يستطيع الفني اعتماد عمله بنفسه.”

Check: `□ Quality-check stage shown  □ Independence rule observed  □ No outcome claim made`

**10:30–12:30 — Delivery and invoicing preparation / التسليم والتحضير للفوترة**

Show delivery and invoice preparation only to the level visible in the controlled environment. Do not simulate or imply a live authority interaction.

English: “The product includes a ZATCA Phase 2 e-invoicing pipeline. Production onboarding is in progress and must be confirmed for the applicable environment.”

العربية: “يتضمن المنتج مسارًا للفوترة الإلكترونية للمرحلة الثانية. تهيئة الإنتاج قيد التقدم ويجب تأكيدها للبيئة المعنية.”

Check: `□ Delivery shown  □ Invoice preparation shown or explicitly unavailable  □ Production status qualified`

**12:30–14:00 — Roles, access, and auditability / الأدوار والوصول والتدقيق**

Show an approved view of the role/permission or audit mechanism if available. Describe mechanisms, not generic security labels.

English: “Access is scoped by organisation and branch, with roles, permissions, and an audit record of changes and refusals.”

العربية: “يُضبط الوصول بحسب المؤسسة والفرع، مع أدوار وصلاحيات وسجل تدقيق للتغييرات والعمليات المرفوضة.”

Check: `□ Scope/control view shown  □ Audit mechanism shown or explicitly unavailable  □ No certificate or residency claim made`

**14:00–15:00 — Recap and next step / الخلاصة والخطوة التالية**

English: “We demonstrated workflow controls available in this controlled environment. The next step is to map your actual approval, role, branch, and invoicing requirements before any scope or commercial commitment. **Request a workflow walkthrough**.”

العربية: “عرضنا ضوابط سير العمل المتاحة في هذه البيئة المضبوطة. الخطوة التالية هي مواءمة متطلباتكم الفعلية للاعتمادات والأدوار والفروع والفوترة قبل أي التزام بالنطاق أو بالشروط التجارية. **اطلب عرضًا لسير العمل**.”

Check: `□ Buyer questions recorded  □ Undemonstrated items recorded  □ No commercial or implementation promise made`

### Demonstrated-capability record — blank internal template

This is intentionally blank until a real, approved walkthrough occurs. It must not be pre-filled with fictional outcomes.

- `Demo date: [enter after a real walkthrough]`
- `Approved environment/build confirmed by: [name and role]`
- `Controlled sample-data label present: [yes/no]`
- `Observed lifecycle stages: [enter observed stages only]`
- `Observed approval gate: [yes/no/not demonstrated]`
- `Observed quality-check separation: [yes/no/not demonstrated]`
- `Observed roles/audit mechanism: [yes/no/not demonstrated]`
- `Invoicing demonstration status: [enter exact environment-qualified status]`
- `Items not demonstrated or requiring follow-up: [enter]`
- `Facilitator: [name]`

## 3. Qualification questions

Use these questions in a real conversation only after the normal contact/privacy process is approved. They are discovery questions, not assertions about the buyer.

1. **English:** “Which job stages do you need to make visible from check-in to delivery, and where does a job usually wait today?”  
   **العربية:** “ما مراحل أمر العمل التي تحتاجون إلى إظهارها من الاستقبال حتى التسليم، وأين يتوقف الأمر عادةً اليوم؟”

2. **English:** “Who prepares an estimate, who can approve it, and what must happen before repair work begins?”  
   **العربية:** “من يُعدّ التقدير، ومن يملك اعتماده، وما الذي يجب أن يحدث قبل بدء الإصلاح؟”

3. **English:** “How is quality checked today, and do you need repair and quality approval to be handled by different people?”  
   **العربية:** “كيف يتم فحص الجودة اليوم، وهل تحتاجون إلى أن يتولاها شخص مختلف عن منفذ الإصلاح؟”

4. **English:** “Which roles need to view, change, approve, or review a job record?”  
   **العربية:** “ما الأدوار التي تحتاج إلى عرض سجل أمر العمل أو تعديله أو اعتماده أو مراجعته؟”

5. **English:** “How do you record parts movements now, and what information must a workshop manager review?”  
   **العربية:** “كيف تسجلون حركات قطع الغيار حاليًا، وما المعلومات التي يجب أن يراجعها مدير الورشة؟”

6. **English:** “Do you operate more than one branch? If so, which records and stock movements must remain branch-specific?”  
   **العربية:** “هل تديرون أكثر من فرع؟ إذا كانت الإجابة نعم، فما السجلات وحركات المخزون التي يجب أن تبقى خاصة بكل فرع؟”

7. **English:** “What invoice and VAT steps must your team complete, and who needs to validate the production e-invoicing status for your environment?”  
   **العربية:** “ما خطوات الفاتورة وضريبة القيمة المضافة التي يجب أن يكملها فريقكم، ومن الذي يحتاج إلى التحقق من حالة الفوترة الإلكترونية للإنتاج في بيئتكم؟”

8. **English:** “What would you need to see in a controlled demonstration to decide whether the workflow fits?”  
   **العربية:** “ما الذي تحتاجون إلى رؤيته في عرض مضبوط لتقرروا ما إذا كان مسار العمل مناسبًا؟”

9. **English:** “Which current data, permissions, or operating rules would need review before a scoped proposal could be prepared?”  
   **العربية:** “ما البيانات أو الصلاحيات أو قواعد التشغيل الحالية التي تحتاج إلى مراجعة قبل إعداد مقترح محدد النطاق؟”

10. **English:** “Who will assess workflow fit, commercial scope, procurement requirements, and final approval?”  
    **العربية:** “من سيقيّم ملاءمة سير العمل والنطاق التجاري ومتطلبات المشتريات والاعتماد النهائي؟”

11. **English:** “What evidence would your procurement or security reviewer require, and which questions require written owner or legal confirmation?”  
    **العربية:** “ما الأدلة التي سيطلبها مراجع المشتريات أو الأمن لديكم، وما الأسئلة التي تحتاج إلى تأكيد كتابي من المالك أو الشؤون القانونية؟”

## 4. Buyer FAQ and objection replies

These replies are DRAFT response language. A seller must adjust only facts confirmed for the particular environment and record every unresolved requirement.

### “Is SalisAuto intended for every type of workshop?” / “هل سالس أوتو مخصص لكل نوع من الورش؟”

**English:** “No universal-fit claim is being made. The current candidate focus is an established independent workshop with controlled job, estimate, parts, and invoice workflows; small multi-branch groups are a secondary candidate. We use the walkthrough and discovery questions to test fit rather than assume it.” [4]

**العربية:** “لا ندّعي أنه مناسب لكل أنواع الورش. التركيز المقترح حاليًا هو الورشة المستقلة القائمة التي تحتاج إلى ضبط أوامر العمل والتقديرات وقطع الغيار والفواتير؛ والمجموعات الصغيرة متعددة الفروع شريحة ثانوية مقترحة. نستخدم العرض وأسئلة الاستكشاف لاختبار الملاءمة بدل افتراضها.” [4]

### “Can work begin before an estimate is approved?” / “هل يمكن بدء العمل قبل اعتماد التقدير؟”

**English:** “The supported workflow includes a gate requiring customer estimate approval before work starts. We can demonstrate that gate in a controlled environment and confirm how it maps to your approval policy.” [1]

**العربية:** “يتضمن مسار العمل المدعوم بوابة تشترط اعتماد العميل للتقدير قبل بدء العمل. يمكننا عرض هذه البوابة في بيئة مضبوطة وتأكيد كيفية مواءمتها مع سياسة الاعتمادات لديكم.” [1]

### “Can the repair technician pass its quality check?” / “هل يستطيع فني الإصلاح اجتياز فحص جودته؟”

**English:** “No. The supported rule separates repair from its quality check: the technician who performed the repair cannot pass that check. We can show the rule in the controlled demonstration.” [1]

**العربية:** “لا. تفصل القاعدة المدعومة بين تنفيذ الإصلاح وفحص جودته: لا يمكن للفني الذي نفذ الإصلاح اجتياز ذلك الفحص. يمكننا إظهار القاعدة في العرض المضبوط.” [1]

### “How are branches and stock handled?” / “كيف تتم إدارة الفروع والمخزون؟”

**English:** “The product supports multi-branch operation on one tenancy and stock transfer between branches. Whether that scope fits your branches, records, and process needs must be reviewed during discovery and confirmed in the approved scope.” [1]

**العربية:** “يدعم المنتج التشغيل متعدد الفروع ضمن مستأجر واحد ونقل المخزون بين الفروع. ويجب مراجعة مدى ملاءمة هذا النطاق لفروعكم وسجلاتكم واحتياجات عملياتكم خلال الاستكشاف وتأكيده في النطاق المعتمد.” [1]

### “Is it ZATCA certified, approved, or guaranteed compliant?” / “هل هو معتمد أو مصدق أو مضمون المطابقة؟”

**English:** “No. We do not make a certification, approval, or guarantee claim. The product has a ZATCA Phase 2 pipeline implemented; production onboarding is in progress. The exact production status must be confirmed for the environment in question.” [2]

**العربية:** “لا. لا ندعي الاعتماد أو المصادقة أو ضمان المطابقة. يتضمن المنتج مسارًا مطبقًا للمرحلة الثانية؛ وتهيئة الإنتاج قيد التقدم. يجب تأكيد الحالة الدقيقة للإنتاج للبيئة المعنية.” [2]

### “Where is data hosted, and is it encrypted at rest?” / “أين تستضاف البيانات، وهل هي مشفرة أثناء التخزين؟”

**English:** “Those details are not approved as public claims in this draft. We will log the requirement and arrange a written response from the accountable owner or security reviewer rather than infer an answer.” [2]

**العربية:** “هذه التفاصيل غير معتمدة كادعاءات عامة في هذه المسودة. سنسجل المتطلب ونتيح ردًا مكتوبًا من المالك المسؤول أو مراجع الأمن بدل افتراض إجابة.” [2]

### “What certifications or security assurances do you have?” / “ما الشهادات أو ضمانات الأمن المتوفرة؟”

**English:** “We do not present unsupported certification badges. What can be discussed by mechanism is organisation/branch-scoped access, role and permission controls, separated duties, audit records, and database row-level access control. Formal assurance evidence requires the appropriate review and written confirmation.” [1][2]

**العربية:** “لا نعرض شارات اعتماد غير مدعومة. ما يمكن مناقشته بحسب الآلية هو ضبط الوصول بحسب المؤسسة والفرع، وضوابط الأدوار والصلاحيات، وفصل المهام، وسجلات التدقيق، والتحكم بالوصول على مستوى الصفوف في قاعدة البيانات. أما أدلة الضمان الرسمية فتتطلب المراجعة المناسبة والتأكيد الكتابي.” [1][2]

### “Can you promise a saving, faster turnaround, or measured outcome?” / “هل يمكنكم الوعد بتوفير أو إنجاز أسرع أو نتيجة مقاسة؟”

**English:** “No measured customer result is claimed. We can show the operational mechanism—such as an estimate-approval gate or audit record—and discuss how you would evaluate it against your own workflow.” [3]

**العربية:** “لا ندعي نتيجة عميل مقاسة. يمكننا عرض الآلية التشغيلية، مثل بوابة اعتماد التقدير أو سجل التدقيق، ومناقشة كيفية تقييمها مقارنة بسير العمل لديكم.” [3]

### “What does it cost, and how quickly can we go live?” / “ما التكلفة، ومتى يمكن البدء بالإنتاج؟”

**English:** “Commercial terms and implementation timing are not represented in this draft. After scope, readiness, capacity, and approvals are reviewed, the accountable commercial owner can provide approved written terms.” [4]

**العربية:** “لا تمثل هذه المسودة الشروط التجارية أو مدة التنفيذ. بعد مراجعة النطاق والجاهزية والسعة والاعتمادات، يمكن للمالك التجاري المسؤول تقديم شروط مكتوبة ومعتمدة.” [4]

### “Do you integrate with our current system?” / “هل تتكاملون مع نظامنا الحالي؟”

**English:** “We do not assume integration availability. Please identify the system, required data, operating boundary, and decision owner; we will record the requirement for product and technical confirmation.”

**العربية:** “لا نفترض توفر تكامل. يرجى تحديد النظام والبيانات المطلوبة وحدود التشغيل وصاحب القرار؛ وسنسجل المتطلب لتأكيده من المنتج والفريق التقني.”

## 5. Proposal outline with named editable fields

**Use condition:** This is a structure for a real, approved proposal. It is not a quote, order form, contract, security schedule, or implementation commitment. Complete it only after buyer details, scope, commercial terms, privacy, and approvals have been verified.

### Cover and status / الغلاف والحالة

- `Proposal title / عنوان المقترح: [Prospect legal name] — SalisAuto workflow evaluation / تقييم مسار عمل سالس أوتو`
- `Proposal reference / مرجع المقترح: [Proposal reference]`
- `Issue date / تاريخ الإصدار: [Approved issue date]`
- `Prepared for / أُعدّ لصالح: [Prospect contact name and role]`
- `Prepared by / أُعدّ بواسطة: [Approved SalisAuto owner and role]`
- `Status / الحالة: DRAFT / مسودة — subject to product, commercial, legal, privacy, and Arabic review`

### Evaluation context / سياق التقييم

**English template:** “[Prospect legal name] is evaluating whether a controlled workflow for [identified workshop workflow] fits [identified operating scope]. This document records the requested evaluation context. It does not state that the workflow, scope, or any outcome has been validated.”

**قالب العربية:** “تقيّم [اسم الجهة القانوني] مدى ملاءمة مسار عمل مضبوط لـ[مسار عمل الورشة المحدد] ضمن [نطاق التشغيل المحدد]. يوثق هذا المستند سياق التقييم المطلوب، ولا يقرر أن مسار العمل أو النطاق أو أي نتيجة قد تم التحقق منها.”

### Demonstrated and proposed workflow / مسار العمل المعروض والمقترح

- `Lifecycle stages demonstrated / مراحل الدورة التي تم عرضها: [Observed controlled-demo stages]`
- `Buyer approval requirement / متطلب اعتماد المشتري: [Confirmed buyer rule]`
- `Quality-check separation requirement / متطلب فصل فحص الجودة: [Confirmed buyer rule]`
- `Branch and stock requirement / متطلب الفروع والمخزون: [Confirmed buyer requirement]`
- `Roles and audit requirement / متطلب الأدوار والتدقيق: [Confirmed buyer requirement]`
- `Items not demonstrated or not yet confirmed / عناصر لم تُعرض أو لم تُؤكد بعد: [List]`

### Capability statement and limitations / بيان الإمكانات والحدود

Include only mechanism-backed capabilities actually applicable to the approved scope: lifecycle, estimate-approval gate, independent quality check, bilingual use, organisation/branch-scoped access, auditability, multi-branch/stock transfer where approved, server-side VAT, and environment-qualified invoicing preparation.

**Mandatory limitation / الحد الإلزامي:** “No certification, production-onboarding, hosting-region, encryption-at-rest, integration, customer-outcome, SLA, timing, or commercial claim is made unless separately approved in writing for this proposal.” / “لا يقدم هذا المقترح ادعاءً يتعلق بالاعتماد أو تهيئة الإنتاج أو موقع الاستضافة أو التشفير أثناء التخزين أو التكامل أو نتائج العملاء أو اتفاقية مستوى الخدمة أو المدة أو الشروط التجارية ما لم يعتمد كتابيًا وبشكل مستقل لهذا المقترح.”

### Scope and responsibilities / النطاق والمسؤوليات

- `Approved product scope / نطاق المنتج المعتمد: [Approved scope]`
- `Prospect responsibilities / مسؤوليات الجهة: [Confirmed inputs, decisions, access boundaries]`
- `SalisAuto responsibilities / مسؤوليات سالس أوتو: [Approved responsibilities only]`
- `Data handling and privacy boundary / حدود البيانات والخصوصية: [Approved written terms or “requires legal/privacy review”]`
- `Integration boundary / حدود التكامل: [Confirmed evaluation, if any; otherwise “not included”]`
- `Production e-invoicing status / حالة الفوترة الإلكترونية للإنتاج: [Environment-specific written status]`

### Commercial terms / الشروط التجارية

- `Commercial model / النموذج التجاري: [Owner-approved term only]`
- `Currency and tax treatment / العملة والمعالجة الضريبية: [Finance-approved wording only]`
- `Implementation/onboarding scope / نطاق التنفيذ والتهيئة: [Owner-approved scope only]`
- `Validity and assumptions / الصلاحية والافتراضات: [Owner-approved terms only]`
- `Exclusions / الاستبعادات: [Approved exclusions]`

Do not insert a rate, discount, duration, usage limit, support promise, or tax statement from memory or an unapproved guide.

### Decision path and next action / مسار القرار والخطوة التالية

- `Buyer workflow owner / مسؤول سير العمل لدى الجهة: [Name and role]`
- `Buyer commercial approver / المعتمد التجاري لدى الجهة: [Name and role]`
- `Buyer procurement/legal reviewer / مراجع المشتريات أو القانوني لدى الجهة: [Name and role]`
- `Next decision / القرار التالي: [e.g., controlled walkthrough, requirements review, written procurement response]`
- `Decision date / تاريخ القرار: [Agreed date only after confirmation]`

**English:** “After the scope and open requirements are confirmed, the parties may agree the next evaluation step. **Request a workflow walkthrough**.”

**العربية:** “بعد تأكيد النطاق والمتطلبات المفتوحة، يمكن للطرفين الاتفاق على خطوة التقييم التالية. **اطلب عرضًا لسير العمل**.”

## 6. Conditional inbound and demo follow-up email drafts

**Manual-use instruction:** These are un-sent drafts. Select one only after the stated real event has occurred and recipient/contact handling is authorised. Bracketed tokens are the only personalization fields. Do not send automatically, represent a booking as completed, or use a sender/recipient without approved contact handling.

### Email 1 — after a real inbound request / بعد طلب وارد فعلي

**Subject (English):** `[Recipient organisation] — controlled workflow walkthrough request`  
**الموضوع (العربية):** `[اسم جهة المستلم] — طلب عرض لمسار عمل مضبوط`

**English body:**

Hello [Recipient name],

Thank you for your request to evaluate SalisAuto. We can prepare a controlled workflow walkthrough using sample data to examine the areas most relevant to your workshop, such as the job lifecycle, estimate approval before repair, quality-check separation, role-based access, auditability, and invoicing preparation.

To shape the walkthrough, please tell us which workflow stage, roles, branch needs, and invoicing questions matter most to [Recipient organisation]. We will distinguish demonstrated capabilities from items that require product, commercial, legal, or environment-specific confirmation.

The draft does not make a certification, production-onboarding, integration, data-residency, timing, pricing, or outcome promise.

**Request a workflow walkthrough**

Regards,  
[Approved sender name]  
[Approved sender role]  
[Approved contact route]

**نص العربية:**

مرحبًا [اسم المستلم]،

شكرًا لطلبكم تقييم سالس أوتو. يمكننا إعداد عرض مضبوط لمسار العمل باستخدام بيانات توضيحية لفحص المجالات الأكثر صلة بورشتكم، مثل دورة أمر العمل، واعتماد التقدير قبل الإصلاح، وفصل فحص الجودة، والوصول بحسب الدور، وقابلية التدقيق، والتحضير للفوترة.

لإعداد العرض، يرجى توضيح مرحلة سير العمل والأدوار واحتياجات الفروع وأسئلة الفوترة الأكثر أهمية لدى [اسم جهة المستلم]. وسنميز بين الإمكانات المعروضة والعناصر التي تحتاج إلى تأكيد من المنتج أو الشؤون التجارية أو القانونية أو البيئة المحددة.

لا تقدم هذه المسودة وعدًا بالاعتماد أو تهيئة الإنتاج أو التكامل أو موقع البيانات أو المدة أو الأسعار أو النتائج.

**اطلب عرضًا لسير العمل**

مع التحية،  
[اسم المرسل المعتمد]  
[دور المرسل المعتمد]  
[وسيلة التواصل المعتمدة]

### Email 2 — after a real held walkthrough / بعد عرض فعلي تم عقده

**Subject (English):** `[Recipient organisation] — walkthrough summary and open requirements`  
**الموضوع (العربية):** `[اسم جهة المستلم] — ملخص العرض والمتطلبات المفتوحة`

**English body:**

Hello [Recipient name],

Thank you for the workflow walkthrough on [Actual walkthrough date]. The controlled demonstration covered: [Observed workflow stages only]. The discussion highlighted these requirements: [Buyer-stated requirements].

The following items were not demonstrated or still need confirmation: [Open items]. In particular, production e-invoicing status must be confirmed for the applicable environment; no certification or guarantee has been represented.

If you would like to continue, the next useful step is a scoped requirements review with the appropriate workflow, commercial, and procurement owners.

**Request a workflow walkthrough**

Regards,  
[Approved sender name]  
[Approved sender role]  
[Approved contact route]

**نص العربية:**

مرحبًا [اسم المستلم]،

شكرًا لمشاركتكم في عرض مسار العمل بتاريخ [تاريخ العرض الفعلي]. تناول العرض المضبوط: [مراحل سير العمل التي تمت ملاحظتها فقط]. وأظهر النقاش المتطلبات التالية: [المتطلبات التي ذكرها المشتري].

العناصر التالية لم تُعرض أو ما زالت بحاجة إلى تأكيد: [العناصر المفتوحة]. وبشكل خاص، يجب تأكيد حالة الفوترة الإلكترونية للإنتاج للبيئة المعنية؛ ولم يتم تقديم أي ادعاء بالاعتماد أو الضمان.

إذا رغبتم في المتابعة، فالخطوة المفيدة التالية هي مراجعة متطلبات محددة النطاق مع أصحاب مسؤولية سير العمل والشؤون التجارية والمشتريات.

**اطلب عرضًا لسير العمل**

مع التحية،  
[اسم المرسل المعتمد]  
[دور المرسل المعتمد]  
[وسيلة التواصل المعتمدة]

### Email 3 — after a real requirements review / بعد مراجعة متطلبات فعلية

**Subject (English):** `[Recipient organisation] — proposed evaluation path and confirmations needed`  
**الموضوع (العربية):** `[اسم جهة المستلم] — مسار التقييم المقترح والتأكيدات المطلوبة`

**English body:**

Hello [Recipient name],

Following the requirements review on [Actual review date], the proposed evaluation path is to confirm [Scope item] and obtain written answers for [Open procurement/product/commercial items]. This is not yet a commercial offer, implementation commitment, or production-status confirmation.

Before an approved proposal can be prepared, we need confirmation of workflow scope, authorised roles, branch/stock needs, invoicing environment status, data/privacy requirements, integrations if any, and decision owners. Commercial terms, timing, and any production commitment require separate approval.

Once those points are confirmed, the accountable owner can determine the appropriate next step.

**Request a workflow walkthrough**

Regards,  
[Approved sender name]  
[Approved sender role]  
[Approved contact route]

**نص العربية:**

مرحبًا [اسم المستلم]،

بعد مراجعة المتطلبات بتاريخ [تاريخ المراجعة الفعلي]، يتمثل مسار التقييم المقترح في تأكيد [عنصر النطاق] والحصول على إجابات مكتوبة بشأن [عناصر المشتريات/المنتج/الشؤون التجارية المفتوحة]. ولا يشكل ذلك عرضًا تجاريًا أو التزامًا بالتنفيذ أو تأكيدًا لحالة الإنتاج.

قبل إعداد مقترح معتمد، نحتاج إلى تأكيد نطاق سير العمل والأدوار المصرح بها واحتياجات الفروع/المخزون وحالة بيئة الفوترة ومتطلبات البيانات والخصوصية وأي تكاملات وأصحاب القرار. تتطلب الشروط التجارية والمدة وأي التزام بالإنتاج اعتمادًا منفصلًا.

عند تأكيد هذه النقاط، يستطيع المالك المسؤول تحديد الخطوة التالية المناسبة.

**اطلب عرضًا لسير العمل**

مع التحية،  
[اسم المرسل المعتمد]  
[دور المرسل المعتمد]  
[وسيلة التواصل المعتمدة]

## 7. Onboarding expectations — draft

### English — DRAFT

Onboarding begins only after product scope, commercial terms, privacy handling, responsible owners, and readiness requirements have been approved. A walkthrough is not onboarding, and an account, configuration, or signed document is not proof of activation.

A proposed onboarding review would confirm the workshop’s operating scope; roles and permissions; branch and stock rules where applicable; estimate approval policy; quality-check responsibility; invoice/VAT workflow; permitted data sources; training participants; support boundaries; and criteria for a controlled acceptance review. Exact timing, migration effort, integration availability, production e-invoicing activation, and business outcomes are not promised in this draft.

Where figures or customer-like records are used in training or review materials, they must be visibly labelled **Sample data / بيانات توضيحية** until approved real data and permissions exist. Production e-invoicing may be discussed only with its environment-specific status confirmed in writing.

**Request a workflow walkthrough**

### العربية — مسودة

تبدأ التهيئة فقط بعد اعتماد نطاق المنتج والشروط التجارية ومعالجة الخصوصية وأصحاب المسؤوليات ومتطلبات الجاهزية. العرض ليس تهيئة، كما أن الحساب أو الإعداد أو المستند الموقع ليس دليلًا على التفعيل.

تؤكد مراجعة التهيئة المقترحة نطاق تشغيل الورشة؛ والأدوار والصلاحيات؛ وقواعد الفروع والمخزون عند انطباقها؛ وسياسة اعتماد التقدير؛ ومسؤولية فحص الجودة؛ ومسار الفاتورة/ضريبة القيمة المضافة؛ ومصادر البيانات المسموح بها؛ والمشاركين في التدريب؛ وحدود الدعم؛ ومعايير مراجعة قبول مضبوطة. لا تعد هذه المسودة بمدة محددة أو جهد ترحيل أو توفر تكامل أو تفعيل للفوترة الإلكترونية للإنتاج أو نتائج أعمال.

عند استخدام أرقام أو سجلات تبدو كسجلات عملاء في مواد التدريب أو المراجعة، يجب أن تحمل بصورة ظاهرة وسم **بيانات توضيحية / Sample data** إلى حين وجود بيانات حقيقية وأذونات معتمدة. ولا تُناقش الفوترة الإلكترونية للإنتاج إلا بعد تأكيد حالتها كتابيًا للبيئة المحددة.

**اطلب عرضًا لسير العمل**

## 8. Procurement and security question checklist

**Use condition:** This is a buyer/procurement discussion checklist, not a completed security questionnaire or evidence pack. Record only written, accountable answers. Do not infer a certificate, contract term, technical control, hosting location, integration, or regulatory status.

### Product and workflow / المنتج وسير العمل

- **English:** “Can you demonstrate the job lifecycle and estimate-approval gate in a controlled environment?”  
  **العربية:** “هل يمكنكم عرض دورة أمر العمل وبوابة اعتماد التقدير في بيئة مضبوطة؟”  
  **Evidence boundary:** Demonstrable; record observed screens and build only. [1]

- **English:** “Can you demonstrate that the repair technician cannot pass that repair’s quality check?”  
  **العربية:** “هل يمكنكم عرض أن فني الإصلاح لا يمكنه اجتياز فحص جودة الإصلاح نفسه؟”  
  **Evidence boundary:** Demonstrable rule; no outcome claim. [1]

- **English:** “How are roles, permissions, organisation/branch scope, and audit records handled?”  
  **العربية:** “كيف تتم إدارة الأدوار والصلاحيات ونطاق المؤسسة/الفرع وسجلات التدقيق؟”  
  **Evidence boundary:** Discuss supported mechanism; obtain product-approved demonstration or written response. [1]

### Data and assurance / البيانات والضمان

- **English:** “Where is data hosted, and what is the contractual data-residency commitment?”  
  **العربية:** “أين تستضاف البيانات، وما الالتزام التعاقدي المتعلق بموقع البيانات؟”  
  **Evidence boundary:** Not approved for public claim; requires owner/legal written answer. [2]

- **English:** “Is encryption at rest verified for the proposed storage configuration?”  
  **العربية:** “هل تم التحقق من التشفير أثناء التخزين لتكوين التخزين المقترح؟”  
  **Evidence boundary:** Not approved for public claim; requires accountable technical confirmation. [2]

- **English:** “Which independent certifications, audit reports, penetration tests, or security schedules can be shared?”  
  **العربية:** “ما الشهادات المستقلة أو تقارير التدقيق أو اختبارات الاختراق أو ملاحق الأمن التي يمكن مشاركتها؟”  
  **Evidence boundary:** Do not claim a certificate or report without written evidence and permission. [2]

- **English:** “What are the agreed retention, deletion, recovery, support, and incident-communication terms?”  
  **العربية:** “ما الشروط المتفق عليها للاحتفاظ والحذف والاستعادة والدعم والتواصل عند الحوادث؟”  
  **Evidence boundary:** Requires approved contractual/legal response; this kit makes no SLA or recovery promise.

### Invoicing, integrations, and commercial boundaries / الفوترة والتكاملات والحدود التجارية

- **English:** “What is the exact production e-invoicing status for the environment in scope?”  
  **العربية:** “ما الحالة الدقيقة للفوترة الإلكترونية للإنتاج في البيئة ضمن النطاق؟”  
  **Evidence boundary:** State only that the Phase 2 pipeline is implemented and production onboarding is in progress until written environment confirmation exists. [2]

- **English:** “Which integration is required, what data crosses the boundary, and who confirms feasibility?”  
  **العربية:** “ما التكامل المطلوب، وما البيانات التي تعبر الحدود، ومن يؤكد القابلية للتنفيذ؟”  
  **Evidence boundary:** No integration status is assumed; product/technical confirmation required.

- **English:** “What commercial scope, fees, tax treatment, implementation effort, and support boundaries are approved?”  
  **العربية:** “ما النطاق التجاري والرسوم والمعالجة الضريبية وجهد التنفيذ وحدود الدعم المعتمدة؟”  
  **Evidence boundary:** Requires finance/owner-approved written terms. [4]

For every question, record `question`, `buyer requirement`, `responsible SalisAuto owner`, `source/evidence`, `written answer status`, and `approval date`. Leave every unknown explicitly open; do not replace it with generic assurance wording.

## 9. Release and approval handoff

Before any external use, an accountable human must confirm:

1. The current product build supports every demonstration statement and the controlled environment contains no restricted information.
2. The visible `Sample data / بيانات توضيحية` label is on every relevant record/figure. [3]
3. All Arabic buyer-facing copy has passed qualified native-Arabic review.
4. The candidate segment, use case, commercial scope, and any personalisation have owner approval.
5. Any data, security, privacy, integration, e-invoicing-production, pricing, tax, support, or legal answer has an accountable written source.
6. The real inbound/follow-up contact and communication channel are authorised; no draft represents an enquiry, booking, or message as completed.
7. The final asset owner, version, rights/approval status, distribution route, and retirement/review date are recorded. [5]

Preparation of this kit does not authorise external release or mean that sales, onboarding, production e-invoicing, procurement, or commercial operations are ready.

## References

[1] **"SALIS AUTO — Verified Claims Register"**, `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified\VERIFIED_CLAIMS.md`, lines 36–54 (approved qualitative product facts and mechanisms).

[2] **"SALIS AUTO — Verified Claims Register"**, `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified\VERIFIED_CLAIMS.md`, lines 56–58 and 90–103 (unapproved hosting/encryption assertions and controlled ZATCA wording).

[3] **"SALIS AUTO — Verified Claims Register"**, `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified\VERIFIED_CLAIMS.md`, lines 62–73 and 106–108 (mechanism-led value language and bilingual sample-data labelling).

[4] **"Marketing department execution brief"**, `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified\.work\marketing-department-build-2026-10-24\execution-brief.md`, lines 9–27 (candidate audience, unapproved commercial scope, Arabic review, and completion boundaries).

[5] **"If I owned the marketing department: the SalisAuto blueprint"**, `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified\outputs\marketing-department-blueprint\SalisAuto-Marketing-Department-Blueprint.md`, lines 95–113 and 150–160 (sales-kit, evidence, sample-data, accessibility, and onboarding expectations).
