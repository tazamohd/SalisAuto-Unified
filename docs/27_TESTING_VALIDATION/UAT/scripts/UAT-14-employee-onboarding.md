# UAT-14 — Employee onboarding

**تعيين موظف جديد**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-14 |
| Golden path | Employee onboarding (Golden Path 14) |
| Spec reference | `app/e2e/employee-onboarding.spec.ts` |
| Roles and logins | `hr@uat.salisauto.test` (role `hr`; demo-database equivalent `hr@salisauto.sa`). Salary-visibility check: `advisor@uat.salisauto.test` (role `advisor`; demo equivalent `advisor@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Departments **Workshop**, **Front Office**, **Finance**. Four staff records: UAT Technician, UAT Technician Two, UAT Service Advisor, UAT Accountant. Courses: Workplace Safety Essentials, Customer Communication Skills, Electrical Systems Overview. |
| Time needed | About 20 minutes |

## Preconditions / الشروط المسبقة

- EN: Use an invented name for the new employee (for example `UAT New Hire`). Salaries are synthetic.
- AR: استخدم اسمًا مُختلَقًا للموظف الجديد (مثل `UAT New Hire`). الرواتب وهمية.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `hr@uat.salisauto.test` and open **HR & Payroll**. | سجّل الدخول بحساب `hr@uat.salisauto.test` وافتح «الموارد البشرية والرواتب». | The **HR & Payroll** hub opens. | تُفتح صفحة «الموارد البشرية والرواتب». | | |
| 2 | Open **Staff Directory** (`/staff-directory`). | افتح «دليل الموظفين» (`/staff-directory`). | The four UAT staff records are listed with their department, status and salary. | تظهر سجلات الموظفين الأربعة مع القسم والحالة والراتب. | | |
| 3 | Select **Add employee**. Enter **Name** `UAT New Hire`, a job title `Technician`, **Department** Workshop and **Monthly salary (SAR)** `5500`. Save. | اختر «إضافة موظف». أدخل «الاسم» `UAT New Hire`، والمسمى الوظيفي `Technician`، و«القسم» Workshop، و«الراتب الشهري (SAR)» `5500`، ثم احفظ. | **Employee added** appears; the new employee is listed in Workshop with an employee number issued by the system. | تظهر رسالة «تمت إضافة الموظف»، ويظهر الموظف الجديد في قسم Workshop برقم موظف يُصدره النظام. | | Employee number: |
| 4 | In Arabic, read the label of the job-title column and field. | في الواجهة العربية، اقرأ تسمية عمود وحقل المسمى الوظيفي. | The label means "job title" (for example «المسمى الوظيفي»), not "address" or "heading". | تعني التسمية «المسمى الوظيفي» لا «العنوان». | | Write the label you see. |
| 5 | Open **Staff Scheduling** (`/staff-scheduling`) and add a shift for UAT New Hire tomorrow, 08:00–16:00. | افتح «جدولة الموظفين» (`/staff-scheduling`) وأضف نوبة للموظف UAT New Hire غدًا من 08:00 إلى 16:00. | The shift appears on tomorrow's schedule. A second shift for the same person overlapping it is refused. | تظهر النوبة في جدول الغد، وتُرفض أي نوبة ثانية للشخص نفسه تتداخل معها. | | |
| 6 | Open **Timesheets** (`/timesheet-management`). | افتح «كشوف الدوام» (`/timesheet-management`). | The page opens; with no timesheets yet it says **No timesheets to show**. | تُفتح الصفحة، وفي غياب كشوف الدوام تعرض «لا توجد جداول دوام للعرض». | | |
| 7 | Open **Leave Requests** (`/leave-requests`). | افتح «طلبات الإجازة» (`/leave-requests`). | The page opens without an error; a new tenant has no leave requests. | تُفتح الصفحة دون خطأ، ولا توجد طلبات إجازة في البيئة الجديدة. | | |
| 8 | Open **Training** (`/training-lms`). | افتح «التدريب» (`/training-lms`). | **Learning Management** shows **Total Courses** and the catalogue, including **Workplace Safety Essentials**. | تعرض صفحة «إدارة التعلّم» «إجمالي الدورات» والكتالوج، ومنه «أساسيات السلامة في مكان العمل». | | |
| 9 | Open **Staff Performance Review** (`/staff-performance-review`). | افتح «تقييم أداء الموظفين» (`/staff-performance-review`). | The page opens; a new tenant has no reviews or criteria yet and says so. | تُفتح الصفحة، ولا توجد تقييمات أو معايير بعد في البيئة الجديدة، وتوضح الصفحة ذلك. | | |
| 10 | Open **Payroll Management** (`/payroll-management`). | افتح «إدارة الرواتب» (`/payroll-management`). | **Payroll Management** opens; no payroll run exists yet. | تُفتح «إدارة الرواتب»، ولا توجد مسيّرات رواتب بعد. | | |
| 11 | Sign out. Sign in as `advisor@uat.salisauto.test` and try to open `/staff-directory`. | سجّل الخروج، ثم سجّل الدخول بحساب `advisor@uat.salisauto.test` وحاول فتح `/staff-directory`. | The advisor is sent to **Unauthorized** («You don't have permission to access this page.») — salaries are not visible to this role. | يُحوَّل مستشار الخدمة إلى صفحة «غير مصرح» («ليس لديك إذن للوصول إلى هذه الصفحة.»)، فالرواتب غير مرئية لهذا الدور. | | |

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
