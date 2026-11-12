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
  CrBillingApprovalRow,
  CrBillingSummary,
  CrBranchRequestRow,
  CrDunningRow,
  CrPartnerProgram,
  CrPartnerRow,
  CrPlan,
  CrPlanRow,
  CrTenantEventRow,
  CrTenantHealthRow,
  CrTenantInvoiceRow,
  CrTenantLinkKey,
  CrTenantPersonRow,
  CrTenantSettingRow,
  CrPaymentMethod,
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
// Control Room · health group
import { seedHealthGroup, type CrHealthGroupDemo } from './fixtures-control-room-health'
// Control Room · staff group
import type { CrHelp, CrHelpArticleRow, CrSecurity, CrTeam } from './rows-control-room'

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
  // Control Room · health group
  healthGroup: CrHealthGroupDemo
  // Control Room · requests group
  requestsGroup: CrRequestsGroupDemo
  // Control Room · staff group
  /** The team, security and help-centre boards; people are named from `staff`. */
  team: Omit<CrTeam, 'staff'>
  security: Omit<CrSecurity, 'staff'>
  help: Omit<CrHelp, 'staff'>
  // end Control Room · staff group
  // Control Room · tenants group
  tenantsGroup: CrTenantsGroupSeed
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
      /* Two so far, 9:40 and 10:05 (CRIncident: the next one is «التحديث 3»). */
      updatesSent: 2,
      lastUpdateAt: todayAt(10, 5),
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

  // Control Room · staff group
  const staffGroup = seedStaffGroup(now)
  staff.push(...staffGroup.staff)

  // Control Room · requests group: adds its requests to `requests`.
  const requestsGroup = seedRequestsGroup(now, request, requests)
  // Control Room · tickets group
  const ticketsGroup = seedTicketsGroup(now, tickets)
  tickets.push(...ticketsGroup.tickets)
  // ── end tickets group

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
    ticketsGroup, // Control Room · tickets group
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
    // Control Room · staff group
    team: staffGroup.team,
    security: staffGroup.security,
    help: staffGroup.help,
    requestsGroup,
    // Control Room · tenants group
    tenantsGroup: seedTenantsGroup(now, tenants, tickets),
    // Control Room · health group
    healthGroup: seedHealthGroup(now),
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

/* ── Control Room · staff group ────────────────────────────────────────────
 * CRStaff.*, CRSecurity.*, CRHelp.*: the SALIS team and its rota, the
 * security alerts and policies, and the help centre. The design's own lines —
 * Reem's seven tickets, the Reem ⇄ Lama swap, the sign-in from an unusual
 * country at Al-Najm, the 3,400-customer export at Al-Rayyan, the e-invoicing
 * article whose screenshots are old — with the rest of the team and the help
 * centre filled out so each filter card counts the rows it opens. */

