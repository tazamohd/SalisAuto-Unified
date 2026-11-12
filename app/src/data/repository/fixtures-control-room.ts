/* The Control Room's demo data: what the console shows in a build with no
 * API (`VITE_API_URL` unset), where every shell carries the Demo badge.
 *
 * The content is the approved design's own (SALIS AUTO — Control Room,
 * CRHome.*): the ZATCA delay incident INC-26-031, Al-Fahd's ticket, the
 * Al-Nokhba sign-up, the Al-Itqan upgrade, the Al-Najm refund. Nothing here is
 * ever shown in a live build — `apis-control-room.ts` reads the server there
 * and says plainly what the server does not serve yet.
 *
 * Times are seeded relative to the moment the demo store is created, so an
 * SLA that the design shows with 22 minutes left still has 22 minutes left
 * when the screen opens, on any day.
 *
 * Screen agents ADD rows for their screen here (a new `seed…` block at the
 * end) and keep the existing ids stable: other screens link to them. */
import type {
  CrBillingSummary,
  CrChurnRisk,
  CrComponentHealthRow,
  CrIncidentRow,
  CrPlatformToday,
  CrRequestRow,
  CrRequestTracking,
  CrReviewCheck,
  CrSignupReview,
  CrStaffRow,
  CrTenantRow,
  CrTicketRow,
} from './rows-control-room'

export interface CrDemoData {
  staff: CrStaffRow[]
  tenants: CrTenantRow[]
  tickets: CrTicketRow[]
  requests: CrRequestRow[]
  incidents: CrIncidentRow[]
  components: CrComponentHealthRow[]
  today: CrPlatformToday
  billing: CrBillingSummary
  churn: CrChurnRisk
  /** The home queue, in the order the design lists it: `kind:id` of the
   *  record each line is about. */
  queue: readonly string[]
  // Control Room · requests group
  requestsGroup: CrRequestsGroupDemo
}

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

