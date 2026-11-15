/* The Control Room health group's demo rows — CRHealth, CRIncident,
 * CRAnalytics, CRReleases — from those boards' own content. Seeded from
 * `seedControlRoom` (`./fixtures-control-room.ts`) as its `healthGroup`;
 * incidents, tickets, tenants and staff are the shared rows there, referenced
 * by id. Shown only in the demo build. */
import type {
  CrAnalytics,
  CrReleaseAnnouncementRow,
  CrFeatureFlagRow,
  CrHealthCheckRow,
  CrHealthResources,
  CrIncidentDetail,
  CrReleaseRow,
  CrReleaseRule,
  CrReleases,
  CrStaffRow,
} from './rows-control-room'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

/** An incident's detail as the store keeps it: people and tenants by id,
 *  resolved to rows when it is read. */
export interface CrIncidentDetailSeed
  extends Omit<CrIncidentDetail, 'incident' | 'lead' | 'comms' | 'linkedTickets' | 'affected'> {
  commsId: string | null
  /** Tickets linked to the incident that are not in the demo ticket list. */
  unlistedLinkedTickets: number
  affected: { tenantId: string; pendingInvoices: number; ticketCode: string | null }[]
}

export interface CrHealthGroupDemo {
  checks: CrHealthCheckRow[]
  resources: CrHealthResources
  /** The engineer who takes over the on-call shift, and when. */
  onCallNext: { staff: CrStaffRow; from: string } | null
  incidentDetails: Record<string, CrIncidentDetailSeed>
  analytics: CrAnalytics
  releases: CrReleaseRow[]
  flags: CrFeatureFlagRow[]
  announcements: CrReleaseAnnouncementRow[]
  deploy: Omit<CrReleases['deploy'], 'lastDeployAt'>
  rules: CrReleaseRule[]
  peakHours: CrReleases['peakHours']
}

