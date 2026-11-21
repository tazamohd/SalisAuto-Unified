/** Demo content of the insurer claims portal («لوحة المطالبات», Aman
 *  Al-Mustaqbal Insurance): the figures, claims, workshops and people of the
 *  seven INS boards. Claim CLM-26-55120 is the one the home, the claims list,
 *  the detail and the survey all tell the same story about.
 *
 *  Amounts are integer halalas: `7,170.00` is `717000`. */
import type {
  InsChipCode,
  InsActionCode,
  InsClaimDetail,
  InsClaims,
  InsHome,
  InsNetwork,
  InsOutcomeCode,
  InsPayments,
  InsQueueRow,
  InsSettings,
  InsSurvey,
} from './rows-insurer-portal'

interface RowSeed {
  id: string
  title: [string, string]
  sub: [string, string]
  amount?: number
  figure?: string
  chip?: InsChipCode
  action?: [InsActionCode, InsOutcomeCode]
  tags?: readonly string[]
}

const row = (seed: RowSeed): InsQueueRow => ({
  id: seed.id,
  title: seed.title[0],
  titleAr: seed.title[1],
  subtitle: seed.sub[0],
  subtitleAr: seed.sub[1],
  amountHalalas: seed.amount ?? null,
  figure: seed.figure ?? null,
  chip: seed.chip ?? null,
  action: seed.action?.[0] ?? null,
  outcome: seed.action?.[1] ?? null,
  tags: seed.tags ?? [],
})

export interface InsurerSeed {
  home: InsHome
  claims: InsClaims
  detail: InsClaimDetail
  network: InsNetwork
  payments: InsPayments
  settings: InsSettings
  survey: InsSurvey
}