export function seedControlRoom(now: Date = new Date()): CrDemoData {
  const at = (offsetMs: number) => new Date(now.getTime() + offsetMs).toISOString()
  /** Today at a wall-clock time, in the operator's own zone. */
  const todayAt = (hours: number, minutes: number) => {
    const d = new Date(now)
    d.setHours(hours, minutes, 0, 0)
    return d.toISOString()
  }

  const staff: CrStaffRow[] = [
    { id: 'st-faisal', name: 'Faisal Al-Otaibi', nameAr: 'فيصل العتيبي', role: 'lead', onCall: true },
    { id: 'st-reem', name: 'Reem Al-Shahri', nameAr: 'ريم الشهري', role: 'support', onCall: false },
    { id: 'st-noura', name: 'Noura Al-Qahtani', nameAr: 'نورة القحطاني', role: 'billing', onCall: false },
    { id: 'st-omar', name: 'Omar Al-Harbi', nameAr: 'عمر الحربي', role: 'success', onCall: false },
  ]

  const tenant = (
    id: string,
    name: string,
    nameAr: string,
    city: string,
    cityAr: string,
    plan: CrTenantRow['plan'],
    branches: number,
    users: number,
    mrrHalalas: number,
    lastActiveDaysAgo: number,
    createdDaysAgo: number,
  ): CrTenantRow => ({
    id,
    name,
    nameAr,
    city,
    cityAr,
    plan,
    status: 'active',
    branches,
    users: { total: users, active: users },
    mrrHalalas,
    lastActiveAt: at(-lastActiveDaysAgo * DAY),
    createdAt: at(-createdDaysAgo * DAY),
  })

  const tenants: CrTenantRow[] = [
    tenant('t-alfahd', 'Al-Fahd Auto Workshop', 'ورشة الفهد لصيانة السيارات', 'Riyadh', 'الرياض', 'growth', 2, 14, 198_000, 0, 410),
    tenant('t-alwisam', 'Al-Wisam Cars Workshop', 'ورشة الوسام للسيارات', 'Riyadh', 'الرياض', 'growth', 1, 9, 99_000, 0, 322),
    tenant('t-alnajm', 'Al-Najm Workshop', 'ورشة النجم', 'Dammam', 'الدمام', 'starter', 1, 4, 49_000, 1, 188),
    tenant('t-alrayyan', 'Al-Rayyan Workshop', 'ورشة الريان', 'Jeddah', 'جدة', 'starter', 1, 5, 49_000, 0, 260),
    tenant('t-alitqan', 'Al-Itqan Group', 'مجموعة الإتقان', 'Riyadh', 'الرياض', 'growth', 6, 41, 594_000, 0, 530),
    tenant('t-aldiqqa', 'Al-Diqqa Auto Centre', 'مركز الدقة لصيانة السيارات', 'Jeddah', 'جدة', 'enterprise', 4, 33, 596_000, 0, 615),
    // No sign-in for a week or more — the nine in «9 منشآت في خطر الإلغاء».
    tenant('t-alsahm', 'Al-Sahm Workshop', 'ورشة السهم', 'Buraidah', 'بريدة', 'starter', 1, 3, 49_000, 9, 140),
    tenant('t-alsaqr', 'Al-Saqr Workshop', 'ورشة الصقر', 'Taif', 'الطائف', 'starter', 1, 2, 49_000, 12, 96),
    tenant('t-alwaha', 'Al-Waha Auto Centre', 'مركز الواحة للسيارات', 'Al-Ahsa', 'الأحساء', 'growth', 2, 8, 198_000, 8, 230),
    tenant('t-albairaq', 'Al-Bairaq Workshop', 'ورشة البيرق', 'Abha', 'أبها', 'starter', 1, 3, 49_000, 15, 75),
    tenant('t-almasar', 'Al-Masar Workshop', 'ورشة المسار', 'Tabuk', 'تبوك', 'starter', 1, 2, 49_000, 21, 64),
    tenant('t-alrukn', 'Golden Corner Workshop', 'ورشة الركن الذهبي', 'Hail', 'حائل', 'starter', 1, 4, 49_000, 7, 120),
    tenant('t-alnakheel', 'Al-Nakheel Workshop', 'ورشة النخيل', 'Unaizah', 'عنيزة', 'growth', 1, 6, 99_000, 10, 205),
    tenant('t-alofuq', 'Al-Ofuq Workshop', 'ورشة الأفق', 'Jubail', 'الجبيل', 'starter', 1, 3, 49_000, 18, 58),
    tenant('t-alshorouq', 'Al-Shorouq Workshop', 'ورشة الشروق', 'Jazan', 'جازان', 'starter', 1, 2, 49_000, 11, 47),
  ]

  const incidents: CrIncidentRow[] = [
    {
      id: 'inc-26-031',
      code: 'INC-26-031',
      title: 'Invoices delayed reaching ZATCA',
      titleAr: 'تأخر إرسال الفواتير للهيئة',
      component: 'zatca',
      status: 'investigating',
      severity: 1,
      affectedTenants: 17,
      startedAt: todayAt(9, 12),
      leadId: 'st-faisal',
      updatesSent: 1,
      lastUpdateAt: todayAt(9, 40),
    },
    {
      id: 'inc-26-030',
      code: 'INC-26-030',
      title: 'WhatsApp reminders queued for 40 minutes',
      titleAr: 'تأخر رسائل تذكير واتساب 40 دقيقة',
      component: 'whatsapp',
      status: 'resolved',
      severity: 2,
      affectedTenants: 32,
      startedAt: at(-3 * DAY),
      leadId: 'st-faisal',
      updatesSent: 3,
      lastUpdateAt: at(-3 * DAY + 70 * MINUTE),
    },
  ]

  const ticket = (
    row: Omit<CrTicketRow, 'status' | 'assigneeId' | 'assigneeName' | 'incidentId'> & Partial<CrTicketRow>,
  ): CrTicketRow => ({
    status: 'open',
    assigneeId: null,
    /* A listed staff holder is rendered from `staff` by id, in the reader's
     * language; the name is only for a holder who is not on that list. */
    assigneeName: null,
    incidentId: null,
    ...row,
  })

  const tickets: CrTicketRow[] = [
    ticket({ id: 'tck-26-1842', code: 'TCK-26-1842', subject: 'الفواتير لا تصل للهيئة منذ الصباح', requesterKind: 'tenant', tenantId: 't-alfahd', requesterName: 'Al-Fahd Auto Workshop', requesterNameAr: 'ورشة الفهد', channel: 'whatsapp', priority: 'P1', category: 'invoicing', status: 'new', slaDueAt: at(22 * MINUTE), createdAt: todayAt(9, 31) }),
    ticket({ id: 'tck-26-1839', code: 'TCK-26-1839', subject: 'وصلتني رسالة فاتورة لا تخصني', requesterKind: 'individual', tenantId: null, requesterName: 'Ahmed Al-Rashid', requesterNameAr: 'أحمد الراشد', channel: 'whatsapp', priority: 'P2', category: 'privacy', status: 'new', slaDueAt: at(100 * MINUTE), createdAt: todayAt(8, 55) }),
    ticket({ id: 'tck-26-1840', code: 'TCK-26-1840', subject: 'تقرير الإغلاق اليومي لا يطابق الصندوق', requesterKind: 'tenant', tenantId: 't-alrayyan', requesterName: 'Al-Rayyan Workshop', requesterNameAr: 'ورشة الريان', channel: 'phone', priority: 'P2', category: 'reports', assigneeId: 'st-reem', slaDueAt: at(55 * MINUTE), createdAt: todayAt(9, 5) }),
    ticket({ id: 'tck-26-1837', code: 'TCK-26-1837', subject: 'فني جديد لا يستطيع تسجيل الدخول', requesterKind: 'tenant', tenantId: 't-aldiqqa', requesterName: 'Al-Diqqa Auto Centre', requesterNameAr: 'مركز الدقة', channel: 'email', priority: 'P2', category: 'access', assigneeId: 'st-reem', slaDueAt: at(70 * MINUTE), createdAt: todayAt(8, 20) }),
    ticket({ id: 'tck-26-1835', code: 'TCK-26-1835', subject: 'كيف أضيف فرعاً جديداً للحساب؟', requesterKind: 'tenant', tenantId: 't-alitqan', requesterName: 'Al-Itqan Group', requesterNameAr: 'مجموعة الإتقان', channel: 'in_app', priority: 'P3', category: 'other', slaDueAt: at(6 * 60 * MINUTE), createdAt: todayAt(7, 48) }),
    ticket({ id: 'tck-26-1831', code: 'TCK-26-1831', subject: 'تغيير بريد الفوترة', requesterKind: 'tenant', tenantId: 't-alnajm', requesterName: 'Al-Najm Workshop', requesterNameAr: 'ورشة النجم', channel: 'email', priority: 'P3', category: 'billing', status: 'resolved', assigneeId: 'st-noura', slaDueAt: at(-DAY), createdAt: at(-2 * DAY) }),
  ]

  const request = (row: Omit<CrRequestRow, 'status' | 'autoChecksPassed' | 'needsSecondApproval' | 'bulkEligible' | 'discountPct' | 'detail' | 'requestedById' | 'plan' | 'branches' | 'amountHalalas' | 'city' | 'cityAr'> & Partial<CrRequestRow>): CrRequestRow => ({
    status: 'pending',
    plan: null,
    branches: null,
    amountHalalas: null,
    discountPct: null,
    detail: null,
    requestedById: null,
    city: null,
    cityAr: null,
    autoChecksPassed: true,
    needsSecondApproval: false,
    bulkEligible: false,
    ...row,
  })

  const requests: CrRequestRow[] = [
    request({ id: 'req-26-0412', code: 'REQ-26-0412', kind: 'signup', tenantId: null, tenantName: 'Al-Nokhba Auto Maintenance Centre', tenantNameAr: 'مركز النخبة لصيانة السيارات', city: 'Jeddah', cityAr: 'جدة', plan: 'growth', branches: 3, amountHalalas: 297_000, createdAt: todayAt(8, 2) }),
    request({ id: 'req-26-0409', code: 'REQ-26-0409', kind: 'upgrade', tenantId: 't-alitqan', tenantName: 'Al-Itqan Group', tenantNameAr: 'مجموعة الإتقان', plan: 'enterprise', branches: 6, amountHalalas: 760_000, discountPct: 15, needsSecondApproval: true, createdAt: at(-DAY) }),
    request({ id: 'req-26-0411', code: 'REQ-26-0411', kind: 'customization', tenantId: 't-alwisam', tenantName: 'Al-Wisam Cars Workshop', tenantNameAr: 'ورشة الوسام للسيارات', detail: 'قالب الفاتورة بالشعار واللون الكحلي', bulkEligible: true, createdAt: todayAt(7, 30) }),
    request({ id: 'req-26-0405', code: 'REQ-26-0405', kind: 'refund', tenantId: 't-alnajm', tenantName: 'Al-Najm Workshop', tenantNameAr: 'ورشة النجم', amountHalalas: 99_000, requestedById: 'st-noura', needsSecondApproval: true, createdAt: at(-DAY) }),
    request({ id: 'req-26-0410', code: 'REQ-26-0410', kind: 'customization', tenantId: 't-alfahd', tenantName: 'Al-Fahd Auto Workshop', tenantNameAr: 'ورشة الفهد لصيانة السيارات', detail: 'إضافة رقم جوال ثانٍ في تذييل الفاتورة', bulkEligible: true, createdAt: at(-DAY) }),
    request({ id: 'req-26-0408', code: 'REQ-26-0408', kind: 'customization', tenantId: 't-aldiqqa', tenantName: 'Al-Diqqa Auto Centre', tenantNameAr: 'مركز الدقة لصيانة السيارات', detail: 'بنود العمل قبل قطع الغيار في عرض السعر', bulkEligible: true, createdAt: at(-2 * DAY) }),
    request({ id: 'req-26-0407', code: 'REQ-26-0407', kind: 'customization', tenantId: 't-alrayyan', tenantName: 'Al-Rayyan Workshop', tenantNameAr: 'ورشة الريان', detail: 'شعار الورشة في رسالة تذكير الموعد', bulkEligible: true, createdAt: at(-2 * DAY) }),
    request({ id: 'req-26-0406', code: 'REQ-26-0406', kind: 'customization', tenantId: 't-alsaqr', tenantName: 'Al-Saqr Workshop', tenantNameAr: 'ورشة الصقر', detail: 'حقل رقم أمر الشراء للأساطيل في رأس الفاتورة', createdAt: at(-3 * DAY) }),
    request({ id: 'req-26-0413', code: 'REQ-26-0413', kind: 'signup', tenantId: null, tenantName: 'Al-Mehwar Workshop', tenantNameAr: 'ورشة المحور', city: 'Riyadh', cityAr: 'الرياض', plan: 'starter', branches: 1, amountHalalas: 49_000, createdAt: todayAt(9, 20) }),
    request({ id: 'req-26-0404', code: 'REQ-26-0404', kind: 'signup', tenantId: null, tenantName: 'Al-Surah Auto Centre', tenantNameAr: 'مركز السرعة للسيارات', city: 'Dammam', cityAr: 'الدمام', plan: 'growth', branches: 2, amountHalalas: 198_000, autoChecksPassed: false, createdAt: at(-3 * DAY) }),
    request({ id: 'req-26-0403', code: 'REQ-26-0403', kind: 'upgrade', tenantId: 't-alsahm', tenantName: 'Al-Sahm Workshop', tenantNameAr: 'ورشة السهم', plan: 'growth', branches: 1, amountHalalas: 99_000, createdAt: at(-4 * DAY) }),
    request({ id: 'req-26-0402', code: 'REQ-26-0402', kind: 'refund', tenantId: 't-alofuq', tenantName: 'Al-Ofuq Workshop', tenantNameAr: 'ورشة الأفق', amountHalalas: 49_000, requestedById: 'st-noura', needsSecondApproval: true, createdAt: at(-4 * DAY) }),
  ]

  const components: CrComponentHealthRow[] = [
    { key: 'apps', status: 'operational', uptimePct: 99.99, affectedTenants: null, incidentId: null },
    { key: 'zatca', status: 'degraded', uptimePct: null, affectedTenants: 17, incidentId: 'inc-26-031' },
    { key: 'whatsapp', status: 'operational', uptimePct: null, affectedTenants: null, incidentId: null },
    { key: 'payments', status: 'operational', uptimePct: null, affectedTenants: null, incidentId: null },
  ]

  const churn: CrChurnRisk = {
    tenantIds: ['t-alsahm', 't-alsaqr', 't-alwaha', 't-albairaq', 't-almasar', 't-alrukn', 't-alnakheel', 't-alofuq', 't-alshorouq'],
    inactiveDays: 7,
    ownerId: 'st-omar',
  }

  // Control Room · requests group: adds its requests to `requests`.
  const requestsGroup = seedRequestsGroup(now, request, requests)

  return {
    staff,
    tenants,
    tickets,
    requests,
    incidents,
    components,
    today: { activeTenants: 214, onlineUsers: 1_862, invoicesToday: 18_420, mrrHalalas: 31_860_000, asOf: now.toISOString() },
    billing: { mrrHalalas: 31_860_000, overdueSubscriptions: 6, overdueHalalas: 1_188_000, pendingRefunds: 2, pendingRefundsHalalas: 148_000 },
    churn,
    queue: [
      'incident:inc-26-031',
      'ticket:tck-26-1842',
      'ticket:tck-26-1839',
      'request:req-26-0412',
      'request:req-26-0409',
      'request:req-26-0411',
      'request:req-26-0405',
      'churn:at-risk',
    ],
    requestsGroup,
  }
}