export function seedHealthGroup(now: Date): CrHealthGroupDemo {
  const at = (offsetMs: number) => new Date(now.getTime() + offsetMs).toISOString()
  const todayAt = (hours: number, minutes: number) => {
    const d = new Date(now)
    d.setHours(hours, minutes, 0, 0)
    return d.toISOString()
  }
  /** The next given weekday (0 = Sunday) at a wall-clock hour, after today. */
  const nextWeekday = (weekday: number, hours: number) => {
    const d = new Date(now)
    d.setHours(hours, 0, 0, 0)
    d.setDate(d.getDate() + (((weekday - d.getDay() + 7) % 7) || 7))
    return d.toISOString()
  }

  const check = (
    row: Pick<CrHealthCheckRow, 'id' | 'tab' | 'name' | 'nameAr'> & Partial<CrHealthCheckRow>,
  ): CrHealthCheckRow => ({
    kind: 'component',
    state: 'ok',
    uptimePct: null,
    tenants: null,
    alertRule: null,
    metrics: [],
    alert: false,
    incidentId: null,
    action: null,
    done: null,
    ...row,
  })

  const checks: CrHealthCheckRow[] = [
    // Services
    check({ id: 'hc-web', tab: 'services', name: 'Workshop app · web', nameAr: 'تطبيق الورش · ويب', uptimePct: 99.99, metrics: [{ kind: 'response_ms', value: 180 }, { kind: 'error_pct', value: 0.02 }] }),
    check({ id: 'hc-mobile', tab: 'services', name: 'Mobile apps', nameAr: 'تطبيقات الجوال', uptimePct: 99.97, metrics: [{ kind: 'label', text: 'iOS · Android', textAr: 'iOS و Android' }, { kind: 'crash_pct', value: 0.1 }] }),
    check({ id: 'hc-customer', tab: 'services', name: 'Customer app and portal', nameAr: 'تطبيق العملاء والبوابة', uptimePct: 99.98, metrics: [{ kind: 'response_ms', value: 210 }] }),
    check({ id: 'hc-db', tab: 'services', name: 'Database', nameAr: 'قاعدة البيانات', metrics: [{ kind: 'load_pct', value: 41 }, { kind: 'backup_at', at: todayAt(3, 0) }] }),
    check({ id: 'hc-queue', tab: 'services', name: 'Message queue', nameAr: 'طابور الرسائل', state: 'delayed', metrics: [{ kind: 'queued', value: 1_240 }], alert: true, action: 'add_workers' }),
    check({ id: 'hc-files', tab: 'services', name: 'File storage', nameAr: 'تخزين الملفات', uptimePct: 100, metrics: [{ kind: 'response_ms', value: 95 }] }),
    check({ id: 'hc-signin', tab: 'services', name: 'Sign-in and OTP', nameAr: 'الدخول ورموز التحقق', uptimePct: 99.99, metrics: [{ kind: 'response_ms', value: 240 }] }),
    // Outside links — shown, never called (register rows G-06, G-09, G-16, G-18).
    check({ id: 'hc-zatca', tab: 'integrations', name: 'Fatoora · ZATCA', nameAr: 'فاتورة · هيئة الزكاة', state: 'affected', metrics: [{ kind: 'rejection_pct', value: 4 }, { kind: 'timeouts' }, { kind: 'since', at: todayAt(9, 12) }], incidentId: 'inc-26-031' }),
    check({ id: 'hc-whatsapp', tab: 'integrations', name: 'WhatsApp Business', nameAr: 'واتساب للأعمال', metrics: [{ kind: 'delivery_pct', value: 99.2 }] }),
    check({ id: 'hc-payments', tab: 'integrations', name: 'Mada and Apple Pay', nameAr: 'مدى و Apple Pay' }),
    check({ id: 'hc-najm', tab: 'integrations', name: 'Najm insurance', nameAr: 'نجم للتأمين' }),
    check({ id: 'hc-banks', tab: 'integrations', name: 'Bank statements', nameAr: 'كشوف البنوك', metrics: [{ kind: 'label', text: 'Al Rajhi · SNB · Alinma', textAr: 'الراجحي · الأهلي · الإنماء' }] }),
    check({ id: 'hc-sms', tab: 'integrations', name: 'SMS gateway', nameAr: 'بوابة الرسائل النصية', metrics: [{ kind: 'delivery_pct', value: 98.7 }] }),
    check({ id: 'hc-email', tab: 'integrations', name: 'Email delivery', nameAr: 'إرسال البريد', metrics: [{ kind: 'delivery_pct', value: 99.6 }] }),
    // Performance
    check({ id: 'hc-riyadh', tab: 'performance', kind: 'region', name: 'Riyadh', nameAr: 'الرياض', state: null, tenants: 118, metrics: [{ kind: 'p95_ms', value: 240 }] }),
    check({ id: 'hc-jeddah', tab: 'performance', kind: 'region', name: 'Jeddah', nameAr: 'جدة', state: null, tenants: 54, metrics: [{ kind: 'p95_ms', value: 260 }] }),
    check({ id: 'hc-eastern', tab: 'performance', kind: 'region', name: 'Eastern Province', nameAr: 'الشرقية', state: null, tenants: 31, metrics: [{ kind: 'p95_ms', value: 290 }] }),
    check({ id: 'hc-slowest', tab: 'performance', kind: 'screen', name: 'Al-Itqan Group inventory', nameAr: 'مخزون مجموعة الإتقان', state: 'slow', metrics: [{ kind: 'p95_ms', value: 2_100 }, { kind: 'items', value: 48_000 }, { kind: 'ticket', code: 'TCK-26-1836' }], action: 'escalate' }),
    // Alerts
    check({ id: 'al-rejections', tab: 'alerts', kind: 'alert', name: 'Fatoora · ZATCA', nameAr: 'فاتورة · هيئة الزكاة', state: 'critical', alertRule: { rule: 'invoice_rejections', threshold: 3 }, metrics: [{ kind: 'since', at: todayAt(9, 12) }, { kind: 'owner', staffId: 'st-faisal' }], alert: true, incidentId: 'inc-26-031' }),
    check({ id: 'al-queue', tab: 'alerts', kind: 'alert', name: 'Message queue', nameAr: 'طابور الرسائل', state: 'warning', alertRule: { rule: 'queue_depth', threshold: 1_000 }, metrics: [{ kind: 'since', at: todayAt(9, 30) }, { kind: 'owner', staffId: 'st-faisal' }], alert: true }),
    check({ id: 'al-certificate', tab: 'alerts', kind: 'alert', name: 'salis.app', nameAr: 'salis.app', state: 'warning', alertRule: { rule: 'certificate_expiry', threshold: 30 }, metrics: [{ kind: 'label', text: 'salis.app', textAr: null }, { kind: 'expires_at', at: at(21 * DAY) }], alert: true, action: 'renew_certificate' }),
  ]

  const incidentDetails: Record<string, CrIncidentDetailSeed> = {
    'inc-26-031': {
      stage: 'contain',
      commsId: 'st-reem',
      unlistedLinkedTickets: 5,
      events: [
        { id: 'ev-1', at: todayAt(9, 12), planned: false, figure: null, approval: null, text: 'Automatic alert: invoice rejections at 4%', textAr: 'تنبيه آلي: رفض الفواتير 4%' },
        { id: 'ev-2', at: todayAt(9, 18), planned: false, figure: null, approval: null, text: 'Faisal took it · Reem on communication', textAr: 'فيصل استلم · ريم للتواصل' },
        { id: 'ev-3', at: todayAt(9, 31), planned: false, figure: null, approval: null, text: 'Cause: ZATCA changed its signing certificate', textAr: 'السبب: تغيير شهادة التوقيع لدى الهيئة' },
        { id: 'ev-4', at: todayAt(9, 40), planned: false, figure: null, approval: null, text: 'Update to the affected tenants on WhatsApp and the status page', textAr: 'تحديث للمتأثرين على واتساب وصفحة الحالة' },
        { id: 'ev-5', at: todayAt(10, 5), planned: false, figure: 812, approval: null, text: 'Interim fix: retry every 5 min · 812 invoices sent', textAr: 'إصلاح مؤقت: إعادة المحاولة كل 5 د · 812 فاتورة أُرسلت' },
        { id: 'ev-6', at: todayAt(23, 0), planned: true, figure: null, approval: { approvedAt: null, approvedBy: null }, text: 'Deploy the permanent fix', textAr: 'نشر الإصلاح الدائم' },
      ],
      affected: [
        { tenantId: 't-alitqan', pendingInvoices: 211, ticketCode: null },
        { tenantId: 't-alfahd', pendingInvoices: 64, ticketCode: 'TCK-26-1842' },
        { tenantId: 't-alwisam', pendingInvoices: 12, ticketCode: null },
      ],
      othersAffected: { tenants: 14, pendingInvoices: 96, maxEach: 9 },
      updates: [
        { id: 'upd-031-1', n: 1, at: todayAt(9, 40), message: 'نعمل على تأخر إرسال الفواتير للهيئة. الفواتير محفوظة ولن يضيع شيء.', channels: 'all', tenants: 17, readBy: 16, attachedToTickets: 4 },
        { id: 'upd-031-2', n: 2, at: todayAt(10, 5), message: 'إصلاح مؤقت يعمل: أُرسلت 812 فاتورة والباقي يُرسل كل 5 دقائق.', channels: 'all', tenants: 17, readBy: 14, attachedToTickets: 5 },
      ],
      statusPage: { subscribers: 612, updatedAt: todayAt(10, 5) },
      nextUpdateDueAt: at(30 * MINUTE),
      draft: {
        text: '812 invoices have been sent. The permanent fix goes out tonight at 11 pm and needs nothing from you.',
        textAr: 'أُرسلت 812 فاتورة. الإصلاح الدائم الليلة 11 م ولا يتطلب منكم شيئاً.',
      },
      rootCause: { text: 'We were not warned of the certificate change in advance', textAr: 'لم نُنبَّه لتغيير الشهادة مسبقاً' },
      whatWorked: { text: 'No invoice was lost · the queue kept everything', textAr: 'لم تضع أي فاتورة · الطابور حفظ كل شيء' },
      followUps: [
        { id: 'fu-1', ownerId: 'st-faisal', taskCreatedAt: null, text: 'Alert 30 days before any certificate expires', textAr: 'تنبيه قبل انتهاء أي شهادة بـ 30 يوماً' },
        { id: 'fu-2', ownerId: 'st-reem', taskCreatedAt: null, text: 'Incident message to tenants within 10 min instead of 28', textAr: 'رسالة الحادثة للمنشآت خلال 10 د بدلاً من 28' },
      ],
      assurance: {
        title: { text: 'No invoice is lost', textAr: 'لا فاتورة تضيع' },
        body: {
          text: 'Every invoice is in the queue and goes out automatically after the fix. Workshops hand cars over as normal.',
          textAr: 'كل الفواتير في الطابور وتُرسل تلقائياً بعد الإصلاح. الورش تسلّم السيارات بشكل طبيعي.',
        },
      },
    },
    'inc-26-030': {
      stage: 'review',
      commsId: 'st-reem',
      unlistedLinkedTickets: 3,
      events: [
        { id: 'ev-1', at: at(-3 * DAY), planned: false, figure: null, approval: null, text: 'Automatic alert: reminder queue above 30 minutes', textAr: 'تنبيه آلي: طابور التذكير أكثر من 30 دقيقة' },
        { id: 'ev-2', at: at(-3 * DAY + 25 * MINUTE), planned: false, figure: null, approval: null, text: 'Cause: Meta rate limit after a template change', textAr: 'السبب: حد الإرسال لدى Meta بعد تعديل قالب' },
        { id: 'ev-3', at: at(-3 * DAY + 70 * MINUTE), planned: false, figure: 4_310, approval: null, text: 'Resolved · 4,310 reminders delivered', textAr: 'حُلّت · سُلّمت 4,310 رسالة تذكير' },
      ],
      affected: [],
      othersAffected: { tenants: 32, pendingInvoices: 0, maxEach: 0 },
      updates: [
        { id: 'upd-030-1', n: 1, at: at(-3 * DAY + 20 * MINUTE), message: 'رسائل التذكير متأخرة وستصل خلال الساعة.', channels: 'in_app', tenants: 32, readBy: 27, attachedToTickets: 2 },
        { id: 'upd-030-2', n: 2, at: at(-3 * DAY + 45 * MINUTE), message: 'بدأ التسليم ويكتمل خلال 30 دقيقة.', channels: 'in_app', tenants: 32, readBy: 25, attachedToTickets: 3 },
        { id: 'upd-030-3', n: 3, at: at(-3 * DAY + 70 * MINUTE), message: 'سُلّمت كل رسائل التذكير. شكراً لصبركم.', channels: 'all', tenants: 32, readBy: 29, attachedToTickets: 3 },
      ],
      statusPage: { subscribers: 598, updatedAt: at(-3 * DAY + 70 * MINUTE) },
      nextUpdateDueAt: null,
      draft: { text: 'All reminders were delivered.', textAr: 'سُلّمت كل رسائل التذكير.' },
      rootCause: { text: 'A template change raised the send rate above the Meta limit', textAr: 'تعديل القالب رفع معدل الإرسال فوق حد Meta' },
      whatWorked: { text: 'The queue held every reminder · none was dropped', textAr: 'الطابور حفظ كل رسالة · لم تسقط أي رسالة' },
      followUps: [
        { id: 'fu-1', ownerId: 'st-faisal', taskCreatedAt: at(-2 * DAY), text: 'Spread reminder sends across the hour', textAr: 'توزيع إرسال التذكير على الساعة' },
      ],
      assurance: null,
    },
  }

  const analytics: CrAnalytics = {
    windowDays: 30,
    funnel: [
      { step: 'signed_up', tenants: 58, nudge: null },
      { step: 'profile_completed', tenants: 55, nudge: null },
      { step: 'logo_uploaded', tenants: 49, nudge: null },
      { step: 'first_job_card', tenants: 38, nudge: null },
      { step: 'first_invoice', tenants: 33, nudge: null },
      { step: 'subscribed', tenants: 24, nudge: null },
    ],
    features: [
      { feature: 'job_cards', adoptionPct: 98, isNew: false, attention: false, note: null },
      { feature: 'quotes', adoptionPct: 71, isNew: false, attention: false, note: null },
      { feature: 'e_signature', adoptionPct: 64, isNew: true, attention: false, note: { text: '20 workshops · 64% of quotes signed within an hour', textAr: '20 ورشة · 64% من العروض تُوقّع خلال ساعة' } },
      { feature: 'inventory', adoptionPct: 38, isNew: false, attention: true, note: { text: 'Lower in small workshops', textAr: 'أقل في الورش الصغيرة' } },
      { feature: 'assistant', adoptionPct: 22, isNew: false, attention: false, note: null },
    ],
    retention: [
      { months: 3, retainedPct: 89, cohort: { text: 'Workshops that joined in the first quarter', textAr: 'من ورش الربع الأول' } },
      { months: 6, retainedPct: 84, cohort: null },
    ],
    topCancellation: { reason: { text: 'The system is bigger than we need', textAr: 'النظام أكبر من حاجتنا' }, count: 5, of: 12 },
    insight: {
      text: 'Workshops that create their first job card on day one subscribe three times as often. We are adding a sample job card to setup.',
      textAr: 'الورش التي تنشئ أول بطاقة في يومها الأول تشترك 3 أضعاف. نضيف «بطاقة تجريبية» في الإعداد.',
    },
  }

  const release = (row: Pick<CrReleaseRow, 'id' | 'version' | 'title' | 'titleAr' | 'status'> & Partial<CrReleaseRow>): CrReleaseRow => ({
    rollout: 'gradual',
    scheduledAt: null,
    publishedAt: null,
    ownerId: null,
    ownerName: null,
    testsPassPct: null,
    reachTenants: null,
    reachPct: null,
    errorsSinceRelease: null,
    approvedBy: null,
    ...row,
  })

  const releases: CrReleaseRow[] = [
    release({ id: 'rel-2-14', version: '2.14', title: 'ZATCA link fix', titleAr: 'إصلاح الربط مع الهيئة', status: 'scheduled', scheduledAt: todayAt(23, 0), ownerId: 'st-faisal', testsPassPct: 100 }),
    release({ id: 'rel-2-13', version: '2.13', title: 'Workshop identity and templates', titleAr: 'هوية الورشة والقوالب', status: 'published', publishedAt: at(-18 * DAY), ownerId: 'st-faisal', testsPassPct: 100, reachPct: 100, errorsSinceRelease: 0 }),
    release({ id: 'rel-2-12', version: '2.12', title: 'E-signature for quotes', titleAr: 'التوقيع الإلكتروني لعروض الأسعار', status: 'rolling_out', rollout: 'selected', publishedAt: at(-2 * DAY), ownerId: 'st-faisal', testsPassPct: 100, reachTenants: 20, errorsSinceRelease: 0 }),
  ]

  const flags: CrFeatureFlagRow[] = [
    { id: 'ff-esign', feature: 'e_signature', state: 'pilot', tenants: 20, plans: null, note: null, next: { kind: 'add_tenants', tenants: 10 }, done: null },
    { id: 'ff-assistant', feature: 'assistant', state: 'on', tenants: null, plans: ['growth', 'enterprise'], note: null, next: null, done: null },
    { id: 'ff-connected', feature: 'connected_workshop', state: 'pilot', tenants: 6, plans: null, note: { text: 'Workshops with OBD readers', textAr: 'ورش بأجهزة قراءة' }, next: null, done: null },
    { id: 'ff-instalments', feature: 'instalments', state: 'off', tenants: null, plans: null, note: { text: 'Paused until the contract is signed', textAr: 'متوقف حتى توقيع العقد' }, next: { kind: 'enable', tenants: 5 }, done: null },
  ]

  const announcements: CrReleaseAnnouncementRow[] = [
    {
      id: 'wn-identity',
      text: "Your workshop's identity on every document",
      textAr: 'هوية ورشتك على كل مستند',
      body: {
        text: 'Your logo and colours now appear on every invoice, quote and job card. Set them once in Settings.',
        textAr: 'شعارك وألوانك الآن على كل فاتورة وعرض سعر وبطاقة عمل. اضبطها مرة واحدة من الإعدادات.',
      },
      status: 'scheduled',
      scheduledAt: nextWeekday(0, 9),
      channels: ['in_app', 'email'],
      blockedBy: null,
    },
    {
      id: 'wn-whatsapp-sign',
      text: 'Ask the customer to sign from WhatsApp',
      textAr: 'اطلب توقيع العميل من واتساب',
      body: {
        text: 'Send a quote on WhatsApp and the customer signs it from their phone. You see the signature on the job card.',
        textAr: 'أرسل عرض السعر على واتساب ويوقّعه العميل من جواله. ترى التوقيع على بطاقة العمل.',
      },
      status: 'draft',
      scheduledAt: null,
      channels: ['in_app', 'whatsapp'],
      blockedBy: { text: 'After Meta approves the template', textAr: 'بعد اعتماد قالب Meta' },
    },
  ]

  return {
    checks,
    resources: { cpuPct: 46, memoryPct: 61, storagePct: 72, queueDepth: 1_240, queueAlertAt: 1_000 },
    onCallNext: {
      staff: { id: 'st-omar-z', name: 'Omar Al-Zahrani', nameAr: 'عمر الزهراني', role: 'engineering', onCall: false },
      from: todayAt(18, 0),
    },
    incidentDetails,
    analytics,
    releases,
    flags,
    announcements,
    deploy: { errorRateAfterPct: 0.02, rollbackMinutes: 2 },
    rules: [
      { key: 'gradual_required', on: true },
      { key: 'no_peak_hours', on: true },
      { key: 'second_approval_major', on: true },
    ],
    peakHours: { from: 16, to: 21 },
  }
}
