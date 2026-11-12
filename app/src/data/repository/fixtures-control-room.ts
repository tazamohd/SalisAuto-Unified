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
  }
}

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
