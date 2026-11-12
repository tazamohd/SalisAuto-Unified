/* Split out of fixtures-control-room.ts for the 1,000-line ratchet: the demo
 * content of the Control Room tenants group. `fixtures-control-room` re-exports
 * everything here, so import sites keep using it. */
import type {
  CrBillingApprovalRow,
  CrBranchRequestRow,
  CrDunningRow,
  CrPartnerProgram,
  CrPartnerRow,
  CrPaymentMethod,
  CrPlan,
  CrPlanRow,
  CrTenantEventRow,
  CrTenantHealthRow,
  CrTenantInvoiceRow,
  CrTenantLinkKey,
  CrTenantPersonRow,
  CrTenantRow,
  CrTenantSettingRow,
  CrTicketRow,
} from './rows-control-room'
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
export function seedTenantsGroup(now: Date, tenants: CrTenantRow[], tickets: CrTicketRow[]): CrTenantsGroupSeed {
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
