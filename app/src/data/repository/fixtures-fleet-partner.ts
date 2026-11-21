/* The Fleet Partner portal's demo content — Al-Nukhba Car Rental's fleet as
 * the FLT* boards draw it: Walid's morning queue, the three estimates over his
 * limit, October's statements, and the drivers on WhatsApp links. Amounts are
 * the boards' figures in integer halalas (3,450.00 SAR → 345000). */
import type {
  FltApprovalRow,
  FltBudgetLine,
  FltContractRow,
  FltCostCenterRow,
  FltHomeLineRow,
  FltLinkedWorkshopRow,
  FltName,
  FltPersonRow,
  FltStatementRow,
  FltVehicleRow,
  FltWorkshopRow,
} from './rows-fleet-partner'

export interface FltSeed {
  manager: FltName
  company: FltName
  vehiclesTotal: number
  workshopsTotal: number
  /** The boards' pinned figures: maintenance due this week, expiring papers. */
  maintenanceDue: number
  documentsExpiring: number
  approvedThisMonth: number
  vehicles: FltVehicleRow[]
  workshops: FltWorkshopRow[]
  homeLines: FltHomeLineRow[]
  budget: { monthHalalas: number; lines: FltBudgetLine[] }
  suggestionVehicles: number
  approvals: FltApprovalRow[]
  limits: { autoHalalas: number; managerHalalas: number }
  statements: FltStatementRow[]
  contracts: FltContractRow[]
  costCenters: FltCostCenterRow[]
  month: { dueHalalas: number; paidHalalas: number; remainingBudgetHalalas: number }
  team: FltPersonRow[]
  drivers: FltPersonRow[]
  linkedWorkshops: FltLinkedWorkshopRow[]
  stats: { avgAgeYears: string; costPerKm: string; withoutDriver: number }
}