function seedStaffGroup(now: Date): {
  staff: CrStaffRow[]
  team: CrDemoData['team']
  security: CrDemoData['security']
  help: CrDemoData['help']
} {
  const at = (offsetMs: number) => new Date(now.getTime() + offsetMs).toISOString()
  const todayAt = (hours: number, minutes: number) => {
    const d = new Date(now)
    d.setHours(hours, minutes, 0, 0)
    return d.toISOString()
  }
  /* The rota day starts at 8 am. Before that it is still yesterday's rota,
   * so the slot covering this moment is always one of the three. */
  const rotaStart = new Date(now)
  if (rotaStart.getHours() < 8) rotaStart.setDate(rotaStart.getDate() - 1)
  rotaStart.setHours(8, 0, 0, 0)
  const rota = (hours: number) => new Date(rotaStart.getTime() + hours * 60 * MINUTE).toISOString()
  const nextWeekday = (weekday: number) => {
    const d = new Date(now)
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() + (((weekday - d.getDay() + 7) % 7) || 7))
    return d.toISOString()
  }
  /* The owner-2FA rule the design dates «من 1 ديسمبر»: the next 1 December. */
  const firstOfDecember = new Date(now.getFullYear(), 11, 1)
  if (firstOfDecember.getTime() <= now.getTime()) firstOfDecember.setFullYear(now.getFullYear() + 1)
  /* Last night's 3 am backup — yesterday's, while it is not 3 am yet. */
  const backup = new Date(now)
  if (backup.getHours() < 3) backup.setDate(backup.getDate() - 1)
  backup.setHours(3, 0, 0, 0)

  const staff: CrStaffRow[] = [
    { id: 'st-lama', name: 'Lama Al-Subaie', nameAr: 'لمى السبيعي', role: 'review', onCall: false },
    { id: 'st-sultan', name: 'Sultan Al-Mutairi', nameAr: 'سلطان المطيري', role: 'support', onCall: false },
    { id: 'st-hind', name: 'Hind Al-Ghamdi', nameAr: 'هند الغامدي', role: 'engineering', onCall: false },
    { id: 'st-khalid', name: 'Khalid Al-Malki', nameAr: 'خالد المالكي', role: 'admin', onCall: false },
  ]

  const team: CrDemoData['team'] = {
    members: [
      { staffId: 'st-reem', role: 'support', presence: 'online', openWork: { kind: 'tickets', count: 7 }, incidentLead: false, onCallFrom: null },
      { staffId: 'st-faisal', role: 'engineering', presence: 'on_call', openWork: null, incidentLead: true, onCallFrom: null },
      { staffId: 'st-noura', role: 'billing', presence: 'online', openWork: { kind: 'refunds', count: 4 }, incidentLead: false, onCallFrom: null },
      { staffId: 'st-omar', role: 'success', presence: 'later', openWork: null, incidentLead: false, onCallFrom: rota(10) },
      { staffId: 'st-lama', role: 'review', presence: 'online', openWork: { kind: 'requests', count: 5 }, incidentLead: false, onCallFrom: null },
      { staffId: 'st-sultan', role: 'support', presence: 'online', openWork: { kind: 'tickets', count: 3 }, incidentLead: false, onCallFrom: null },
      { staffId: 'st-hind', role: 'engineering', presence: 'online', openWork: null, incidentLead: false, onCallFrom: null },
      { staffId: 'st-khalid', role: 'admin', presence: 'offline', openWork: null, incidentLead: false, onCallFrom: null },
    ],
    invites: [],
    shifts: [
      { id: 'shift-day', startsAt: rota(0), endsAt: rota(10), staffId: 'st-faisal' },
      { id: 'shift-evening', startsAt: rota(10), endsAt: rota(18), staffId: 'st-omar' },
      { id: 'shift-night', startsAt: rota(18), endsAt: rota(24), staffId: null },
    ],
    swaps: [{ id: 'swap-reem-lama', fromId: 'st-reem', toId: 'st-lama', day: nextWeekday(6), status: 'pending' }],
    roles: [
      { role: 'support', scopes: ['tickets', 'support_access_with_consent', 'no_billing'], refundLimitHalalas: null },
      { role: 'billing', scopes: ['invoices', 'refunds'], refundLimitHalalas: 100_000 },
      { role: 'engineering', scopes: ['health', 'incidents', 'deploys'], refundLimitHalalas: null },
      { role: 'review', scopes: ['subscriptions', 'customizations'], refundLimitHalalas: null },
      { role: 'admin', scopes: ['everything', 'second_approval'], refundLimitHalalas: null },
    ],
    audit: [
      { id: 'aud-4', at: todayAt(10, 20), actorId: 'st-noura', kind: 'refund', amountHalalas: 99_000, awaitingSecondApproval: true },
      { id: 'aud-3', at: todayAt(10, 14), actorId: 'st-reem', kind: 'support_access', tenantName: 'Al-Fahd Auto Workshop', tenantNameAr: 'ورشة الفهد', minutes: 30, consentBy: 'ماجد' },
      { id: 'aud-2', at: todayAt(10, 2), actorId: 'st-faisal', kind: 'retry_policy', everyMinutes: 5 },
      { id: 'aud-1', at: todayAt(9, 5), actorId: 'st-lama', kind: 'approval', tenantName: 'Al-Rayyan Workshop', tenantNameAr: 'ورشة الريان', trial: true },
    ],
    policies: [
      { key: 'refund_two_approvals', on: true, locked: false, thresholdHalalas: 100_000 },
      { key: 'support_access_consent', on: true, locked: false, thresholdHalalas: null },
      { key: 'audit_everything', on: true, locked: true, thresholdHalalas: null },
    ],
    today: { firstReplyMinutes: 6, satisfaction: 4.8 },
    companyDomain: 'salis.app',
  }

  const security: CrDemoData['security'] = {
    alerts: [
      { id: 'sec-country', kind: 'unusual_country', level: 'high', tenantId: 't-alnajm', tenantName: 'Al-Najm Workshop', tenantNameAr: 'ورشة النجم', subject: 'owner', staffId: null, at: at(-20 * MINUTE), count: 12, minutes: null, outsideHours: false, resolution: null },
      { id: 'sec-export', kind: 'bulk_export', level: 'review', tenantId: 't-alrayyan', tenantName: 'Al-Rayyan Workshop', tenantNameAr: 'ورشة الريان', subject: 'manager', staffId: null, at: at(-95 * MINUTE), count: 3_400, minutes: null, outsideHours: true, resolution: null },
      { id: 'sec-failed-itqan', kind: 'failed_logins', level: 'locked', tenantId: 't-alitqan', tenantName: 'Al-Itqan Group', tenantNameAr: 'مجموعة الإتقان', subject: 'user', staffId: null, at: at(-40 * MINUTE), count: 8, minutes: 15, outsideHours: false, resolution: null },
      { id: 'sec-failed-diqqa', kind: 'failed_logins', level: 'locked', tenantId: 't-aldiqqa', tenantName: 'Al-Diqqa Auto Centre', tenantNameAr: 'مركز الدقة', subject: 'user', staffId: null, at: at(-130 * MINUTE), count: 9, minutes: 15, outsideHours: false, resolution: null },
      { id: 'sec-key', kind: 'stale_api_key', level: 'cleanup', tenantId: 't-alfahd', tenantName: 'Al-Fahd Auto Workshop', tenantNameAr: 'ورشة الفهد', subject: 'owner', staffId: null, at: at(-3 * 60 * MINUTE), count: 90, minutes: null, outsideHours: false, resolution: null },
      { id: 'sec-support', kind: 'support_access', level: 'normal', tenantId: 't-alfahd', tenantName: 'Al-Fahd Auto Workshop', tenantNameAr: 'ورشة الفهد', subject: 'staff', staffId: 'st-reem', at: at(-50 * MINUTE), count: null, minutes: 30, outsideHours: false, resolution: null },
    ],
    policies: [
      { key: 'lockout', on: true, value: 8, minutes: 15, effectiveFrom: null },
      { key: 'owner_mfa', on: false, value: 0, minutes: null, effectiveFrom: firstOfDecember.toISOString() },
      { key: 'export_alert', on: true, value: 1_000, minutes: null, effectiveFrom: null },
      { key: 'session_timeout', on: true, value: 12, minutes: null, effectiveFrom: null },
    ],
    ownersWithoutMfa: 41,
    mfaInviteSentAt: null,
    lastChecks: { penTestAt: null, backupAt: backup.toISOString(), restoreTested: true, certificatesExpireAt: at(21 * DAY) },
  }

  const article = (
    row: Pick<CrHelpArticleRow, 'id' | 'title' | 'titleEn' | 'section' | 'status' | 'body'> & Partial<CrHelpArticleRow>,
  ): CrHelpArticleRow => ({
    readsThisWeek: 0,
    ticketsAvoided: 0,
    helpfulPct: null,
    videoSeconds: null,
    staleReason: null,
    assigneeId: null,
    fromGapId: null,
    englishPending: false,
    createdAt: at(-30 * DAY),
    ...row,
  })

  const help: CrDemoData['help'] = {
    articles: [
      article({ id: 'kb-stamp', title: 'كيف أضيف الختم والتوقيع للفاتورة؟', titleEn: 'How do I add the stamp and signature to an invoice?', section: 'identity', status: 'published', body: 'من الإعدادات ← هوية الورشة ارفع صورة الختم والتوقيع، ثم فعّلهما في قالب الفاتورة.', readsThisWeek: 412, ticketsAvoided: 38, helpfulPct: 94, createdAt: at(-120 * DAY) }),
      article({ id: 'kb-esign', title: 'إرسال عرض السعر للتوقيع الإلكتروني', titleEn: 'Sending a quote for e-signature', section: 'quotes', status: 'draft', body: 'من شاشة عرض السعر اختر «إرسال للتوقيع»، فيصل العميل رابط يوقّع منه على جواله.', videoSeconds: 90, assigneeId: 'st-lama', createdAt: at(-2 * DAY) }),
      article({ id: 'kb-zatca-2', title: 'ربط الفوترة الإلكترونية (المرحلة الثانية)', titleEn: 'Connecting e-invoicing (phase two)', section: 'zatca', status: 'outdated', body: 'خطوات تسجيل الورشة وربط أجهزة الفوترة في المرحلة الثانية.', readsThisWeek: 260, ticketsAvoided: 22, helpfulPct: 71, staleReason: 'portal_screenshots', createdAt: at(-200 * DAY) }),
      article({ id: 'kb-credit-note', title: 'إصدار إشعار دائن', titleEn: 'Issuing a credit note', section: 'invoicing', status: 'published', body: 'لا تُحذف الفاتورة المرسلة. افتح الفاتورة واختر «إشعار دائن» بالمبلغ المراد عكسه.', readsThisWeek: 301, ticketsAvoided: 27, helpfulPct: 92, createdAt: at(-150 * DAY) }),
      article({ id: 'kb-labour-parts', title: 'فصل العمالة عن قطع الغيار في الفاتورة', titleEn: 'Showing labour and parts separately on an invoice', section: 'invoicing', status: 'published', body: 'في قالب الفاتورة فعّل «تجميع البنود حسب النوع».', readsThisWeek: 198, ticketsAvoided: 15, helpfulPct: 86, createdAt: at(-90 * DAY) }),
      article({ id: 'kb-excel', title: 'استيراد العملاء من Excel', titleEn: 'Importing customers from Excel', section: 'data', status: 'published', body: 'نزّل النموذج من شاشة العملاء ← استيراد، واملأه ثم ارفعه.', readsThisWeek: 188, ticketsAvoided: 12, helpfulPct: 89, createdAt: at(-110 * DAY) }),
      article({ id: 'kb-job-from-booking', title: 'فتح بطاقة عمل من الحجز', titleEn: 'Opening a job card from a booking', section: 'cards', status: 'published', body: 'عند وصول العميل افتح الحجز واختر «استلام السيارة» لتُنشأ البطاقة.', readsThisWeek: 244, ticketsAvoided: 19, helpfulPct: 90, createdAt: at(-140 * DAY) }),
      article({ id: 'kb-quote-to-card', title: 'تحويل عرض السعر إلى بطاقة عمل', titleEn: 'Turning a quote into a job card', section: 'quotes', status: 'published', body: 'بعد موافقة العميل اختر «تحويل لبطاقة عمل» من شاشة عرض السعر.', readsThisWeek: 133, ticketsAvoided: 9, helpfulPct: 91, createdAt: at(-80 * DAY) }),
      article({ id: 'kb-logo', title: 'إضافة الشعار لقوالب الفاتورة', titleEn: 'Adding your logo to invoice templates', section: 'identity', status: 'published', body: 'ارفع الشعار من هوية الورشة، ويظهر في كل القوالب تلقائياً.', readsThisWeek: 156, ticketsAvoided: 11, helpfulPct: 88, createdAt: at(-100 * DAY) }),
      article({ id: 'kb-closing-report', title: 'قراءة تقرير الإغلاق اليومي', titleEn: 'Reading the daily closing report', section: 'data', status: 'outdated', body: 'يجمع التقرير مقبوضات اليوم حسب طريقة الدفع ويقارنها بالصندوق.', readsThisWeek: 97, ticketsAvoided: 6, helpfulPct: 74, staleReason: 'screens_changed', createdAt: at(-170 * DAY) }),
      article({ id: 'kb-assign-tech', title: 'تعيين فني لبطاقة العمل', titleEn: 'Assigning a technician to a job card', section: 'cards', status: 'outdated', body: 'من البطاقة اختر «الفني» ثم الاسم من قائمة الفنيين المتاحين.', readsThisWeek: 121, ticketsAvoided: 8, helpfulPct: 77, staleReason: 'screens_changed', createdAt: at(-160 * DAY) }),
      article({ id: 'kb-reminder', title: 'إرسال تذكير الموعد عبر واتساب', titleEn: null, section: 'cards', status: 'draft', body: 'يُرسل التذكير قبل الموعد بيوم من قالب «تذكير الموعد» المعتمد.', assigneeId: 'st-lama', englishPending: true, createdAt: at(-DAY) }),
    ],
    gaps: [
      { id: 'gap-cancel-sent', section: 'invoicing', question: 'كيف ألغي فاتورة بعد إرسالها للهيئة؟', askedThisMonth: 14, lastReply: 'لا تُحذف الفاتورة المرسلة. أصدر إشعاراً دائناً من شاشة الفاتورة بالمبلغ كاملاً، ثم أصدر فاتورة جديدة صحيحة.', draftArticleId: null },
      { id: 'gap-instalments', section: 'invoicing', question: 'هل أستطيع تقسيط الفاتورة للعميل؟', askedThisMonth: 9, lastReply: 'نعم، سجّل كل دفعة على الفاتورة نفسها من «تسجيل دفعة»، ويبقى الرصيد ظاهراً حتى تكتمل.', draftArticleId: null },
      { id: 'gap-vat-number', section: 'invoicing', question: 'كيف أغيّر الرقم الضريبي الظاهر في الفاتورة؟', askedThisMonth: 7, lastReply: 'الرقم الضريبي من بيانات المنشأة في الإعدادات، ويظهر في الفواتير الجديدة فقط بعد تغييره.', draftArticleId: null },
      { id: 'gap-a5', section: 'identity', question: 'كيف أطبع الفاتورة بحجم A5؟', askedThisMonth: 6, lastReply: 'من قوالب الطباعة اختر مقاس A5 للقالب، ثم اطبع من شاشة الفاتورة.', draftArticleId: null },
      { id: 'gap-parts-discount', section: 'quotes', question: 'هل يمكن خصم قطع الغيار فقط دون العمالة؟', askedThisMonth: 5, lastReply: 'نعم، ضع الخصم على بنود القطع نفسها بدلاً من خصم الفاتورة كاملة.', draftArticleId: null },
      { id: 'gap-transfer-car', section: 'data', question: 'كيف أنقل سيارة من عميل لعميل آخر؟', askedThisMonth: 4, lastReply: 'افتح ملف السيارة واختر «تغيير المالك»، ويبقى سجل الصيانة السابق مع السيارة.', draftArticleId: null },
      { id: 'gap-customer-app', section: 'invoicing', question: 'لماذا لا تظهر الفاتورة في تطبيق العميل؟', askedThisMonth: 4, lastReply: 'تظهر الفاتورة للعميل بعد إصدارها نهائياً، وبشرط أن يكون رقم جواله في ملفه هو رقم دخوله للتطبيق.', draftArticleId: null },
    ],
    settings: { suggest_before_ticket: true, bilingual: true, enterprise_only: false },
    impact: { ticketsAvoidedThisMonth: 312, readerSatisfactionPct: 91 },
  }

  return { staff, team, security, help }
}
/* ── end Control Room · staff group ── */
/* ── Control Room · tickets group ────────────────────────────────────────
 * CRTickets, CRTicket, CRComms and CRWhatsApp: the rest of the design's
 * ticket board (TCK-26-1841 … TCK-26-1829), the conversations, the comms
 * centre and the WhatsApp template list. Append-only; the rows above keep
 * their ids. */