export function seedInsurerPortal(): InsurerSeed {
  const home: InsHome = {
    date: '2026-10-27T09:00:00.000Z',
    counts: { needsDecision: 9, newEstimates: 6, awaitingSurveyor: 2, readyToPay: 14 },
    rows: [
      row({
        id: 'h-55120',
        title: ['CLM-26-55120 · Abdulrahman Al-Shehri', 'CLM-26-55120 · عبدالرحمن الشهري'],
        sub: [
          'Corolla RUH 3390 · Al-Wisam Auto Workshop · estimate 7,170.00 · Najm NJ-889120',
          'كورولا RUH 3390 · ورشة الوسام للسيارات · تقدير 7,170.00 · نجم NJ-889120',
        ],
        amount: 717_000,
        chip: 'new',
        action: ['review', 'review_opened'],
        tags: ['new'],
      }),
      row({
        id: 'h-55118',
        title: ['CLM-26-55118 · Saad Al-Harbi', 'CLM-26-55118 · سعد الحربي'],
        sub: [
          'Sonata · Al-Nokhba Auto Care Centre · side photos missing',
          'سوناتا · مركز النخبة لصيانة السيارات · صور ناقصة للجانب',
        ],
        amount: 432_000,
        chip: 'missing',
        action: ['request_photos', 'photos_requested'],
        tags: ['new'],
      }),
      row({
        id: 'h-55109',
        title: ['CLM-26-55109 · Mona Al-Anazi', 'CLM-26-55109 · منى العنزي'],
        sub: [
          'Tahoe · major damage · above the reviewer limit of 15,000',
          'تاهو · ضرر كبير · فوق حد المراجع 15,000',
        ],
        amount: 1_890_000,
        chip: 'surveyor',
        action: ['book_surveyor', 'surveyor_booked'],
        tags: ['srv'],
      }),
      row({
        id: 'h-55101',
        title: ['CLM-26-55101 · Majed Al-Qarni', 'CLM-26-55101 · ماجد القرشي'],
        sub: [
          'Elantra · Al-Fahd Workshop · repeat claim within 60 days',
          'إلنترا · ورشة الفهد · تكرار مطالبة خلال 60 يوماً',
        ],
        amount: 298_000,
        chip: 'suspect',
        action: ['refer_investigation', 'referred_fraud'],
        tags: ['new'],
      }),
      row({
        id: 'h-pay',
        title: ['14 completed repair invoices', '14 فاتورة إصلاح مكتمل'],
        sub: ['From 6 workshops · matches the approved amounts', 'من 6 ورش · مطابقة للمعتمد'],
        amount: 6_124_000,
        chip: 'for_payment',
        action: ['create_payout', 'payout_created'],
        tags: ['pay'],
      }),
    ],
    outcomes: {},
    suggestion: { count: 6, thresholdHalalas: 300_000, done: false },
    month: { claims: 312, avgDecisionTime: '3:40', avgRepairHalalas: 586_000, savedByReviewHalalas: 21_430_000 },
    openClaim: { code: 'CLM-26-55120', caption: 'Corolla · Al-Wisam Workshop', captionAr: 'كورولا · ورشة الوسام' },
    approvedWorkshops: 86,
  }

  const claims: InsClaims = {
    counts: { open: 48, mine: 11, dueToday: 5 },
    rows: [
      row({
        id: 'c-55120',
        title: ['CLM-26-55120 · Corolla RUH 3390', 'CLM-26-55120 · كورولا RUH 3390'],
        sub: [
          'Al-Wisam Auto Workshop · arrived an hour ago · deadline 4 h',
          'ورشة الوسام للسيارات · وصلت قبل ساعة · المهلة 4 س',
        ],
        amount: 717_000,
        chip: 'new',
        action: ['review', 'opened'],
        tags: ['t0', 'mine', 'due'],
      }),
      row({
        id: 'c-55118',
        title: ['CLM-26-55118 · Sonata', 'CLM-26-55118 · سوناتا'],
        sub: ['Al-Nokhba Centre · waiting for photos', 'مركز النخبة · بانتظار صور'],
        amount: 432_000,
        chip: 'missing',
        action: ['remind_workshop', 'reminder_sent'],
        tags: ['t0'],
      }),
      row({
        id: 'c-55109',
        title: ['CLM-26-55109 · Tahoe', 'CLM-26-55109 · تاهو'],
        sub: ['Al-Itqan Workshop Dammam · surveyor tomorrow', 'ورشة الإتقان الدمام · معاين غداً'],
        amount: 1_890_000,
        chip: 'surveyor',
        tags: ['t0', 'mine'],
      }),
      row({
        id: 'c-55090',
        title: ['CLM-26-55090 · Camry', 'CLM-26-55090 · كامري'],
        sub: ['Al-Wisam Workshop · repair 70% · delivery tomorrow', 'ورشة الوسام · الإصلاح 70% · التسليم غداً'],
        amount: 541_000,
        chip: 'repair',
        tags: ['t1'],
      }),
      row({
        id: 'c-55071',
        title: ['CLM-26-55071 · Accent', 'CLM-26-55071 · أكسنت'],
        sub: ['Al-Fahd Workshop · extra item found during repair', 'ورشة الفهد · بند إضافي ظهر أثناء الإصلاح'],
        amount: 64_000,
        chip: 'extra',
        action: ['review_extra', 'extra_approved'],
        tags: ['t1', 'due'],
      }),
      row({
        id: 'c-55012',
        title: ['CLM-26-55012 · Yaris', 'CLM-26-55012 · يارس'],
        sub: ['Delivered 22 October · customer rating 5', 'سُلّمت 22 أكتوبر · رضا العميل 5'],
        amount: 398_000,
        chip: 'completed',
        tags: ['t2'],
      }),
      row({
        id: 'c-54988',
        title: ['CLM-26-54988 · Panorama', 'CLM-26-54988 · بانوراما'],
        sub: ['The policy does not cover own damage', 'الوثيقة لا تغطي الضرر الذاتي'],
        chip: 'rejected',
        tags: ['t3'],
      }),
    ],
    outcomes: {},
    deadlines: { estimateHours: 4, surveyDays: 1, paymentDays: 7 },
    autoRules: [
      { key: 'under_threshold', on: true },
      { key: 'original_parts', on: true },
      { key: 'reject_expired', on: false },
    ],
  }

  const detail: InsClaimDetail = {
    code: 'CLM-26-55120',
    customer: { name: 'Abdulrahman Al-Shehri', nameAr: 'عبدالرحمن الشهري' },
    vehicle: { name: 'Corolla 2021', nameAr: 'كورولا 2021' },
    plate: 'RUH 3390',
    workshop: { name: 'Al-Wisam Auto Workshop', nameAr: 'ورشة الوسام للسيارات' },
    lines: [
      row({
        id: 'd-bumper',
        title: ['Original front bumper', 'مصد أمامي أصلي'],
        sub: ['Matches the network price · 3 photos', 'مطابق لسعر الشبكة · 3 صور'],
        amount: 125_000,
        chip: 'accepted',
        action: ['adjust', 'adjust_opened'],
      }),
      row({
        id: 'd-headlamp',
        title: ['Front right headlamp', 'شمعة أمامية يمين'],
        sub: [
          'Asked for original 1,980.00 · approved alternative 1,150.00',
          'طلبت أصلي 1,980.00 · بديل معتمد 1,150.00',
        ],
        amount: 115_000,
        chip: 'reduced',
        action: ['back_to_original', 'back_original_done'],
      }),
      row({
        id: 'd-paint',
        title: ['Paint and materials', 'دهان وخامات'],
        sub: ['The damaged area is smaller than stated', 'المساحة المتضررة أقل من المذكور'],
        amount: 110_000,
        chip: 'reduced',
      }),
      row({
        id: 'd-labour',
        title: ['Bodywork labour', 'عمالة سمكرة'],
        sub: ['10 hours instead of 12 per the guide', '10 ساعات بدل 12 حسب الدليل'],
        amount: 150_000,
        chip: 'reduced',
      }),
      row({
        id: 'd-radiator',
        title: ['Radiator', 'رديتر'],
        sub: ['No damage visible in the photos', 'لا يظهر ضرر في الصور'],
        amount: 0,
        chip: 'declined',
        action: ['request_photo', 'underside_photo_requested'],
      }),
    ],
    outcomes: {},
    photos: ['front', 'right_side', 'bumper_close', 'headlamp', 'front_underside', 'odometer'],
    najmRef: 'NJ-889120',
    summary: {
      requestedHalalas: 717_000,
      approvedHalalas: 500_000,
      taxHalalas: 75_000,
      deductibleHalalas: 50_000,
      payWorkshopHalalas: 525_000,
    },
    policy: { previousClaims: 0 },
    decisionSent: false,
  }

  const network: InsNetwork = {
    counts: { approved: 86, pendingInvites: 4, underWatch: 3 },
    rows: [
      row({
        id: 'n-wisam',
        title: ['Al-Wisam Auto Workshop · Riyadh', 'ورشة الوسام للسيارات · الرياض'],
        sub: [
          'Average cost 5,410 · repair 3.2 days · redo rate 0.8%',
          'متوسط التكلفة 5,410 · الإصلاح 3.2 يوم · إعادة 0.8%',
        ],
        figure: '4.6',
        chip: 'featured',
      }),
      row({
        id: 'n-nokhba',
        title: ['Al-Nokhba Auto Care Centre · Jeddah', 'مركز النخبة لصيانة السيارات · جدة'],
        sub: ['New to the network · 12 claims', 'جديدة على الشبكة · 12 مطالبة'],
        figure: '4.4',
      }),
      row({
        id: 'n-itqan',
        title: ['Al-Itqan Workshop · Dammam', 'ورشة الإتقان · الدمام'],
        sub: ['Average cost 18% above the region', 'متوسط التكلفة أعلى 18% من المنطقة'],
        figure: '3.9',
        chip: 'watch',
        action: ['schedule_review', 'review_scheduled'],
        tags: ['watch'],
      }),
      row({
        id: 'n-rayyan',
        title: ['Al-Rayyan Workshop · Riyadh', 'ورشة الريان · الرياض'],
        sub: ['Network invitation · not accepted yet', 'دعوة للشبكة · لم تُقبل بعد'],
        chip: 'invited',
        action: ['remind', 'reminder_sent'],
        tags: ['inv'],
      }),
    ],
    outcomes: {},
    rates: {
      bodyworkHourHalalas: 15_000,
      mechanicalHourHalalas: 13_500,
      partsMarginPct: 20,
      paintPerPanelHalalas: 45_000,
    },
    invited: { name: 'Al-Rayyan Workshop', nameAr: 'ورشة الريان' },
  }

  const payments: InsPayments = {
    rows: [
      row({
        id: 'p-wisam',
        title: ['Al-Wisam Auto Workshop', 'ورشة الوسام للسيارات'],
        sub: ['4 invoices · matches the approved amounts', '4 فواتير · مطابقة للمعتمد'],
        amount: 2_164_000,
        chip: 'ready',
        tags: ['t0'],
      }),
      row({
        id: 'p-nokhba',
        title: ['Al-Nokhba Centre', 'مركز النخبة'],
        sub: ['3 invoices', '3 فواتير'],
        amount: 1_392_000,
        chip: 'ready',
        tags: ['t0'],
      }),
      row({
        id: 'p-fahd',
        title: ['Al-Fahd Workshop', 'ورشة الفهد'],
        sub: ['The invoice differs from the approved amount by 120.00', 'فاتورة تختلف عن المعتمد بـ 120.00'],
        amount: 624_000,
        chip: 'difference',
        action: ['request_correction', 'correction_requested'],
        tags: ['t0'],
      }),
      row({
        id: 'p-0090',
        title: ['PAY-26-0090', 'PAY-26-0090'],
        sub: ['22 October · 11 workshops · bank transfer', '22 أكتوبر · 11 ورشة · تحويل بنكي'],
        amount: 8_841_000,
        chip: 'paid_out',
        tags: ['t1'],
      }),
      row({
        id: 'p-recovery',
        title: ['Recovery from the at-fault party', 'استرداد من الطرف المتسبب'],
        sub: ['CLM-26-54990 · through Najm', 'CLM-26-54990 · عبر نجم'],
        amount: 410_000,
        chip: 'collecting',
        tags: ['t2'],
      }),
    ],
    outcomes: {},
    suggestion: { invoices: 14, totalHalalas: 6_124_000, workshops: 6, payoutCode: 'PAY-26-0091', done: false },
    month: { paidHalalas: 26_480_000, dueHalalas: 6_124_000, avgDaysToPay: '5.2' },
  }

  const settings: InsSettings = {
    rows: [
      row({
        id: 's-hind',
        title: ['Hind Al-Juhani', 'هند الجهني'],
        sub: ['Claims review · 11 open', 'مراجعة مطالبات · 11 مفتوحة'],
        chip: 'online',
        tags: ['t0'],
      }),
      row({
        id: 's-khaled',
        title: ['Khaled Al-Mutairi', 'خالد المطيري'],
        sub: ['Field surveyor · Riyadh', 'معاين ميداني · الرياض'],
        tags: ['t0'],
      }),
      row({
        id: 's-rayan',
        title: ['Rayan Al-Shammari', 'ريان الشمري'],
        sub: ['Claims manager', 'مدير المطالبات'],
        tags: ['t0'],
      }),
      row({
        id: 's-limit-reviewer',
        title: ['Reviewer', 'المراجع'],
        sub: ['Up to 15,000.00', 'حتى 15,000.00'],
        figure: '15,000',
        tags: ['t1'],
      }),
      row({
        id: 's-limit-manager',
        title: ['Claims manager', 'مدير المطالبات'],
        sub: ['Up to 60,000.00', 'حتى 60,000.00'],
        figure: '60,000',
        tags: ['t1'],
      }),
      row({
        id: 's-limit-committee',
        title: ['Above 60,000', 'فوق 60,000'],
        sub: ['Committee · two approvals', 'لجنة · موافقتان'],
        tags: ['t1'],
      }),
      row({
        id: 's-najm',
        title: ['Najm', 'نجم'],
        sub: ['Reports are fetched automatically by accident number', 'المحاضر تُجلب تلقائياً برقم الحادث'],
        chip: 'connected',
        tags: ['t2'],
      }),
      row({
        id: 's-bank',
        title: ['Bank', 'البنك'],
        sub: ['Payout file for bulk transfer', 'ملف دفعات للتحويل الجماعي'],
        chip: 'connected',
        tags: ['t2'],
      }),
      row({
        id: 's-policy',
        title: ['Policy system', 'نظام الوثائق'],
        sub: ['Real-time policy verification', 'التحقق من الوثيقة لحظياً'],
        chip: 'connected',
        tags: ['t2'],
      }),
    ],
    outcomes: {},
  }

  const survey: InsSurvey = {
    claimCode: 'CLM-26-55120',
    headline: { name: 'CLM-26-55120 · Corolla 2021 · RUH 3390', nameAr: 'CLM-26-55120 · كورولا 2021 · RUH 3390' },
    arrival: {
      name: 'Al-Wisam Auto Workshop · Al-Olaya · arrived 10:42 am · location matches',
      nameAr: 'ورشة الوسام للسيارات · العليا · وصلت 10:42 ص · الموقع مطابق',
    },
    najmLine: {
      name: 'Najm NJ-889120 · customer not at fault · deductible 500.00',
      nameAr: 'نجم NJ-889120 · العميل غير متسبب · التحمّل 500.00',
    },
    shots: [
      { key: 'front', taken: true },
      { key: 'back', taken: true },
      { key: 'right', taken: true },
      { key: 'left', taken: true },
      { key: 'odometer', taken: true },
      { key: 'vin', taken: false },
      { key: 'bumper_close', taken: false },
      { key: 'headlamp_close', taken: false },
    ],
    items: [
      { id: 'sv-bumper', title: 'Original front bumper', titleAr: 'مصد أمامي أصلي', amountHalalas: 125_000, choice: 'accept' },
      { id: 'sv-headlamp', title: 'Front right headlamp', titleAr: 'شمعة أمامية يمين', amountHalalas: 198_000, choice: 'alternative' },
      { id: 'sv-paint', title: 'Paint and materials', titleAr: 'دهان وخامات', amountHalalas: 140_000, choice: 'accept' },
      { id: 'sv-labour', title: 'Bodywork labour · 12 hours', titleAr: 'عمالة سمكرة · 12 ساعة', amountHalalas: 180_000, choice: 'reduce' },
    ],
    note: {
      name: 'Headlamp: approved alternative 1,150.00 · labour 10 hours',
      nameAr: 'الشمعة: البديل المعتمد 1,150.00 · العمالة 10 ساعات',
    },
    approvedHalalas: 500_000,
    visits: [
      { id: 'v-wisam', place: 'Al-Wisam Workshop · Al-Olaya', placeAr: 'ورشة الوسام · العليا', code: 'CLM-26-55120 · 10:30', time: 'now', distanceKm: null },
      { id: 'v-khaleej', place: 'Al-Khaleej Centre · Al-Malaz', placeAr: 'مركز الخليج · الملز', code: 'CLM-26-55131 · 12:00', time: 'later', distanceKm: '4.2' },
      { id: 'v-amana', place: 'Al-Amana Workshop · Al-Sulay', placeAr: 'ورشة الأمانة · السلي', code: 'CLM-26-55137 · 2:30', time: 'later', distanceKm: '9.8' },
    ],
    sent: false,
  }

  return { home, claims, detail, network, payments, settings, survey }
}