export function seedFleetPartner(): FltSeed {
  const workshops: FltWorkshopRow[] = [
    {
      id: 'ws-wisam',
      name: 'Al-Wisam Cars Workshop',
      nameAr: 'ورشة الوسام للسيارات',
      shortName: 'Al-Wisam Workshop',
      shortNameAr: 'ورشة الوسام',
      contracted: true,
      rating: '4.6',
      distanceKm: 3,
      slot: 'sun_0930',
      pmPriceHalalas: 28900,
    },
    {
      id: 'ws-fahd',
      name: 'Al-Fahd Workshop',
      nameAr: 'ورشة الفهد',
      shortName: 'Al-Fahd Workshop',
      shortNameAr: 'ورشة الفهد',
      contracted: true,
      rating: '4.2',
      distanceKm: 7,
      slot: 'mon_1000',
      pmPriceHalalas: 30500,
    },
    {
      id: 'ws-rayyan',
      name: 'Al-Rayyan Workshop',
      nameAr: 'ورشة الريان',
      shortName: 'Al-Rayyan Workshop',
      shortNameAr: 'ورشة الريان',
      contracted: false,
      rating: '4.5',
      distanceKm: 5,
      slot: null,
      pmPriceHalalas: 32000,
    },
    {
      id: 'ws-nukhba',
      name: 'Al-Nukhba Center',
      nameAr: 'مركز النخبة',
      shortName: 'Al-Nukhba Center',
      shortNameAr: 'مركز النخبة',
      contracted: true,
      rating: '4.4',
      distanceKm: 9,
      slot: null,
      pmPriceHalalas: 29900,
    },
  ]

  const fahd: FltName = { name: 'Fahd Al-Otaibi', nameAr: 'فهد العتيبي' }

  const vehicles: FltVehicleRow[] = [
    {
      id: 'v-camry',
      model: 'camry',
      year: 2023,
      plate: 'RUH 2290',
      odometerKm: 59600,
      caption: 'driver_camry',
      chip: 'due',
      tone: 'done',
      filter: null,
      action: null,
      outcome: null,
      driver: fahd,
    },
    {
      id: 'v-elantra',
      model: 'elantra',
      year: 2021,
      plate: 'RUH 6631',
      odometerKm: 81300,
      caption: 'at_wisam_ac',
      chip: 'workshop',
      tone: 'attention',
      filter: 'ws',
      action: null,
      outcome: null,
      driver: null,
    },
    {
      id: 'v-patrol',
      model: 'patrol',
      year: 2022,
      plate: 'JED 5512',
      odometerKm: 64100,
      caption: 'at_nukhba_jeddah',
      chip: 'workshop',
      tone: 'attention',
      filter: 'ws',
      action: null,
      outcome: null,
      driver: null,
    },
    {
      id: 'v-yaris',
      model: 'yaris',
      year: 2022,
      plate: 'RUH 1180',
      odometerKm: 38900,
      caption: 'inspection_expires_nov5',
      chip: 'document',
      tone: 'attention',
      filter: 'doc',
      action: 'book_inspection',
      outcome: 'booked',
      driver: null,
    },
    {
      id: 'v-accent',
      model: 'accent',
      year: 2020,
      plate: 'RUH 8841',
      odometerKm: 102700,
      caption: 'claim_fahd',
      chip: 'insurance',
      tone: 'progress',
      filter: 'ws',
      action: null,
      outcome: null,
      driver: null,
    },
    {
      id: 'v-hilux',
      model: 'hilux',
      year: 2023,
      plate: 'RUH 4402',
      odometerKm: 22400,
      caption: 'insurance_expires_nov12',
      chip: 'document',
      tone: 'attention',
      filter: 'doc',
      action: 'renew',
      outcome: 'sent_for_renewal',
      driver: null,
    },
  ]

  const homeLines: FltHomeLineRow[] = [
    {
      id: 'h-elantra-approval',
      vehicleId: 'v-elantra',
      workshopId: 'ws-wisam',
      caption: 'ac_over_limit',
      chip: 'approval',
      tone: 'attention',
      amountHalalas: 345000,
      filter: 'appr',
      action: 'review',
      outcome: 'review_opened',
    },
    {
      id: 'h-patrol-parts',
      vehicleId: 'v-patrol',
      workshopId: 'ws-nukhba',
      caption: 'waiting_parts_thu',
      chip: 'in_workshop',
      tone: 'progress',
      amountHalalas: null,
      filter: null,
      action: null,
      outcome: null,
    },
    {
      id: 'h-accent-claim',
      vehicleId: 'v-accent',
      workshopId: 'ws-fahd',
      caption: 'claim_aman',
      chip: 'insurance',
      tone: 'progress',
      amountHalalas: null,
      filter: null,
      action: null,
      outcome: null,
    },
    {
      id: 'h-camry-due',
      vehicleId: 'v-camry',
      workshopId: null,
      caption: 'service_due_400',
      chip: 'due',
      tone: 'done',
      amountHalalas: null,
      filter: 'due',
      action: 'book',
      outcome: 'booked_sun_wisam',
    },
    {
      id: 'h-yaris-doc',
      vehicleId: 'v-yaris',
      workshopId: null,
      caption: 'inspection_9_days',
      chip: 'document',
      tone: 'attention',
      amountHalalas: null,
      filter: 'doc',
      action: 'book_inspection',
      outcome: 'booked',
    },
  ]

  const approvals: FltApprovalRow[] = [
    {
      id: 'a-elantra',
      vehicleId: 'v-elantra',
      workshopId: 'ws-wisam',
      caption: 'compressor_breakdown',
      chip: 'over_limit',
      tone: 'attention',
      amountHalalas: 345000,
      bucket: 'pending',
      action: 'sign_off',
      outcome: 'signed_off_repair_started',
    },
    {
      id: 'a-patrol',
      vehicleId: 'v-patrol',
      workshopId: 'ws-nukhba',
      caption: 'pads_discs_contract',
      chip: 'over_limit',
      tone: 'attention',
      amountHalalas: 196000,
      bucket: 'pending',
      action: 'sign_off',
      outcome: 'signed_off',
    },
    {
      id: 'a-accent',
      vehicleId: 'v-accent',
      workshopId: 'ws-fahd',
      caption: 'wipers_not_covered',
      chip: 'outside_insurance',
      tone: 'neutral',
      amountHalalas: 12000,
      bucket: 'pending',
      action: 'sign_off',
      outcome: 'signed_off',
    },
    {
      id: 'a-camry-auto',
      vehicleId: 'v-camry',
      workshopId: null,
      caption: 'service_within_limit',
      chip: 'auto',
      tone: 'progress',
      amountHalalas: 68900,
      bucket: 'done',
      action: null,
      outcome: null,
    },
  ]

  const statements: FltStatementRow[] = [
    {
      id: 's-wisam-oct',
      workshopId: 'ws-wisam',
      month: 'october',
      caption: 'wisam_october',
      visits: 9,
      vehicles: 6,
      amountHalalas: 1428000,
      chip: 'outstanding',
      tone: 'attention',
      action: 'pay',
      outcome: 'sent_for_payment',
    },
    {
      id: 's-nukhba-oct',
      workshopId: 'ws-nukhba',
      month: 'october',
      caption: 'nukhba_october',
      visits: 3,
      vehicles: null,
      amountHalalas: 612000,
      chip: 'outstanding',
      tone: 'attention',
      action: 'pay',
      outcome: 'sent_for_payment',
    },
    {
      id: 's-fahd-sep',
      workshopId: 'ws-fahd',
      month: 'september',
      caption: 'paid_oct_2',
      visits: null,
      vehicles: null,
      amountHalalas: 495000,
      chip: 'paid',
      tone: 'neutral',
      action: null,
      outcome: null,
    },
  ]

  const contracts: FltContractRow[] = [
    { id: 'c-wisam', workshopId: 'ws-wisam', caption: 'wisam_terms', chip: 'active', tone: 'done', action: 'renew', outcome: 'renewal_requested' },
    { id: 'c-nukhba', workshopId: 'ws-nukhba', caption: 'nukhba_terms', chip: 'active', tone: 'progress', action: null, outcome: null },
  ]

  const costCenters: FltCostCenterRow[] = [
    { id: 'cc-daily', label: 'daily_rental', vehicles: 8, amountHalalas: 1930000 },
    { id: 'cc-corporate', label: 'corporate_monthly', vehicles: 6, amountHalalas: 1100000 },
  ]

  const team: FltPersonRow[] = [
    {
      id: 'p-walid',
      name: 'Walid Al-Subaie',
      nameAr: 'وليد السبيعي',
      caption: 'fleet_manager_limit',
      chip: 'manager',
      tone: 'done',
      action: null,
      outcome: null,
    },
    {
      id: 'p-amal',
      name: 'Amal Al-Zahrani',
      nameAr: 'أمل الزهراني',
      caption: 'coordinator_requests_only',
      chip: null,
      tone: 'progress',
      action: null,
      outcome: null,
    },
    {
      id: 'p-sami',
      name: 'Sami Al-Qahtani',
      nameAr: 'سامي القحطاني',
      caption: 'finance_above_limit',
      chip: null,
      tone: 'progress',
      action: null,
      outcome: null,
    },
  ]

  const drivers: FltPersonRow[] = [
    {
      id: 'p-fahd',
      name: fahd.name,
      nameAr: fahd.nameAr,
      caption: 'driver_camry_link',
      chip: 'driver_active',
      tone: 'progress',
      action: null,
      outcome: null,
    },
    {
      id: 'p-salman',
      name: 'Salman Al-Qahtani',
      nameAr: 'سلمان القحطاني',
      caption: 'no_vehicle',
      chip: null,
      tone: 'neutral',
      action: 'assign_vehicle',
      outcome: 'hilux_assigned',
    },
  ]

  const linkedWorkshops: FltLinkedWorkshopRow[] = [
    { id: 'lw-wisam', workshopId: 'ws-wisam', caption: 'contract_since_march', chip: 'linked', tone: 'done', action: null, outcome: null },
    { id: 'lw-nukhba', workshopId: 'ws-nukhba', caption: 'linked', chip: 'linked', tone: 'done', action: null, outcome: null },
    { id: 'lw-rayyan', workshopId: 'ws-rayyan', caption: 'invited_not_accepted', chip: 'invited', tone: 'neutral', action: 'remind', outcome: 'sent' },
  ]

  return {
    manager: { name: 'Walid Al-Subaie', nameAr: 'وليد السبيعي' },
    company: { name: 'Al-Nukhba Car Rental', nameAr: 'النخبة لتأجير السيارات' },
    vehiclesTotal: 14,
    workshopsTotal: 5,
    maintenanceDue: 4,
    documentsExpiring: 2,
    approvedThisMonth: 27,
    vehicles,
    workshops,
    homeLines,
    budget: {
      monthHalalas: 3000000,
      lines: [
        { key: 'maintenance', spentHalalas: 1860000, pct: 62 },
        { key: 'repairs', spentHalalas: 1230000, pct: 41 },
        { key: 'tyres', spentHalalas: 540000, pct: 18 },
      ],
    },
    suggestionVehicles: 4,
    approvals,
    limits: { autoHalalas: 150000, managerHalalas: 1000000 },
    statements,
    contracts,
    costCenters,
    month: { dueHalalas: 2040000, paidHalalas: 495000, remainingBudgetHalalas: -30000 },
    team,
    drivers,
    linkedWorkshops,
    stats: { avgAgeYears: '2.6', costPerKm: '0.21', withoutDriver: 1 },
  }
}