import type {
  CrAnnouncementRow,
  CrAudience,
  CrCommsChannel,
  CrHandover,
  CrReplyTemplateKey,
  CrStatusPage,
  CrTeamChannelRow,
  CrTicketMessage,
  CrTicketNextAction,
  CrTicketRule,
  CrWaAccount,
  CrWaPreviewSample,
  CrWaTemplateRow,
} from './rows-control-room'

export interface CrTicketsGroupSeed {
  /** Tickets the board adds to the foundation's six. */
  tickets: CrTicketRow[]
  /** The triage's proposed next step, by ticket id. */
  nextActions: Record<string, CrTicketNextAction>
  messages: CrTicketMessage[]
  rules: CrTicketRule[]
  announcements: CrAnnouncementRow[]
  audiences: CrAudience[]
  channels: { key: CrCommsChannel; enabled: boolean }[]
  statusPage: CrStatusPage
  team: CrTeamChannelRow[]
  handover: CrHandover
  replyTemplates: CrReplyTemplateKey[]
  reach: { owners: number; users: number }
  waTemplates: CrWaTemplateRow[]
  waAccount: CrWaAccount
  waSample: CrWaPreviewSample
}

export interface CrDemoData {
  ticketsGroup: CrTicketsGroupSeed
}

export function seedTicketsGroup(now: Date, foundationTickets: readonly CrTicketRow[]): CrTicketsGroupSeed {
  const HOUR = 60 * MINUTE
  const at = (offsetMs: number) => new Date(now.getTime() + offsetMs).toISOString()
  /** A wall-clock time today, never later than now (a message is not from
   *  the future). */
  const todayAt = (hours: number, minutes: number) => {
    const d = new Date(now)
    d.setHours(hours, minutes, 0, 0)
    return new Date(Math.min(d.getTime(), now.getTime())).toISOString()
  }
  /** The next given weekday (0 = Sunday) at a wall-clock time. */
  const nextWeekday = (day: number, hours: number) => {
    const d = new Date(now)
    d.setHours(hours, 0, 0, 0)
    d.setDate(d.getDate() + (((day - d.getDay() + 7) % 7) || 7))
    return d.toISOString()
  }

  const ticket = (row: Omit<CrTicketRow, 'status' | 'assigneeName' | 'incidentId'> & Partial<CrTicketRow>): CrTicketRow => ({
    status: 'open',
    assigneeName: null,
    incidentId: null,
    ...row,
  })

  const tickets: CrTicketRow[] = [
    ticket({ id: 'tck-26-1841', code: 'TCK-26-1841', subject: 'كيف أضيف الختم للفاتورة؟', requesterKind: 'tenant', tenantId: 't-alwisam', requesterName: 'Al-Wisam Cars Workshop', requesterNameAr: 'ورشة الوسام للسيارات', channel: 'whatsapp', priority: 'P3', category: 'other', status: 'new', assigneeId: null, slaDueAt: at(21 * HOUR), createdAt: at(-3 * HOUR) }),
    ticket({ id: 'tck-26-1836', code: 'TCK-26-1836', subject: 'بطء في شاشة المخزون · فرع الدمام · 48 ألف صنف', requesterKind: 'tenant', tenantId: 't-alitqan', requesterName: 'Al-Itqan Group', requesterNameAr: 'مجموعة الإتقان', channel: 'in_app', priority: 'P2', category: 'other', assigneeId: 'st-reem', slaDueAt: at(80 * MINUTE), createdAt: at(-160 * MINUTE) }),
    ticket({ id: 'tck-26-1829', code: 'TCK-26-1829', subject: 'نريد إلغاء الاشتراك', requesterKind: 'tenant', tenantId: 't-alnajm', requesterName: 'Al-Najm Workshop', requesterNameAr: 'ورشة النجم', channel: 'email', priority: 'P2', category: 'billing', status: 'new', assigneeId: null, slaDueAt: at(3 * HOUR), createdAt: at(-HOUR) }),
    ticket({ id: 'tck-26-1832', code: 'TCK-26-1832', subject: 'لا يصلني رمز الدخول لتطبيق العميل', requesterKind: 'individual', tenantId: null, requesterName: 'Sarah Al-Mutairi', requesterNameAr: 'سارة المطيري', channel: 'phone', priority: 'P3', category: 'access', assigneeId: 'st-reem', slaDueAt: at(20 * HOUR), createdAt: at(-4 * HOUR) }),
    ticket({ id: 'tck-26-1833', code: 'TCK-26-1833', subject: 'شكوى على ورشة الريان: تأخر تسليم السيارة ثلاثة أيام', requesterKind: 'individual', tenantId: null, requesterName: 'Abdulrahman Al-Qahtani', requesterNameAr: 'عبدالرحمن القحطاني', channel: 'whatsapp', priority: 'P3', category: 'other', assigneeId: 'st-reem', slaDueAt: at(22 * HOUR), createdAt: at(-2 * HOUR) }),
    ticket({ id: 'tck-26-1838', code: 'TCK-26-1838', subject: 'استرداد 990.00 لورشة النجم يحتاج موافقة ثانية', requesterKind: 'internal', tenantId: 't-alnajm', requesterName: 'Noura Al-Qahtani', requesterNameAr: 'نورة القحطاني', channel: 'in_app', priority: 'P2', category: 'billing', assigneeId: 'st-faisal', slaDueAt: at(3 * HOUR), createdAt: at(-HOUR) }),
    ticket({ id: 'tck-26-1834', code: 'TCK-26-1834', subject: 'نشر إصلاح الربط مع الهيئة الليلة 11 م', requesterKind: 'internal', tenantId: null, requesterName: 'Faisal Al-Otaibi', requesterNameAr: 'فيصل العتيبي', channel: 'in_app', priority: 'P2', category: 'other', assigneeId: 'st-faisal', slaDueAt: at(100 * MINUTE), createdAt: at(-140 * MINUTE) }),
    ticket({ id: 'tck-26-1830', code: 'TCK-26-1830', subject: 'خطة متابعة 9 منشآت في خطر الإلغاء', requesterKind: 'internal', tenantId: null, requesterName: 'Omar Al-Harbi', requesterNameAr: 'عمر الحربي', channel: 'in_app', priority: 'P3', category: 'other', assigneeId: 'st-omar', slaDueAt: at(20 * HOUR), createdAt: at(-4 * HOUR) }),
  ]

  const nextActions: Record<string, CrTicketNextAction> = {
    'tck-26-1842': { kind: 'link_incident', incidentId: 'inc-26-031', incidentCode: 'INC-26-031' },
    'tck-26-1841': { kind: 'canned_reply', body: 'أهلاً، يُضاف ختم الورشة من الإعدادات ← هوية الورشة ← الختم والتوقيع، ويظهر بعدها في كل فاتورة جديدة.' },
    'tck-26-1836': { kind: 'route', staffId: 'st-faisal' },
    'tck-26-1829': { kind: 'route', staffId: 'st-omar' },
    'tck-26-1839': { kind: 'take' },
    'tck-26-1832': { kind: 'take' },
    'tck-26-1833': { kind: 'refer_tenant', tenantId: 't-alrayyan', tenantName: 'Al-Rayyan Workshop', tenantNameAr: 'ورشة الريان' },
    'tck-26-1838': { kind: 'approve', what: 'refund', requestId: 'req-26-0405', amountHalalas: 99_000 },
    'tck-26-1834': { kind: 'approve', what: 'deploy', requestId: null, amountHalalas: null },
    'tck-26-1830': { kind: 'take' },
    'tck-26-1835': { kind: 'canned_reply', body: 'أهلاً، يُضاف الفرع من الإعدادات ← الفروع ← فرع جديد، ويُحتسب في فاتورة الاشتراك القادمة.' },
  }

  /* The design's own conversation for TCK-26-1842; every other ticket opens
   * with what the requester wrote and the line the system added. */
  const t1842 = foundationTickets.find((t) => t.id === 'tck-26-1842')
  const opened = (t1842 ? Date.parse(t1842.createdAt) : now.getTime() - 40 * MINUTE)
  const after = (minutes: number) => new Date(Math.min(opened + minutes * MINUTE, now.getTime())).toISOString()
  const messages: CrTicketMessage[] = [
    { id: 'msg-1842-1', ticketId: 'tck-26-1842', author: 'requester', name: 'Majed · Al-Fahd Auto Workshop', nameAr: 'ماجد · ورشة الفهد', body: 'الفواتير من الصباح ما توصل للهيئة، والعملاء ينتظرون. 64 فاتورة معلقة.', event: null, at: after(0) },
    { id: 'msg-1842-2', ticketId: 'tck-26-1842', author: 'system', name: null, nameAr: null, body: null, event: { kind: 'created', priority: 'P1', assigneeId: 'st-reem' }, at: after(0) },
    { id: 'msg-1842-3', ticketId: 'tck-26-1842', author: 'staff', name: 'Reem Al-Shahri', nameAr: 'ريم الشهري', body: 'أهلاً ماجد، المشكلة عامة لدى الهيئة ونعمل عليها الآن. الفواتير محفوظة وتُرسل تلقائياً، ويمكنكم تسليم السيارات بشكل طبيعي.', event: null, at: after(3) },
    { id: 'msg-1842-4', ticketId: 'tck-26-1842', author: 'note', name: 'Reem Al-Shahri', nameAr: 'ريم الشهري', body: 'نفس نمط INC-26-031. لا حاجة لدخول دعم. أتابع حتى يُرسل آخر فاتورة.', event: null, at: after(6) },
    { id: 'msg-1842-5', ticketId: 'tck-26-1842', author: 'requester', name: 'Majed · Al-Fahd Auto Workshop', nameAr: 'ماجد · ورشة الفهد', body: 'تمام، وصلت 40 منها. شكراً.', event: null, at: after(31) },
  ]
  for (const t of [...foundationTickets, ...tickets]) {
    if (t.id === 'tck-26-1842') continue
    messages.push(
      { id: `msg-${t.id}-1`, ticketId: t.id, author: 'requester', name: t.requesterName, nameAr: t.requesterNameAr, body: t.subject, event: null, at: t.createdAt },
      { id: `msg-${t.id}-2`, ticketId: t.id, author: 'system', name: null, nameAr: null, body: null, event: { kind: 'created', priority: t.priority, assigneeId: t.assigneeId }, at: t.createdAt },
    )
  }

  const statusPage: CrStatusPage = { subscribers: 612, updatesPublished: 2, lastPublishedAt: todayAt(10, 5) }

  return {
    tickets,
    nextActions,
    messages,
    rules: [
      { key: 'by_skill', enabled: true },
      { key: 'enterprise_first', enabled: true },
      { key: 'incident_autoreply', enabled: true },
      { key: 'auto_close', enabled: false },
    ],
    announcements: [
      { id: 'ann-26-118', title: 'جديد: هوية الورشة وقوالب المستندات', audience: 'all', channels: ['in_app', 'email'], status: 'scheduled', sendAt: nextWeekday(0, 9), proposedAt: null, createdAt: at(-DAY) },
      { id: 'ann-26-119', title: 'صيانة مجدولة الجمعة 2–3 ص', audience: 'all', channels: ['whatsapp'], status: 'draft', sendAt: null, proposedAt: nextWeekday(4, 20), createdAt: at(-2 * HOUR) },
      { id: 'ann-26-112', title: 'تذكير: ربط المرحلة الثانية للفوترة', audience: 'zatca_unlinked', channels: ['in_app'], status: 'active', sendAt: at(-6 * DAY), proposedAt: null, createdAt: at(-7 * DAY) },
    ],
    audiences: [
      { key: 'all', tenants: 214 },
      { key: 'incident_affected', tenants: 17 },
      { key: 'enterprise', tenants: 12 },
      { key: 'region_eastern', tenants: 31 },
      { key: 'zatca_unlinked', tenants: 11 },
    ],
    channels: [
      { key: 'in_app', enabled: true },
      { key: 'whatsapp', enabled: true },
      { key: 'email', enabled: true },
      { key: 'sms', enabled: false },
    ],
    statusPage,
    team: [
      { key: 'on_call', lastAuthorId: 'st-faisal', lastMessage: 'الإصلاح الدائم جاهز للاختبار', unread: 3 },
      { key: 'billing', lastAuthorId: 'st-noura', lastMessage: '4 استردادات بانتظار الموافقة', unread: 4 },
      { key: 'success', lastAuthorId: 'st-omar', lastMessage: 'خطة 9 منشآت في خطر الإلغاء', unread: 0 },
    ],
    handover: { at: (() => { const d = new Date(now); d.setHours(18, 0, 0, 0); return d.toISOString() })(), toId: 'st-omar', incidents: 1, p2Tickets: 4, deploysTonight: 1, sentAt: null },
    replyTemplates: ['received', 'incident_update', 'welcome', 'missing_document'],
    reach: { owners: 214, users: 2_940 },
    waTemplates: seedWaTemplates(at),
    waAccount: { verified: true, dailyLimit: 100_000, quality: 'high', smsFallbackMinutes: 60 },
    waSample: {
      senderName: 'Al-Wisam Cars Workshop',
      senderNameAr: 'ورشة الوسام للسيارات',
      values: {
        'الاسم': 'أحمد',
        'المركبة': 'كامري',
        'اللوحة': 'RUH 4821',
        'رقم_العرض': 'EST-26-0391',
        'رقم_الفاتورة': 'INV-26-10482',
        'اسم_الورشة': 'ورشة الوسام للسيارات',
        'الوقت': '4:30 م',
        'المرحلة': 'الفحص',
        'الرمز': '482913',
        'رقم_الدعم': '920012345',
      },
      amountToken: 'المبلغ',
      amountHalalas: 154_675,
      at: todayAt(16, 28),
    },
  }
}

