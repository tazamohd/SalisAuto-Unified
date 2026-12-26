/** The bulk-import template pack: for every entity the generic importer
 *  accepts (`IMPORT_SPECS` in `data-import.ts`), what each column means, which
 *  are required, the values a coded column accepts, and example rows, in
 *  English and Arabic.
 *
 *  **Why this lives in the contract.** A template that drifts from the
 *  importer is worse than none: a workshop fills a thousand rows against the
 *  wrong header and the server refuses the file. So the column list here is
 *  not restated: it is checked against `IMPORT_SPECS` by
 *  `test/import-templates.test.ts`, and every example row is run through
 *  `validateImportRow`, the same function the server judges a real file with.
 *  The CSV and Excel files under `docs/data-import/templates/` are generated
 *  from this table (`packages/contract/scripts/generate-import-templates.ts`), and the same
 *  test refuses a committed CSV that no longer matches.
 *
 *  **Order matters on a migration.** `order` is the sequence a workshop
 *  imports in: zones before parts (a part names its zone), customers before
 *  vehicles (a vehicle names its owner by phone), departments before
 *  employees. `dependsOn` says which earlier template a column refers to.
 *
 *  **Example rows are examples.** They are clearly named samples so that a
 *  person can see the format; the CSV a workshop fills is the header-only
 *  file. The example file exists to be read, not imported.
 */
import { CANNED_JOB_IMPORT_ENTITY, GENERIC_IMPORT_ENTITIES, IMPORT_SPECS } from './data-import'
import { jobService } from './jobCard'

/** Every entity the pack has a template for: the generic imports, and service
 *  packages, whose rows are the lines of a package rather than records. */
export const TEMPLATE_IMPORT_ENTITIES = [...GENERIC_IMPORT_ENTITIES, CANNED_JOB_IMPORT_ENTITY] as const
export type TemplateImportEntity = (typeof TEMPLATE_IMPORT_ENTITIES)[number]

export interface ImportTemplateColumn {
  /** The header, exactly as the importer reads it. */
  name: string
  required: boolean
  /** What to put in the column, for a person filling the sheet. */
  en: string
  ar: string
  /** The only values a coded column accepts, when it has a fixed list. */
  allowed?: readonly string[]
}

export interface ImportTemplate {
  entity: TemplateImportEntity
  /** The import sequence on a migration, from 1. */
  order: number
  titleEn: string
  titleAr: string
  /** Earlier templates a column of this one refers to. */
  dependsOn: readonly TemplateImportEntity[]
  /** Where this data usually comes from in the system being left behind. */
  sourceEn: string
  sourceAr: string
  columns: readonly ImportTemplateColumn[]
  /** Example rows keyed by header. A missing key is an empty cell. */
  examples: readonly Readonly<Record<string, string>>[]
}

const MONEY_EN = 'Whole number of halalas: SAR 18.40 is 1840. No decimals, no commas, no currency.'
const MONEY_AR = 'عدد صحيح بالهللات: 18.40 ريال تُكتب 1840. بدون كسور أو فواصل أو رمز عملة.'
const DATE_EN = 'Date as YYYY-MM-DD, for example 2026-01-31. Format the Excel column as Text.'
const DATE_AR = 'التاريخ بصيغة YYYY-MM-DD مثل 2026-01-31. اجعل تنسيق العمود في Excel نصًا.'
const PHONE_EN = 'Phone with country code, for example +966 55 123 4567. Format the Excel column as Text so the leading + or 0 is kept.'
const PHONE_AR = 'رقم الجوال مع رمز الدولة مثل ‎+966 55 123 4567. اجعل تنسيق العمود نصًا حتى لا يُحذف + أو الصفر.'