/* ── Control Room · requests group ─────────────────────────────────────────
 * The requests page and the sign-up review (CRRequests.*, CRReview.*): the
 * requests those boards list beyond the home queue's, each request's
 * tracking record, and the sign-up review records.
 *
 * The design's checks read «مطابق» (matched) against the Ministry of
 * Commerce and ZATCA. No such check is connected (register rows G-05, G-08),
 * so the records here say what our own checks found — a number that passes
 * the format check, a code the signatory confirmed, an address as declared —
 * and never that an authority matched anything. */

export interface CrRequestsGroupDemo {
  /** The demo build signs in as Reem Al-Shahri, the design's «رش». */
  viewerId: string
  tracking: CrRequestTracking[]
  reviews: CrSignupReview[]
}

type RequestFactory = (
  row: Pick<CrRequestRow, 'id' | 'code' | 'kind' | 'tenantId' | 'tenantName' | 'tenantNameAr' | 'createdAt'> & Partial<CrRequestRow>,
) => CrRequestRow

function seedRequestsGroup(now: Date, request: RequestFactory, requests: CrRequestRow[]): CrRequestsGroupDemo {
  const at = (offsetMs: number) => new Date(now.getTime() + offsetMs).toISOString()
  const todayAt = (hours: number, minutes: number) => {
    const d = new Date(now)
    d.setHours(hours, minutes, 0, 0)
    return d.toISOString()
  }
  const HOUR = 60 * MINUTE

  requests.push(
    request({ id: 'req-26-0414', code: 'REQ-26-0414', kind: 'signup', tenantId: null, tenantName: 'Al-Khaleej Auto Centre', tenantNameAr: 'مركز الخليج للسيارات', city: 'Al-Khobar', cityAr: 'الخبر', plan: 'growth', branches: 1, amountHalalas: 99_000, autoChecksPassed: false, createdAt: todayAt(8, 40) }),
    request({ id: 'req-26-0415', code: 'REQ-26-0415', kind: 'signup', tenantId: null, tenantName: 'Home workshop', tenantNameAr: 'ورشة منزلية', plan: 'starter', branches: 1, amountHalalas: 49_000, autoChecksPassed: false, createdAt: todayAt(7, 15) }),
    request({ id: 'req-26-0416', code: 'REQ-26-0416', kind: 'branch', tenantId: 't-alwisam', tenantName: 'Al-Wisam Cars Workshop', tenantNameAr: 'ورشة الوسام للسيارات', plan: 'growth', amountHalalas: 49_000, detail: 'فرع النرجس', createdAt: todayAt(8, 10) }),
    request({ id: 'req-26-0417', code: 'REQ-26-0417', kind: 'downgrade', tenantId: 't-alwaha', tenantName: 'Al-Waha Auto Centre', tenantNameAr: 'مركز الواحة للسيارات', plan: 'starter', detail: 'طلب استرداد الفرق', autoChecksPassed: false, createdAt: at(-DAY) }),
    request({ id: 'req-26-0418', code: 'REQ-26-0418', kind: 'customization', tenantId: 't-aldiqqa', tenantName: 'Al-Diqqa Auto Centre', tenantNameAr: 'مركز الدقة لصيانة السيارات', detail: 'استيراد قالب Word لعرض السعر', autoChecksPassed: false, createdAt: at(-DAY) }),
    request({ id: 'req-26-0419', code: 'REQ-26-0419', kind: 'customization', tenantId: 't-alitqan', tenantName: 'Al-Itqan Group', tenantNameAr: 'مجموعة الإتقان', detail: 'نطاق خاص لصفحة الحجز book.itqan.sa', autoChecksPassed: false, createdAt: at(-DAY) }),
    request({ id: 'req-26-0420', code: 'REQ-26-0420', kind: 'customization', tenantId: 't-alfahd', tenantName: 'Al-Fahd Auto Workshop', tenantNameAr: 'ورشة الفهد لصيانة السيارات', detail: 'حقل مخصص «رقم الهيكل» في بطاقة العمل', createdAt: todayAt(8, 30) }),
    request({ id: 'req-26-0421', code: 'REQ-26-0421', kind: 'customization', tenantId: 't-alrayyan', tenantName: 'Al-Rayyan Workshop', tenantNameAr: 'ورشة الريان', detail: 'رسائل العملاء بالأوردو', autoChecksPassed: false, createdAt: at(-2 * DAY) }),
    request({ id: 'req-26-0422', code: 'REQ-26-0422', kind: 'data', tenantId: 't-alnajm', tenantName: 'Al-Najm Workshop', tenantNameAr: 'ورشة النجم', detail: 'عملاء من ملف Excel', autoChecksPassed: false, createdAt: todayAt(7, 50) }),
    request({ id: 'req-26-0423', code: 'REQ-26-0423', kind: 'data', tenantId: 't-alitqan', tenantName: 'Al-Itqan Group', tenantNameAr: 'مجموعة الإتقان', branches: 6, detail: 'نقل البيانات من النظام السابق', autoChecksPassed: false, createdAt: at(-DAY) }),
    request({ id: 'req-26-0424', code: 'REQ-26-0424', kind: 'data', tenantId: 't-alfahd', tenantName: 'Al-Fahd Auto Workshop', tenantNameAr: 'ورشة الفهد لصيانة السيارات', branches: 2, detail: 'نسخ الأسعار والقوالب للفرعين', createdAt: todayAt(9, 5) }),
    request({ id: 'req-26-0425', code: 'REQ-26-0425', kind: 'partner', tenantId: null, tenantName: 'Aman Al-Mustaqbal Insurance', tenantNameAr: 'أمان المستقبل للتأمين', createdAt: todayAt(8, 25) }),
    request({ id: 'req-26-0426', code: 'REQ-26-0426', kind: 'partner', tenantId: null, tenantName: 'Al-Nokhba Car Rental', tenantNameAr: 'النخبة لتأجير السيارات', createdAt: at(-DAY) }),
    request({ id: 'req-26-0427', code: 'REQ-26-0427', kind: 'partner', tenantId: null, tenantName: 'Al-Faisal Parts Est.', tenantNameAr: 'مؤسسة قطع الفيصل', autoChecksPassed: false, createdAt: at(-DAY) }),
  )

  const track = (
    row: Pick<CrRequestTracking, 'requestId' | 'track' | 'topic' | 'action' | 'dueAt'> & Partial<CrRequestTracking>,
  ): CrRequestTracking => ({
    ownerId: null,
    step: 'review',
    findings: [],
    fromPlan: null,
    trialDays: null,
    quantity: null,
    invalidRows: null,
    linkedWorkshops: null,
    outcome: null,
    ...row,
  })

  /* SLAs as «المهل» states them: a sign-up 4 hours, a plan change one working
   * day, a customization two, a data import 24 hours. */
  const tracking: CrRequestTracking[] = [
    // اشتراك جديد
    track({ requestId: 'req-26-0412', track: 'signup', topic: 'subscription', action: 'approve', ownerId: 'st-reem', dueAt: at(130 * MINUTE), findings: ['cr_vat_format_ok'] }),
    track({ requestId: 'req-26-0413', track: 'signup', topic: 'trial', action: 'activate_trial', dueAt: at(3 * HOUR + 20 * MINUTE), trialDays: 14, findings: ['cr_format_ok', 'no_payment_method'] }),
    track({ requestId: 'req-26-0414', track: 'signup', topic: 'subscription', action: 'request_document', ownerId: 'st-reem', dueAt: at(2 * HOUR + 40 * MINUTE), findings: ['cr_document_name_mismatch', 'needs_authorization'] }),
    track({ requestId: 'req-26-0415', track: 'signup', topic: 'individual', action: 'reject', dueAt: at(75 * MINUTE), findings: ['no_cr', 'home_based'] }),
    track({ requestId: 'req-26-0404', track: 'signup', topic: 'subscription', action: 'request_document', ownerId: 'st-faisal', dueAt: at(-50 * MINUTE), findings: ['vat_format_invalid'] }),
    // تغيير الباقة
    track({ requestId: 'req-26-0409', track: 'plan', topic: 'plan_upgrade', action: 'approve_discount', ownerId: 'st-reem', dueAt: at(5 * HOUR), fromPlan: 'growth', step: 'decision' }),
    track({ requestId: 'req-26-0416', track: 'plan', topic: 'branch_add', action: 'approve', dueAt: at(DAY), step: 'decision' }),
    track({ requestId: 'req-26-0417', track: 'plan', topic: 'plan_downgrade', action: 'refer_success', dueAt: at(6 * HOUR), fromPlan: 'growth' }),
    track({ requestId: 'req-26-0403', track: 'plan', topic: 'plan_upgrade', action: 'approve', ownerId: 'st-noura', dueAt: at(DAY + 4 * HOUR), fromPlan: 'starter', step: 'decision' }),
    track({ requestId: 'req-26-0405', track: 'plan', topic: 'refund', action: 'approve', ownerId: 'st-noura', dueAt: at(4 * HOUR), step: 'decision' }),
    track({ requestId: 'req-26-0402', track: 'plan', topic: 'refund', action: 'approve', ownerId: 'st-noura', dueAt: at(DAY + 2 * HOUR), step: 'decision' }),
    // تخصيص
    track({ requestId: 'req-26-0411', track: 'customization', topic: 'invoice_template', action: 'approve', dueAt: at(DAY + 6 * HOUR), step: 'decision' }),
    track({ requestId: 'req-26-0418', track: 'customization', topic: 'template_import', action: 'review_conversion', ownerId: 'st-reem', dueAt: at(DAY + 3 * HOUR) }),
    track({ requestId: 'req-26-0419', track: 'customization', topic: 'custom_domain', action: 'verify_domain', dueAt: at(DAY + 5 * HOUR) }),
    track({ requestId: 'req-26-0420', track: 'customization', topic: 'custom_field', action: 'approve', dueAt: at(2 * DAY), step: 'decision' }),
    track({ requestId: 'req-26-0421', track: 'customization', topic: 'translation', action: 'schedule', dueAt: at(7 * HOUR) }),
    track({ requestId: 'req-26-0410', track: 'customization', topic: 'invoice_template', action: 'approve', dueAt: at(DAY + 2 * HOUR), step: 'decision' }),
    track({ requestId: 'req-26-0408', track: 'customization', topic: 'invoice_template', action: 'approve', dueAt: at(20 * HOUR), step: 'decision' }),
    track({ requestId: 'req-26-0407', track: 'customization', topic: 'invoice_template', action: 'approve', dueAt: at(18 * HOUR), step: 'decision' }),
    track({ requestId: 'req-26-0406', track: 'customization', topic: 'invoice_template', action: 'approve', ownerId: 'st-reem', dueAt: at(4 * HOUR + 30 * MINUTE), step: 'decision' }),
    // بيانات وفروع
    track({ requestId: 'req-26-0422', track: 'data', topic: 'customer_import', action: 'approve_skipping', ownerId: 'st-reem', dueAt: at(14 * HOUR), quantity: 3_400, invalidRows: 12, step: 'decision' }),
    track({ requestId: 'req-26-0423', track: 'data', topic: 'migration', action: 'book_session', dueAt: at(5 * HOUR + 30 * MINUTE) }),
    track({ requestId: 'req-26-0424', track: 'data', topic: 'setup_copy', action: 'run', dueAt: at(20 * HOUR), step: 'decision' }),
    // الشركاء
    track({ requestId: 'req-26-0425', track: 'partners', topic: 'insurer', action: 'approve', dueAt: at(6 * HOUR + 30 * MINUTE), quantity: 3, findings: ['licence_on_file'], step: 'decision' }),
    track({ requestId: 'req-26-0426', track: 'partners', topic: 'fleet', action: 'approve', dueAt: at(DAY + HOUR), quantity: 14, linkedWorkshops: 2, step: 'decision' }),
    track({ requestId: 'req-26-0427', track: 'partners', topic: 'supplier', action: 'request_document', ownerId: 'st-reem', dueAt: at(DAY + 3 * HOUR), findings: ['vat_certificate_mismatch'] }),
  ]

  const check = (key: CrReviewCheck['key'], state: CrReviewCheck['state'], extra: Partial<CrReviewCheck> = {}): CrReviewCheck => ({
    key,
    state,
    value: null,
    valueAr: null,
    officialCheck: null,
    count: null,
    at: null,
    ...extra,
  })
  const registry = { officialCheck: { ref: 'G-05', state: 'not_connected' } } as const
  const licence = { officialCheck: { ref: 'G-08', state: 'not_connected' } } as const
  const repair = { value: 'Vehicle maintenance and repair', valueAr: 'صيانة وإصلاح المركبات' }
  const firstOfNextMonth = (() => {
    const d = new Date(now.getFullYear(), now.getMonth() + 1, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
  })()
  const review = (row: Pick<CrSignupReview, 'requestId' | 'checks' | 'users' | 'contact'> & Partial<CrSignupReview>): CrSignupReview => ({
    startsOn: firstOfNextMonth,
    firstInvoiceAfterDays: 14,
    similarTenantId: null,
    decision: null,
    ...row,
  })

  const reviews: CrSignupReview[] = [
    review({
      requestId: 'req-26-0412',
      users: 24,
      contact: { name: 'Sultan Al-Harbi', nameAr: 'سلطان الحربي' },
      similarTenantId: 't-alwisam',
      checks: [
        check('cr', 'format_valid', { value: '4030556677', ...registry }),
        check('vat', 'format_valid', { value: '310224466800003' }),
        check('signatory', 'code_confirmed', { value: 'Sultan Al-Harbi', valueAr: 'سلطان الحربي' }),
        check('address', 'as_declared', { value: 'Jeddah · Al-Rawdah', valueAr: 'جدة · حي الروضة', count: 3 }),
        check('activity', 'supported', { ...repair, ...licence }),
        check('payment', 'card_on_file', { value: 'mada', valueAr: 'مدى' }),
        check('risk', 'low'),
        check('note', 'needs_session', { value: 'Asks to move the data from a previous system', valueAr: 'طلب نقل بيانات من نظام سابق' }),
      ],
    }),
    review({
      requestId: 'req-26-0413',
      users: 4,
      contact: { name: 'Majed Al-Dosari', nameAr: 'ماجد الدوسري' },
      checks: [
        check('cr', 'format_valid', { value: '1010882451', ...registry }),
        check('vat', 'format_valid', { value: '311908253700003' }),
        check('signatory', 'code_confirmed', { value: 'Majed Al-Dosari', valueAr: 'ماجد الدوسري' }),
        check('address', 'as_declared', { value: 'Riyadh · Al-Sulay', valueAr: 'الرياض · حي السلي', count: 1 }),
        check('activity', 'supported', { ...repair, ...licence }),
        check('payment', 'missing'),
        check('risk', 'low'),
      ],
    }),
    review({
      requestId: 'req-26-0414',
      users: 6,
      contact: { name: 'Hamad Al-Mutairi', nameAr: 'حمد المطيري' },
      checks: [
        check('cr', 'format_valid', { value: '2051247730', ...registry }),
        check('vat', 'format_valid', { value: '302117659400003' }),
        check('signatory', 'code_pending', { value: 'Hamad Al-Mutairi', valueAr: 'حمد المطيري' }),
        check('address', 'as_declared', { value: 'Al-Khobar · Al-Aqrabiyah', valueAr: 'الخبر · حي العقربية', count: 1 }),
        check('activity', 'supported', { ...repair, ...licence }),
        check('payment', 'card_on_file', { value: 'Visa', valueAr: 'فيزا' }),
        check('risk', 'low'),
      ],
    }),
    review({
      requestId: 'req-26-0415',
      users: 1,
      contact: { name: 'Fahad Al-Shammari', nameAr: 'فهد الشمري' },
      checks: [
        check('cr', 'missing', registry),
        check('vat', 'missing'),
        check('signatory', 'code_confirmed', { value: 'Fahad Al-Shammari', valueAr: 'فهد الشمري' }),
        check('address', 'as_declared', { value: 'Riyadh · residential', valueAr: 'الرياض · حي سكني', count: 0 }),
        check('activity', 'unsupported', { value: 'Car repair at home', valueAr: 'إصلاح سيارات في المنزل', ...licence }),
        check('payment', 'missing'),
        check('risk', 'low'),
      ],
    }),
    review({
      requestId: 'req-26-0404',
      users: 9,
      contact: { name: 'Turki Al-Ghamdi', nameAr: 'تركي الغامدي' },
      checks: [
        check('cr', 'format_valid', { value: '2050119384', ...registry }),
        check('vat', 'format_invalid', { value: '30011938400' }),
        check('signatory', 'code_confirmed', { value: 'Turki Al-Ghamdi', valueAr: 'تركي الغامدي' }),
        check('address', 'as_declared', { value: 'Dammam · Al-Faisaliyah', valueAr: 'الدمام · حي الفيصلية', count: 2 }),
        check('activity', 'supported', { ...repair, ...licence }),
        check('payment', 'card_on_file', { value: 'mada', valueAr: 'مدى' }),
        check('risk', 'high'),
      ],
    }),
  ]

  return { viewerId: 'st-reem', tracking, reviews }
}
/* ── end Control Room · requests group ── */