function seedWaTemplates(at: (offsetMs: number) => string): CrWaTemplateRow[] {
  const tpl = (row: Omit<CrWaTemplateRow, 'optInOnly' | 'rejectionReason' | 'sentThisMonth' | 'readRatePct'> & Partial<CrWaTemplateRow>): CrWaTemplateRow => ({
    optInOnly: false,
    rejectionReason: null,
    sentThisMonth: null,
    readRatePct: null,
    ...row,
  })
  return [
    tpl({ id: 'wa-car-ready', name: 'car_ready', title: 'سيارتك جاهزة', category: 'utility', status: 'approved', body: 'أهلاً {الاسم}، سيارتك {المركبة} {اللوحة} جاهزة للاستلام. الإجمالي {المبلغ}.', buttons: ['pay_now', 'location'], sentThisMonth: 4_820, readRatePct: 96, submittedAt: at(-120 * DAY) }),
    tpl({ id: 'wa-quote-sign', name: 'quote_review_sign', title: 'عرض سعر للموافقة والتوقيع', category: 'utility', status: 'pending', body: 'أهلاً {الاسم}، عرض السعر {رقم_العرض} لسيارتك {المركبة} جاهز. راجعه ووقّعه من الرابط.', buttons: ['review_sign'], submittedAt: at(-5 * 60 * MINUTE) }),
    tpl({ id: 'wa-payment-link', name: 'payment_link', title: 'رابط الدفع', category: 'utility', status: 'approved', body: 'أهلاً {الاسم}، المبلغ المستحق {المبلغ} عن الفاتورة {رقم_الفاتورة}.', buttons: ['pay_now'], sentThisMonth: 2_310, readRatePct: 91, submittedAt: at(-110 * DAY) }),
    tpl({ id: 'wa-service-due', name: 'service_due_reminder', title: 'تذكير الصيانة المستحقة', category: 'marketing', status: 'approved', body: 'أهلاً {الاسم}، حان موعد الصيانة الدورية لسيارتك {المركبة}. احجز موعدك من الرابط.', buttons: ['unsubscribe'], optInOnly: true, sentThisMonth: 1_940, readRatePct: 78, submittedAt: at(-90 * DAY) }),
    tpl({ id: 'wa-incident-owners', name: 'incident_update_owners', title: 'تحديث حادثة للورش', category: 'utility', status: 'pending', body: 'تحديث من سلس أوتو: {ما_حدث}. نعمل على {ما_نفعله}. التحديث التالي {موعد_التحديث}.', buttons: [], submittedAt: at(-2 * 60 * MINUTE) }),
    tpl({ id: 'wa-summer-discount', name: 'summer_discount', title: 'خصم الصيف', category: 'marketing', status: 'rejected', body: 'خصم الصيف على تغيير الزيت والفلاتر لدى {اسم_الورشة} حتى نهاية الشهر!', buttons: ['unsubscribe'], optInOnly: true, rejectionReason: 'النص يشبه الإعلان العام', submittedAt: at(-3 * DAY) }),
    tpl({ id: 'wa-appointment-reminder', name: 'appointment_reminder', title: 'تذكير بالموعد', category: 'utility', status: 'approved', body: 'تذكير: موعد سيارتك {المركبة} غداً الساعة {الوقت} لدى {اسم_الورشة}.', buttons: ['confirm', 'location'], sentThisMonth: 3_610, readRatePct: 94, submittedAt: at(-150 * DAY) }),
    tpl({ id: 'wa-booking-confirmed', name: 'booking_confirmed', title: 'تأكيد الحجز', category: 'utility', status: 'approved', body: 'تم حجز موعد سيارتك {المركبة} الساعة {الوقت} لدى {اسم_الورشة}.', buttons: ['location'], sentThisMonth: 2_870, readRatePct: 97, submittedAt: at(-150 * DAY) }),
    tpl({ id: 'wa-invoice-issued', name: 'invoice_issued', title: 'صدرت الفاتورة', category: 'utility', status: 'approved', body: 'أهلاً {الاسم}، صدرت فاتورتك {رقم_الفاتورة} بمبلغ {المبلغ}.', buttons: ['download_pdf'], sentThisMonth: 4_105, readRatePct: 93, submittedAt: at(-140 * DAY) }),
    tpl({ id: 'wa-login-code', name: 'login_code', title: 'رمز الدخول', category: 'authentication', status: 'approved', body: '{الرمز} هو رمز الدخول إلى تطبيق العميل. لا تشاركه مع أحد.', buttons: ['copy_code'], sentThisMonth: 6_240, readRatePct: 99, submittedAt: at(-160 * DAY) }),
    tpl({ id: 'wa-job-update', name: 'job_stage_update', title: 'تحديث حالة السيارة', category: 'utility', status: 'approved', body: 'أهلاً {الاسم}، سيارتك {المركبة} الآن في مرحلة {المرحلة}.', buttons: [], sentThisMonth: 5_130, readRatePct: 95, submittedAt: at(-130 * DAY) }),
    tpl({ id: 'wa-inspection-report', name: 'inspection_report', title: 'تقرير الفحص', category: 'utility', status: 'approved', body: 'أهلاً {الاسم}، تقرير فحص سيارتك {المركبة} جاهز مع الصور.', buttons: ['download_pdf'], sentThisMonth: 1_780, readRatePct: 89, submittedAt: at(-100 * DAY) }),
    tpl({ id: 'wa-feedback', name: 'feedback_request', title: 'طلب تقييم', category: 'utility', status: 'approved', body: 'شكراً لزيارتك {اسم_الورشة}. كيف كانت تجربتك معنا؟', buttons: [], sentThisMonth: 2_290, readRatePct: 64, submittedAt: at(-80 * DAY) }),
    tpl({ id: 'wa-tenant-welcome', name: 'tenant_welcome', title: 'ترحيب بمنشأة جديدة', category: 'utility', status: 'approved', body: 'أهلاً بكم في سلس أوتو، {اسم_الورشة}. حسابكم جاهز، وفريق الدعم معكم على الرقم {رقم_الدعم}.', buttons: [], sentThisMonth: 18, readRatePct: 100, submittedAt: at(-60 * DAY) }),
  ]
}
/* ── end tickets group ── */