export const IMPORT_TEMPLATES: Readonly<Record<TemplateImportEntity, ImportTemplate>> = {
  warehouseZones: {
    entity: 'warehouseZones',
    order: 1,
    titleEn: 'Warehouse zones',
    titleAr: 'مناطق المستودع',
    dependsOn: [],
    sourceEn: 'Your stock locations, shelves or bins list.',
    sourceAr: 'قائمة مواقع المخزون أو الرفوف أو الخانات.',
    columns: [
      { name: 'code', required: false, en: 'Short code painted on the floor or shelf (up to 16 characters). Left empty, SALIS assigns ZN-0001, ZN-0002…', ar: 'رمز قصير مكتوب على الرف (حتى 16 حرفًا). إن تُرك فارغًا يعطيه النظام رقمًا تلقائيًا.' },
      { name: 'name', required: true, en: 'Zone name.', ar: 'اسم المنطقة.' },
      { name: 'nameAr', required: false, en: 'Zone name in Arabic.', ar: 'اسم المنطقة بالعربية.' },
      { name: 'kind', required: false, en: 'Type of zone.', ar: 'نوع المنطقة.', allowed: ['storage', 'receiving', 'shipping', 'cold', 'hazmat'] },
      { name: 'capacityUnits', required: false, en: 'How many stock units it holds, whole number. 0 means not measured.', ar: 'السعة بعدد الوحدات، عدد صحيح. صفر يعني غير مقاسة.' },
      { name: 'status', required: false, en: 'Defaults to active.', ar: 'الافتراضي active.', allowed: ['active', 'maintenance', 'closed'] },
      { name: 'notes', required: false, en: 'Free text.', ar: 'ملاحظات.' },
    ],
    examples: [
      { code: 'A1', name: 'Shelf A1 (example)', nameAr: 'الرف A1 (مثال)', kind: 'storage', capacityUnits: '400', status: 'active' },
      { code: 'RCV', name: 'Receiving bay (example)', kind: 'receiving' },
    ],
  },
  parts: {
    entity: 'parts',
    order: 2,
    titleEn: 'Parts and opening stock',
    titleAr: 'قطع الغيار والمخزون الافتتاحي',
    dependsOn: ['warehouseZones'],
    sourceEn: 'Item list or stock valuation report, exported with item code, name, sale price, cost and quantity on hand.',
    sourceAr: 'قائمة الأصناف أو تقرير تقييم المخزون، مع رمز الصنف والاسم وسعر البيع والتكلفة والكمية.',
    columns: [
      { name: 'name', required: true, en: 'Part name.', ar: 'اسم القطعة.' },
      { name: 'sku', required: true, en: 'Your item code. Must be unique: a second row with the same SKU is refused.', ar: 'رمز الصنف. يجب ألا يتكرر.' },
      { name: 'priceHalalas', required: true, en: `Sale price. ${MONEY_EN}`, ar: `سعر البيع. ${MONEY_AR}` },
      { name: 'costHalalas', required: true, en: `Cost price. ${MONEY_EN} A part with no cost is refused; enter 0 only if it truly cost nothing.`, ar: `سعر التكلفة. ${MONEY_AR} تُرفض القطعة التي لا تكلفة لها؛ أدخل 0 فقط إذا لم تكلّف شيئًا.` },
      { name: 'reorderLevel', required: false, en: 'Quantity at which to reorder, whole number. Defaults to 0.', ar: 'حد إعادة الطلب، عدد صحيح. الافتراضي 0.' },
      { name: 'backorderable', required: false, en: 'May it be sold when out of stock: true or false. Defaults to false.', ar: 'هل يُباع عند نفاد المخزون: true أو false.', allowed: ['true', 'false'] },
      { name: 'openingStock', required: false, en: 'Quantity on hand today, whole number. Later changes are stock movements, not re-imports.', ar: 'الكمية الموجودة اليوم، عدد صحيح. أي تغيير لاحق يكون حركة مخزون.' },
      { name: 'zoneCode', required: false, en: 'Code of a warehouse zone already in SALIS (import zones first).', ar: 'رمز منطقة مستودع موجودة مسبقًا (استورد المناطق أولًا).' },
    ],
    examples: [
      { name: 'Oil filter (example)', sku: 'EX-OF-1001', priceHalalas: '4500', costHalalas: '2800', reorderLevel: '10', backorderable: 'false', openingStock: '25', zoneCode: 'A1' },
      { name: 'Brake pads front (example)', sku: 'EX-BP-2002', priceHalalas: '18400', costHalalas: '11500', openingStock: '4' },
    ],
  },
  suppliers: {
    entity: 'suppliers',
    order: 3,
    titleEn: 'Suppliers',
    titleAr: 'الموردون',
    dependsOn: [],
    sourceEn: 'Vendor or supplier list from the purchasing or accounting system.',
    sourceAr: 'قائمة الموردين من نظام المشتريات أو المحاسبة.',
    columns: [
      { name: 'code', required: false, en: 'Your supplier code (up to 32 characters, unique). Left empty, SALIS assigns one.', ar: 'رمز المورد (حتى 32 حرفًا، غير مكرر). إن تُرك فارغًا يُعطى رمزًا تلقائيًا.' },
      { name: 'name', required: true, en: 'Supplier name.', ar: 'اسم المورد.' },
      { name: 'nameAr', required: false, en: 'Supplier name in Arabic.', ar: 'اسم المورد بالعربية.' },
      { name: 'contactName', required: false, en: 'Contact person.', ar: 'الشخص المسؤول.' },
      { name: 'contactPhone', required: false, en: PHONE_EN, ar: PHONE_AR },
      { name: 'contactEmail', required: false, en: 'Email address.', ar: 'البريد الإلكتروني.' },
      { name: 'status', required: false, en: 'Defaults to active.', ar: 'الافتراضي active.', allowed: ['active', 'inactive'] },
      { name: 'notes', required: false, en: 'Free text.', ar: 'ملاحظات.' },
    ],
    examples: [
      { code: 'EX-SUP-01', name: 'Example Auto Parts Trading', nameAr: 'مثال لتجارة قطع الغيار', contactName: 'Sales desk', contactPhone: '+966 11 000 0000', status: 'active' },
      { name: 'Example Lubricants Co.' },
    ],
  },
  customers: {
    entity: 'customers',
    order: 4,
    titleEn: 'Customers',
    titleAr: 'العملاء',
    dependsOn: [],
    sourceEn: 'Customer or contact list, with name and mobile number.',
    sourceAr: 'قائمة العملاء مع الاسم ورقم الجوال.',
    columns: [
      { name: 'name', required: true, en: 'Customer name.', ar: 'اسم العميل.' },
      { name: 'phone', required: true, en: `${PHONE_EN} Must be unique: it is how vehicles find their owner.`, ar: `${PHONE_AR} يجب ألا يتكرر، فبه تُربط المركبات بمالكها.` },
      { name: 'email', required: false, en: 'Email address.', ar: 'البريد الإلكتروني.' },
      { name: 'type', required: false, en: 'Defaults to individual.', ar: 'الافتراضي individual.', allowed: ['individual', 'fleet'] },
      { name: 'notes', required: false, en: 'Free text.', ar: 'ملاحظات.' },
    ],
    examples: [
      { name: 'Example Customer One', phone: '+966 55 000 0001', email: 'one@example.com', type: 'individual' },
      { name: 'Example Fleet Customer', phone: '+966 55 000 0002', type: 'fleet', notes: 'Pays monthly' },
    ],
  },
  vehicles: {
    entity: 'vehicles',
    order: 5,
    titleEn: 'Vehicles',
    titleAr: 'المركبات',
    dependsOn: ['customers'],
    sourceEn: 'Vehicle register, with plate, make and model, VIN, mileage and the owner\'s phone.',
    sourceAr: 'سجل المركبات مع اللوحة والطراز ورقم الهيكل والعداد وجوال المالك.',
    columns: [
      { name: 'plate', required: true, en: 'Plate number (3 to 16 characters). Must be unique.', ar: 'رقم اللوحة (3 إلى 16 حرفًا). يجب ألا يتكرر.' },
      { name: 'makeModel', required: true, en: 'Make, model and year as one label, for example Toyota Camry 2022.', ar: 'الصنع والطراز والسنة في نص واحد مثل Toyota Camry 2022.' },
      { name: 'vehicleBrand', required: false, en: 'Brand alone, for example Toyota.', ar: 'الصانع فقط مثل Toyota.' },
      { name: 'vehicleModel', required: false, en: 'Model alone, for example Camry.', ar: 'الطراز فقط مثل Camry.' },
      { name: 'vehicleYear', required: false, en: 'Model year, four digits.', ar: 'سنة الصنع بأربعة أرقام.' },
      { name: 'customerPhone', required: false, en: 'Phone of a customer already in SALIS (import customers first). Links the vehicle to that customer.', ar: 'جوال عميل موجود مسبقًا (استورد العملاء أولًا). يربط المركبة بالعميل.' },
      { name: 'customerId', required: false, en: 'SALIS customer id. Leave empty when migrating; use customerPhone instead. Do not fill both.', ar: 'معرّف العميل في النظام. اتركه فارغًا عند الترحيل واستخدم customerPhone. لا تملأ الاثنين.' },
      { name: 'ownerName', required: false, en: 'Owner name, kept when the owner is not a customer record.', ar: 'اسم المالك إن لم يكن عميلًا مسجلًا.' },
      { name: 'vin', required: false, en: '17-character VIN (no I, O or Q). Must be unique.', ar: 'رقم الهيكل من 17 خانة (بدون I أو O أو Q). يجب ألا يتكرر.' },
      { name: 'mileageKm', required: false, en: 'Odometer in km, whole number. Defaults to 0.', ar: 'قراءة العداد بالكيلومتر، عدد صحيح.' },
      { name: 'tankCapacityLitres', required: false, en: 'Tank size in litres, a dot for decimals (41.5, not 41,5).', ar: 'سعة الخزان باللتر، والفاصلة العشرية نقطة (41.5).' },
      { name: 'status', required: false, en: 'Defaults to active.', ar: 'الافتراضي active.', allowed: ['active', 'service', 'inactive'] },
    ],
    examples: [
      { plate: 'EXA 1001', makeModel: 'Toyota Camry 2022', vehicleBrand: 'Toyota', vehicleModel: 'Camry', vehicleYear: '2022', customerPhone: '+966 55 000 0001', mileageKm: '48200', tankCapacityLitres: '60', status: 'active' },
      { plate: 'EXA 1002', makeModel: 'Hyundai Elantra 2020', ownerName: 'Example Walk-in Owner', mileageKm: '91000' },
    ],
  },
  fleets: {
    entity: 'fleets',
    order: 6,
    titleEn: 'Fleet contracts',
    titleAr: 'عقود الأساطيل',
    dependsOn: [],
    sourceEn: 'Corporate or fleet account list with contract dates and value.',
    sourceAr: 'قائمة حسابات الشركات والأساطيل مع تواريخ العقود وقيمتها.',
    columns: [
      { name: 'name', required: true, en: 'Fleet or company name.', ar: 'اسم الأسطول أو الشركة.' },
      { name: 'contractStatus', required: false, en: 'Defaults to active.', ar: 'الافتراضي active.', allowed: ['active', 'renewal', 'expired', 'suspended'] },
      { name: 'contractType', required: false, en: 'Contract tier.', ar: 'نوع العقد.', allowed: ['standard', 'premium', 'enterprise', 'custom'] },
      { name: 'contractValueHalalas', required: false, en: `Contract value. ${MONEY_EN}`, ar: `قيمة العقد. ${MONEY_AR}` },
      { name: 'contractStartDate', required: false, en: DATE_EN, ar: DATE_AR },
      { name: 'contractEndDate', required: false, en: DATE_EN, ar: DATE_AR },
      { name: 'renewalDate', required: false, en: DATE_EN, ar: DATE_AR },
      { name: 'contactName', required: false, en: 'Contact person.', ar: 'الشخص المسؤول.' },
      { name: 'contactPhone', required: false, en: PHONE_EN, ar: PHONE_AR },
      { name: 'contactEmail', required: false, en: 'Email address.', ar: 'البريد الإلكتروني.' },
    ],
    examples: [
      { name: 'Example Logistics Fleet', contractStatus: 'active', contractType: 'standard', contractValueHalalas: '12000000', contractStartDate: '2026-01-01', contractEndDate: '2026-12-31', contactPhone: '+966 50 000 0003' },
    ],
  },
  departments: {
    entity: 'departments',
    order: 7,
    titleEn: 'Departments',
    titleAr: 'الأقسام',
    dependsOn: [],
    sourceEn: 'Your organisation chart or HR department list.',
    sourceAr: 'الهيكل التنظيمي أو قائمة الأقسام.',
    columns: [
      { name: 'name', required: true, en: 'Department name.', ar: 'اسم القسم.' },
      { name: 'head', required: false, en: 'Name of the head of department.', ar: 'اسم رئيس القسم.' },
      { name: 'headcount', required: false, en: 'Number of staff, whole number. Defaults to 0.', ar: 'عدد الموظفين، عدد صحيح.' },
      { name: 'costCenter', required: false, en: 'Cost centre code.', ar: 'رمز مركز التكلفة.' },
      { name: 'branchLabel', required: false, en: 'Branch name, as text.', ar: 'اسم الفرع كنص.' },
    ],
    examples: [
      { name: 'Mechanical (example)', head: 'Workshop manager', headcount: '6', costCenter: 'CC-100' },
      { name: 'Front desk (example)', headcount: '2' },
    ],
  },
  employees: {
    entity: 'employees',
    order: 8,
    titleEn: 'Employees',
    titleAr: 'الموظفون',
    dependsOn: [],
    sourceEn: 'HR or payroll staff list.',
    sourceAr: 'قائمة الموظفين من نظام الموارد البشرية أو الرواتب.',
    columns: [
      { name: 'employeeNumber', required: false, en: 'Your staff number (unique). Left empty, SALIS assigns EMP-0001, EMP-0002…', ar: 'الرقم الوظيفي (غير مكرر). إن تُرك فارغًا يُعطى رقمًا تلقائيًا.' },
      { name: 'name', required: true, en: 'Full name.', ar: 'الاسم الكامل.' },
      { name: 'nameAr', required: false, en: 'Full name in Arabic.', ar: 'الاسم الكامل بالعربية.' },
      { name: 'title', required: false, en: 'Job title.', ar: 'المسمى الوظيفي.' },
      { name: 'hireDate', required: false, en: DATE_EN, ar: DATE_AR },
      { name: 'status', required: false, en: 'Defaults to active.', ar: 'الافتراضي active.', allowed: ['active', 'on_leave', 'terminated'] },
      { name: 'salaryHalalas', required: true, en: `Monthly salary. ${MONEY_EN}`, ar: `الراتب الشهري. ${MONEY_AR}` },
    ],
    examples: [
      { employeeNumber: 'EX-001', name: 'Example Technician', nameAr: 'فني (مثال)', title: 'Senior technician', hireDate: '2024-03-01', status: 'active', salaryHalalas: '650000' },
      { name: 'Example Service Advisor', salaryHalalas: '550000' },
    ],
  },
  leads: {
    entity: 'leads',
    order: 9,
    titleEn: 'Sales leads',
    titleAr: 'العملاء المحتملون',
    dependsOn: [],
    sourceEn: 'CRM or sales pipeline export.',
    sourceAr: 'تصدير من نظام إدارة علاقات العملاء أو قائمة المبيعات.',
    columns: [
      { name: 'name', required: true, en: 'Lead name.', ar: 'اسم العميل المحتمل.' },
      { name: 'company', required: false, en: 'Company.', ar: 'الشركة.' },
      { name: 'valueHalalas', required: false, en: `Expected value. ${MONEY_EN}`, ar: `القيمة المتوقعة. ${MONEY_AR}` },
      { name: 'source', required: false, en: 'Where the lead came from, for example website or referral.', ar: 'مصدر العميل مثل الموقع أو التوصية.' },
      { name: 'stage', required: false, en: 'Pipeline stage (up to 32 characters). Defaults to new.', ar: 'مرحلة البيع. الافتراضي new.' },
      { name: 'leadDate', required: false, en: DATE_EN, ar: DATE_AR },
      { name: 'score', required: false, en: 'Score from 0 to 100.', ar: 'التقييم من 0 إلى 100.' },
    ],
    examples: [
      { name: 'Example Lead', company: 'Example Rentals', valueHalalas: '2500000', source: 'referral', stage: 'new', leadDate: '2026-11-01', score: '60' },
    ],
  },
  towProviders: {
    entity: 'towProviders',
    order: 10,
    titleEn: 'Tow providers',
    titleAr: 'مزودو السطحات',
    dependsOn: [],
    sourceEn: 'Your list of towing companies.',
    sourceAr: 'قائمة شركات السطحات التي تتعامل معها.',
    columns: [
      { name: 'name', required: true, en: 'Company name.', ar: 'اسم الشركة.' },
      { name: 'phone', required: false, en: 'Phone (up to 24 characters).', ar: 'رقم الهاتف (حتى 24 خانة).' },
      { name: 'status', required: false, en: 'Defaults to active.', ar: 'الافتراضي active.', allowed: ['active', 'inactive'] },
      { name: 'notes', required: false, en: 'Free text.', ar: 'ملاحظات.' },
    ],
    examples: [{ name: 'Example Towing Services', phone: '+966 50 000 0004', status: 'active' }],
  },
  [CANNED_JOB_IMPORT_ENTITY]: {
    entity: CANNED_JOB_IMPORT_ENTITY,
    order: 11,
    titleEn: 'Services and labour fees',
    titleAr: 'الخدمات وأجور العمل',
    dependsOn: [],
    sourceEn: 'Your service menu or labour price list, with the parts each service includes.',
    sourceAr: 'قائمة الخدمات أو أسعار أجور العمل، مع القطع التي تشملها كل خدمة.',
    columns: [
      { name: 'name', required: true, en: 'Service name. One row per labour fee or part: rows with the same name form one service.', ar: 'اسم الخدمة. صف واحد لكل أجر عمل أو قطعة: الصفوف التي تحمل الاسم نفسه تشكّل خدمة واحدة.' },
      { name: 'nameAr', required: false, en: 'Service name in Arabic. Fill it on the first row of the service.', ar: 'اسم الخدمة بالعربية. اكتبه في الصف الأول من الخدمة.' },
      { name: 'category', required: false, en: 'Category, for example Maintenance. Fill it on the first row of the service.', ar: 'الفئة مثل الصيانة. اكتبها في الصف الأول من الخدمة.' },
      { name: 'description', required: false, en: 'What the service covers. Fill it on the first row of the service.', ar: 'ما تشمله الخدمة. اكتبه في الصف الأول من الخدمة.' },
      { name: 'service', required: false, en: 'The job card service this is the standard package for. Fill it on the first row of the service.', ar: 'نوع الخدمة في أمر العمل الذي تُعد هذه باقته القياسية. اكتبه في الصف الأول من الخدمة.', allowed: jobService.options },
      { name: 'standardMinutes', required: false, en: 'Standard job time in minutes, whole number. Needs service, and only one package may state it for each service.', ar: 'الوقت القياسي للعمل بالدقائق، عدد صحيح. يتطلب تعبئة service، ولا يحدده إلا باقة واحدة لكل نوع خدمة.' },
      { name: 'lineDescription', required: true, en: 'What this row charges for: the labour or the part.', ar: 'ما يُحتسب في هذا الصف: أجر العمل أو القطعة.' },
      { name: 'lineDescriptionAr', required: false, en: 'The same description in Arabic.', ar: 'الوصف نفسه بالعربية.' },
      { name: 'lineKind', required: false, en: 'Defaults to labour.', ar: 'الافتراضي labour (أجر عمل).', allowed: ['labour', 'part'] },
      { name: 'qty', required: true, en: 'Hours for a labour fee, or quantity for a part. A decimal point is allowed: 0.5.', ar: 'عدد الساعات لأجر العمل، أو الكمية للقطعة. يُسمح بالكسر العشري: 0.5.' },
      { name: 'unitPriceHalalas', required: true, en: `Hourly rate for a labour fee, or unit price for a part. ${MONEY_EN}`, ar: `أجر الساعة لأجر العمل، أو سعر الوحدة للقطعة. ${MONEY_AR}` },
      { name: 'partSku', required: false, en: 'Item code of the part, on a part row.', ar: 'رمز الصنف، في صف القطعة.' },
    ],
    examples: [
      { name: 'Major service (example)', nameAr: 'صيانة شاملة (مثال)', category: 'Maintenance', description: 'Oil, filter and inspection', lineDescription: 'Labour - major service', lineDescriptionAr: 'أجر عمل - صيانة شاملة', lineKind: 'labour', qty: '1.5', unitPriceHalalas: '12000' },
      { name: 'Major service (example)', lineDescription: 'Oil filter', lineKind: 'part', qty: '1', unitPriceHalalas: '4500', partSku: 'EX-OF-1001' },
      { name: 'Diagnostic scan (example)', category: 'Diagnostics', lineDescription: 'Labour - scan', qty: '0.5', unitPriceHalalas: '20000' },
    ],
  },
}

/** The templates in migration order. */
export function importTemplatesInOrder(): ImportTemplate[] {
  return TEMPLATE_IMPORT_ENTITIES.map((entity) => IMPORT_TEMPLATES[entity]).sort((a, b) => a.order - b.order)
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) || value !== value.trim() ? `"${value.replace(/"/g, '""')}"` : value
}

/** The template as a CSV the importer accepts: a UTF-8 byte-order mark (so
 *  Excel opens Arabic text correctly), the header, and — when `examples` is
 *  set — the example rows. CRLF line ends, as Excel writes them. */
export function importTemplateCsv(entity: TemplateImportEntity, options: { examples?: boolean } = {}): string {
  const template = IMPORT_TEMPLATES[entity]
  const headers = IMPORT_SPECS[entity].columns.map((c) => c.name)
  const lines = [headers.map(csvCell).join(',')]
  if (options.examples) {
    for (const row of template.examples) lines.push(headers.map((h) => csvCell(row[h] ?? '')).join(','))
  }
  return `﻿${lines.join('\r\n')}\r\n`
}