/* ═══════════════════════ Control Room · tenants group ═══════════════════════
 * The demo content of CRTenants, CRTenant, CRBilling and CRPartners
 * (SALIS AUTO — Control Room, those four boards): Al-Wisam's profile, Al-Najm's
 * failed payments, the Al-Rayyan trial, Al-Masar's commission.
 *
 * Amounts follow the foundation's own prices rather than the boards' (Starter
 * 490 a month, Growth 990 a branch a month — what the tenants and requests
 * above already carry), so an invoice, a tenant's MRR and a plan's price agree
 * wherever they meet. Invoice totals include 15% VAT as issued. */

/** One tenant's platform-side profile, as CRTenant shows it. */
export interface CrTenantProfileSeed {
  crNumber: string | null
  vatNumber: string | null
  owner: CrTenantPersonRow | null
  ownerMobile: string | null
  people: CrTenantPersonRow[]
  links: CrTenantLinkKey[]
  settings: CrTenantSettingRow[]
  history: CrTenantEventRow[]
  supportAccess: boolean
  betaFeatures: boolean
  renewsAt: string | null
  method: CrPaymentMethod | null
  /** Invoices the open incident holds back for this tenant. */
  heldInvoices: number
}

export interface CrTenantsGroupSeed {
  health: CrTenantHealthRow[]
  profiles: Record<string, CrTenantProfileSeed>
  branchRequests: CrBranchRequestRow[]
  /** Tickets answered with a ready reply this session. */
  repliedTicketIds: string[]
  /** «هذا الشهر» on the directory. */
  month: { joined: number; cancelled: number; netMrrChangeHalalas: number }
  invoices: CrTenantInvoiceRow[]
  dunning: CrDunningRow[]
  /** Approvals of billing's own; refunds and discounts are the requests. */
  approvals: CrBillingApprovalRow[]
  plans: Omit<CrPlanRow, 'tenants'>[]
  addOns: { branchHalalas: number; userHalalas: number }
  revenueByPlan: { plan: CrPlan; mrrHalalas: number }[]
  collection: { ratePct: number; autoRetries: number; retryWindowDays: number; secondApprovalAboveHalalas: number }
  partners: CrPartnerRow[]
  program: CrPartnerProgram
  supportSessionMinutes: number
}

/** Seeds the group and adds its own records to the shared lists: two tenants
 *  (a trial and a pending sign-up) and one ticket from Al-Wisam. The ids of the
 *  foundation's records are untouched. */
function seedTenantsGroup(now: Date, tenants: CrTenantRow[], tickets: CrTicketRow[]): CrTenantsGroupSeed {
  const MINUTE_MS = 60_000
  const DAY_MS = 24 * 60 * MINUTE_MS
  const at = (offsetMs: number) => new Date(now.getTime() + offsetMs).toISOString()
  const days = (n: number) => at(n * DAY_MS)
  /** `YYYY-MM` of the month `n` months before this one. */
  const period = (n: number) => {
    const d = new Date(now.getFullYear(), now.getMonth() - n, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  }
  /** The first of the month `n` months from this one. */
  const firstOf = (n: number) => new Date(now.getFullYear(), now.getMonth() + n, 1, 9, 0, 0, 0).toISOString()

  tenants.push(
    {
      id: 't-almajd',
      name: 'Al-Majd Auto Workshop',
      nameAr: 'ورشة المجد للسيارات',
      city: 'Madinah',
      cityAr: 'المدينة المنورة',
      plan: 'growth',
      status: 'active',
      branches: 1,
      users: { total: 6, active: 6 },
      mrrHalalas: null,
      lastActiveAt: at(-3 * 60 * MINUTE_MS),
      createdAt: days(-9),
    },
    {
      id: 't-alkhaleej',
      name: 'Al-Khaleej Auto Centre',
      nameAr: 'مركز الخليج للسيارات',
      city: 'Khobar',
      cityAr: 'الخبر',
      plan: 'growth',
      status: 'active',
      branches: 2,
      users: { total: 1, active: 0 },
      mrrHalalas: null,
      lastActiveAt: null,
      createdAt: days(-1),
    },
  )

  tickets.push({
    id: 'tck-26-1838',
    code: 'TCK-26-1838',
    subject: 'كيف أضيف الختم للفاتورة؟',
    requesterKind: 'tenant',
    tenantId: 't-alwisam',
    requesterName: 'Al-Wisam Cars Workshop',
    requesterNameAr: 'ورشة الوسام للسيارات',
    channel: 'in_app',
    priority: 'P3',
    category: 'invoicing',
    status: 'new',
    assigneeId: null,
    assigneeName: null,
    incidentId: null,
    slaDueAt: at(20 * 60 * MINUTE_MS),
    createdAt: at(-70 * MINUTE_MS),
  })

  const health = (row: Partial<CrTenantHealthRow> & { tenantId: string }): CrTenantHealthRow => ({
    stage: 'active',
    healthScore: null,
    trialEndsAt: null,
    jobCardsThisMonth: 0,
    invoicesThisMonth: 0,
    failedPayments: 0,
    incidentId: null,
    successOwnerId: null,
    lastCallAt: null,
    region: null,
    regionAr: null,
    ...row,
  })

  const healthRows: CrTenantHealthRow[] = [
    health({ tenantId: 't-alfahd', healthScore: 71, jobCardsThisMonth: 212, invoicesThisMonth: 640, incidentId: 'inc-26-031' }),
    health({ tenantId: 't-alwisam', healthScore: 92, jobCardsThisMonth: 486, invoicesThisMonth: 1_420, incidentId: 'inc-26-031' }),
    health({ tenantId: 't-alnajm', healthScore: 48, jobCardsThisMonth: 31, invoicesThisMonth: 58, failedPayments: 3 }),
    health({ tenantId: 't-alrayyan', stage: 'trial', healthScore: 64, trialEndsAt: days(2), jobCardsThisMonth: 41, invoicesThisMonth: 37 }),
    health({ tenantId: 't-alitqan', healthScore: 88, jobCardsThisMonth: 1_310, invoicesThisMonth: 3_980, region: 'Riyadh and the Eastern Province', regionAr: 'الرياض والشرقية' }),
    health({ tenantId: 't-aldiqqa', healthScore: 90, jobCardsThisMonth: 940, invoicesThisMonth: 2_760 }),
    health({ tenantId: 't-alsahm', healthScore: 22, jobCardsThisMonth: 3, invoicesThisMonth: 2 }),
    health({ tenantId: 't-alsaqr', healthScore: 18, jobCardsThisMonth: 1, invoicesThisMonth: 0 }),
    health({ tenantId: 't-alwaha', healthScore: 35, jobCardsThisMonth: 12, invoicesThisMonth: 9 }),
    health({ tenantId: 't-albairaq', healthScore: 15, jobCardsThisMonth: 0, invoicesThisMonth: 0 }),
    health({ tenantId: 't-almasar', healthScore: 11, jobCardsThisMonth: 0, invoicesThisMonth: 0 }),
    health({ tenantId: 't-alrukn', healthScore: 39, jobCardsThisMonth: 7, invoicesThisMonth: 5 }),
    health({ tenantId: 't-alnakheel', healthScore: 30, jobCardsThisMonth: 4, invoicesThisMonth: 3 }),
    health({ tenantId: 't-alofuq', healthScore: 14, jobCardsThisMonth: 0, invoicesThisMonth: 0 }),
    health({ tenantId: 't-alshorouq', healthScore: 20, jobCardsThisMonth: 2, invoicesThisMonth: 1 }),
    health({ tenantId: 't-almajd', stage: 'trial', healthScore: 70, trialEndsAt: days(5), jobCardsThisMonth: 58, invoicesThisMonth: 44 }),
    health({ tenantId: 't-alkhaleej', stage: 'pending' }),
  ]

  const wisamOwner: CrTenantPersonRow = {
    id: 'u-wisam-khalid',
    name: 'Khalid Al-Omari',
    nameAr: 'خالد العمري',
    role: 'owner',
    branch: null,
    branchAr: null,
    lastSignInAt: (() => {
      const d = new Date(now)
      d.setHours(8, 2, 0, 0)
      return d.toISOString()
    })(),
  }

  const profiles: Record<string, CrTenantProfileSeed> = {
    't-alwisam': {
      crNumber: '1010998877',
      vatNumber: '300112233400003',
      owner: wisamOwner,
      ownerMobile: '+966 55 000 1122',
      people: [
        wisamOwner,
        { id: 'u-wisam-nouf', name: 'Nouf Al-Otaibi', nameAr: 'نوف العتيبي', role: 'service_advisor', branch: 'Al-Rawdah', branchAr: 'الروضة', lastSignInAt: at(-40 * MINUTE_MS) },
      ],
      links: ['zatca', 'whatsapp', 'bank'],
      settings: [
        { key: 'invoice_template', value: 'كلاسيكي · كحلي · ختم وتوقيع', enabled: true },
        { key: 'booking_page', value: 'salis.app/alwisam', enabled: true },
        { key: 'beta_features', value: 'المساعد · الورشة المتصلة', enabled: true },
      ],
      history: [
        { id: 'ev-wisam-3', kind: 'support_access', actorName: 'Reem Al-Shahri', at: days(-23), minutes: 30, fromValue: null, toValue: null, reason: null },
        { id: 'ev-wisam-2', kind: 'plan_change', actorName: 'Khalid Al-Omari', at: days(-128), minutes: null, fromValue: 'starter', toValue: 'growth', reason: null },
        { id: 'ev-wisam-1', kind: 'zatca_onboarding', actorName: 'Lama Al-Dosari', at: days(-290), minutes: null, fromValue: null, toValue: null, reason: null },
      ],
      supportAccess: true,
      betaFeatures: true,
      renewsAt: days(19),
      method: 'mada',
      heldInvoices: 12,
    },
    't-alfahd': {
      crNumber: '2050114433',
      vatNumber: '310224466500003',
      owner: { id: 'u-fahd-saad', name: 'Saad Al-Fahd', nameAr: 'سعد الفهد', role: 'owner', branch: null, branchAr: null, lastSignInAt: at(-25 * MINUTE_MS) },
      ownerMobile: '+966 50 411 2290',
      people: [],
      links: ['zatca', 'whatsapp'],
      settings: [{ key: 'invoice_template', value: 'حديث · أزرق', enabled: true }],
      history: [],
      supportAccess: true,
      betaFeatures: false,
      renewsAt: days(8),
      method: 'mada',
      heldInvoices: 31,
    },
    't-alnajm': {
      crNumber: '2051087765',
      vatNumber: '310998877600003',
      owner: { id: 'u-najm-majed', name: 'Majed Al-Harthi', nameAr: 'ماجد الحارثي', role: 'owner', branch: null, branchAr: null, lastSignInAt: days(-1) },
      ownerMobile: '+966 53 220 8714',
      people: [],
      links: ['zatca'],
      settings: [],
      history: [
        { id: 'ev-najm-1', kind: 'plan_change', actorName: 'Majed Al-Harthi', at: days(-34), minutes: null, fromValue: 'growth', toValue: 'starter', reason: null },
      ],
      supportAccess: false,
      betaFeatures: false,
      renewsAt: days(-4),
      method: 'card',
      heldInvoices: 0,
    },
  }

  const branchRequests: CrBranchRequestRow[] = [
    { id: 'br-alwisam-narjis', tenantId: 't-alwisam', branchName: 'Al-Narjis', branchNameAr: 'النرجس', monthlyHalalas: 49_000, status: 'pending', createdAt: days(-1) },
  ]

  const invoice = (row: Omit<CrTenantInvoiceRow, 'failedAttempts' | 'paymentLinkSentAt'> & Partial<CrTenantInvoiceRow>): CrTenantInvoiceRow => ({
    failedAttempts: 0,
    paymentLinkSentAt: null,
    ...row,
  })

  const invoices: CrTenantInvoiceRow[] = [
    invoice({ id: 'pinv-26-0412', number: 'INV-SA-26-0412', tenantId: 't-alitqan', tenantName: 'Al-Itqan Group', tenantNameAr: 'مجموعة الإتقان', period: period(1), plan: 'growth', method: 'bank_transfer', totalHalalas: 683_100, status: 'paid', issuedAt: firstOf(0) }),
    invoice({ id: 'pinv-26-0410', number: 'INV-SA-26-0410', tenantId: 't-alwisam', tenantName: 'Al-Wisam Cars Workshop', tenantNameAr: 'ورشة الوسام للسيارات', period: period(1), plan: 'growth', method: 'mada', totalHalalas: 113_850, status: 'paid', issuedAt: firstOf(0) }),
    invoice({ id: 'pinv-26-0409', number: 'INV-SA-26-0409', tenantId: 't-aldiqqa', tenantName: 'Al-Diqqa Auto Centre', tenantNameAr: 'مركز الدقة لصيانة السيارات', period: period(1), plan: 'enterprise', method: 'bank_transfer', totalHalalas: 685_400, status: 'paid', issuedAt: firstOf(0) }),
    invoice({ id: 'pinv-26-0408', number: 'INV-SA-26-0408', tenantId: 't-alfahd', tenantName: 'Al-Fahd Auto Workshop', tenantNameAr: 'ورشة الفهد لصيانة السيارات', period: period(1), plan: 'growth', method: 'mada', totalHalalas: 227_700, status: 'paid', issuedAt: firstOf(0) }),
    invoice({ id: 'pinv-26-0405', number: 'INV-SA-26-0405', tenantId: 't-alnajm', tenantName: 'Al-Najm Workshop', tenantNameAr: 'ورشة النجم', period: period(1), plan: 'starter', method: 'card', totalHalalas: 56_350, status: 'overdue', failedAttempts: 3, issuedAt: firstOf(0) }),
    invoice({ id: 'pinv-26-0377', number: 'INV-SA-26-0377', tenantId: 't-alwisam', tenantName: 'Al-Wisam Cars Workshop', tenantNameAr: 'ورشة الوسام للسيارات', period: period(2), plan: 'growth', method: 'mada', totalHalalas: 113_850, status: 'paid', issuedAt: firstOf(-1) }),
  ]

  /* Six overdue subscriptions for 11,880.00 in all — the foundation's billing
   * summary: Al-Najm's on its own line, the other five grouped. */
  const dunning: CrDunningRow[] = [
    { id: 'dn-alnajm', tenantId: 't-alnajm', tenantName: 'Al-Najm Workshop', tenantNameAr: 'ورشة النجم', tenantCount: 1, attempt: 3, maxAttempts: 3, pausesInDays: 7, amountHalalas: 56_350, action: 'call', assigneeId: null, remindedAt: null },
    { id: 'dn-others', tenantId: null, tenantName: null, tenantNameAr: null, tenantCount: 5, attempt: 2, maxAttempts: 3, pausesInDays: null, amountHalalas: 1_131_650, action: 'remind', assigneeId: null, remindedAt: null },
  ]

  const approvals: CrBillingApprovalRow[] = [
    { id: 'ap-credit-alfahd', kind: 'credit_note', requestId: null, tenantId: 't-alfahd', tenantName: 'Al-Fahd Auto Workshop', tenantNameAr: 'ورشة الفهد لصيانة السيارات', amountHalalas: -6_600, discountPct: null, days: 1, reason: 'incident_compensation', branches: null, requestedById: 'st-noura', needsSecondApproval: false, status: 'pending' },
    { id: 'ap-trial-alrayyan', kind: 'trial_extension', requestId: null, tenantId: 't-alrayyan', tenantName: 'Al-Rayyan Workshop', tenantNameAr: 'ورشة الريان', amountHalalas: null, discountPct: null, days: 7, reason: 'trial_extension', branches: null, requestedById: 'st-omar', needsSecondApproval: false, status: 'pending' },
  ]

  const partner = (row: Omit<CrPartnerRow, 'workshops' | 'branches' | 'commissionPct' | 'commissionDueHalalas' | 'commissionApprovedAt' | 'contractHalalas' | 'tenantId' | 'offerSentAt' | 'autoChecksPassed' | 'referralCode' | 'region' | 'regionAr'> & Partial<CrPartnerRow>): CrPartnerRow => ({
    region: null,
    regionAr: null,
    workshops: null,
    branches: null,
    commissionPct: null,
    commissionDueHalalas: null,
    commissionApprovedAt: null,
    contractHalalas: null,
    tenantId: null,
    offerSentAt: null,
    autoChecksPassed: true,
    referralCode: null,
    ...row,
  })

  const partners: CrPartnerRow[] = [
    partner({ id: 'pt-almasar', name: 'Al-Masar Solutions Est.', nameAr: 'مؤسسة المسار للحلول', kind: 'agent', status: 'active', region: 'Eastern Province', regionAr: 'الشرقية', workshops: 23, commissionPct: 15, commissionDueHalalas: 418_000, referralCode: 'almasar', createdAt: days(-410) }),
    partner({ id: 'pt-fahdtech', name: 'Fahd Tech', nameAr: 'فهد التقنية', kind: 'agent', status: 'active', region: 'Jeddah', regionAr: 'جدة', workshops: 11, commissionPct: 15, commissionDueHalalas: 196_000, referralCode: 'fahdtech', createdAt: days(-260) }),
    partner({ id: 'pt-alwaha', name: 'Al-Waha Marketing', nameAr: 'الواحة للتسويق', kind: 'agent', status: 'active', region: 'Riyadh', regionAr: 'الرياض', workshops: 6, commissionPct: 15, referralCode: 'alwaha', createdAt: days(-150) }),
    partner({ id: 'pt-alitqan', name: 'Al-Itqan Group', nameAr: 'مجموعة الإتقان', kind: 'franchise', status: 'active', branches: 6, contractHalalas: 594_000, tenantId: 't-alitqan', createdAt: days(-530) }),
    partner({ id: 'pt-gulfnet', name: 'Gulf Maintenance Network', nameAr: 'شبكة صيانة الخليج', kind: 'franchise', status: 'negotiating', region: 'Eastern Province', regionAr: 'الشرقية', branches: 4, createdAt: days(-12) }),
    partner({ id: 'pt-daralteqnia', name: 'Dar Al-Teqnia', nameAr: 'دار التقنية', kind: 'technology', status: 'active', region: 'Riyadh', regionAr: 'الرياض', commissionPct: 5, referralCode: 'daralteqnia', createdAt: days(-90) }),
    partner({ id: 'pt-albunyan', name: 'Al-Bunyan Est.', nameAr: 'مؤسسة البنيان', kind: 'agent', status: 'applied', region: 'Qassim', regionAr: 'القصيم', createdAt: days(-2) }),
  ]

  return {
    health: healthRows,
    profiles,
    branchRequests,
    repliedTicketIds: [],
    month: { joined: 17, cancelled: 3, netMrrChangeHalalas: 2_140_000 },
    invoices,
    dunning,
    approvals,
    plans: [
      { plan: 'starter', monthlyHalalas: 49_000, perBranch: false, branches: 1, users: 8, scope: 'billing_and_cards' },
      { plan: 'growth', monthlyHalalas: 99_000, perBranch: true, branches: null, users: 20, scope: 'all_modules' },
      { plan: 'enterprise', monthlyHalalas: null, perBranch: false, branches: null, users: null, scope: 'contract' },
    ],
    addOns: { branchHalalas: 49_000, userHalalas: 4_900 },
    /* Platform-wide, summing to the 318,600.00 MRR of the home page. */
    revenueByPlan: [
      { plan: 'growth', mrrHalalas: 18_029_000 },
      { plan: 'starter', mrrHalalas: 8_019_000 },
      { plan: 'enterprise', mrrHalalas: 5_812_000 },
    ],
    collection: { ratePct: 97.8, autoRetries: 3, retryWindowDays: 7, secondApprovalAboveHalalas: 100_000 },
    partners,
    program: { firstYearPct: 15, laterPct: 5, minimumWorkshops: 5, minimumMonths: 6, referralBase: 'salis.app/p/', nextPayoutAt: firstOf(1) },
    supportSessionMinutes: 30,
  }
}
/* ═════════════════════ end Control Room · tenants group ═════════════════════ */
