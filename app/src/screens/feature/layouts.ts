import type { FeatureDef } from './types'

/** Per-route choices merged over the base definitions.
 *
 *  `definitions.ts` records what each reference screenshot shows; this file
 *  records how each screen should *behave*, chosen from its purpose. A live
 *  camera wall is a monitor, a VIN decoder is a wizard, a reorder queue is a
 *  board — rendering all forty-eight as "four stat cards over an empty table"
 *  was the sameness the product review called out.
 *
 *  Every `quickLinks.to` must be a real route (the unit test checks), every
 *  `collection` a real repository key, and every `toast` action must say the
 *  effect is not wired rather than pretend it happened. */
type Overrides = Partial<Omit<FeatureDef, 'id' | 'route' | 'title' | 'icon'>>

const goTo = (label: string, icon: string, to: string) => ({ label, icon, to })

/* Deliberately unwired, not forgotten: this is the feature-screen layout system —
 * `layouts.ts` carries the per-route behaviour and its unit test asserts it, and this
 * file carries the renderers the generic feature-screen kit will draw that behaviour
 * with. The kit does not compose them yet, so no route reaches this file and the
 * release inventory lists it as an orphan screen file. Kept on purpose rather than
 * deleted: the behaviour half is live and tested, and deleting the renderer half
 * would strand it. Reviewed under BLK-010; the inventory's `RETAINED_REFERENCE` list
 * in `app/scripts/build-registry.mjs` carries the path. */

export const FEATURE_LAYOUTS: Readonly<Record<string, Overrides>> = {
  // ── Vehicles ────────────────────────────────────────────────────────────
  '/vehicle-tracking': {
    layout: 'monitor',
    monitor: {
      gauges: [
        { label: 'Tracked', fromRows: true, max: 50, tone: 'info' },
        { label: 'Moving', value: 0, max: 50 },
        { label: 'Offline', value: 0, max: 50, tone: 'warning' },
      ],
      feedTitle: 'Live Positions',
    },
    notice: 'Positions arrive from a telematics device; none is paired in the demo.',
    quickLinks: [goTo('Fleet Management', 'Truck', '/fleet-management'), goTo('Telematics', 'Satellite', '/telematics-integration')],
  },
  '/license-plate-recognition': {
    layout: 'wizard',
    wizard: {
      steps: [
        { id: 'plate', label: 'Plate', icon: 'ScanLine', fields: [{ name: 'plate', label: 'Plate', type: 'text', required: true, ltr: true }] },
      ],
      submit: 'Look up plate',
      done: 'Plate recorded — recognition needs a camera device',
      section: 'Recent Recognitions',
    },
    actions: [{ label: 'Scan Plate', icon: 'ScanLine', intent: 'primary', kind: 'wizard' }],
    notice: 'Recognition runs on a camera device; the demo records manual entries.',
    quickLinks: [goTo('Kiosk Check-In', 'Tablet', '/kiosk-check-in'), goTo('Vehicles', 'Car', '/vehicles')],
  },
  '/predictive-diagnostics': {
    layout: 'monitor',
    monitor: {
      gauges: [
        { label: 'Models', fromRows: true, max: 20, tone: 'info' },
        { label: 'Alerts', value: 0, max: 20, tone: 'warning' },
      ],
      feedTitle: 'Predictions',
    },
    quickLinks: [goTo('OBD Diagnostics', 'Cpu', '/obddiagnostics'), goTo('Diagnostic Report', 'Stethoscope', '/diagnostic-report')],
  },
  '/predictive-maintenance': {
    collection: {
      key: 'vehicles',
      fields: [
        { header: 'Plate', key: 'plate', code: true },
        { header: 'Vehicle', key: 'make' },
        { header: 'Mileage', key: 'mileage', numeric: true },
        { header: 'Last Service', key: 'last' },
      ],
    },
    quickLinks: [goTo('Appointments', 'Calendar', '/appointments'), goTo('Vehicles', 'Car', '/vehicles')],
  },

  // ── Customers ───────────────────────────────────────────────────────────
  '/customer-reviews-ratings': {
    layout: 'gallery',
    quickLinks: [goTo('Customer Feedback', 'MessageSquareText', '/customer-feedback')],
  },
  '/customer-ltv-analysis': {
    collection: {
      key: 'customers',
      fields: [
        { header: 'Customer', key: 'name' },
        { header: 'Lifetime Spend', key: 'spent', numeric: true },
        { header: 'Vehicles', key: 'vehicles', numeric: true },
        { header: 'Last Visit', key: 'lastVisitAt' },
      ],
    },
    quickLinks: [goTo('Customer Segments', 'Layers', '/customer-segments'), goTo('Reports', 'BarChart3', '/reports')],
  },

  // ── Scheduling ──────────────────────────────────────────────────────────
  '/ai-scheduling': {
    layout: 'calendar',
    quickLinks: [goTo('Appointment Calendar', 'CalendarDays', '/appointment-calendar'), goTo('Technician Schedule', 'CalendarClock', '/technician-schedule')],
  },
  '/smart-assignment': {
    layout: 'board',
    board: {
      columns: [
        { id: 'unassigned', label: 'Unassigned', tone: 'warning' },
        { id: 'assigned', label: 'Assigned', tone: 'info' },
        { id: 'in bay', label: 'In Bay' },
      ],
      groupBy: -1,
    },
    quickLinks: [goTo('Technicians', 'HardHat', '/technicians'), goTo('Job Cards', 'ClipboardList', '/job-cards')],
  },

  // ── Parts & payments ────────────────────────────────────────────────────
  '/parts-auto-reorder': {
    layout: 'board',
    board: {
      columns: [
        { id: 'suggested', label: 'Suggested', tone: 'warning' },
        { id: 'ordered', label: 'Ordered', tone: 'info' },
        { id: 'received', label: 'Received' },
      ],
      groupBy: -1,
    },
    quickLinks: [goTo('Inventory', 'Package', '/inventory'), goTo('Parts Network', 'Network', '/parts-network')],
  },
  '/parts-availability': {
    collection: {
      key: 'parts',
      fields: [
        { header: 'Part', key: 'name' },
        { header: 'SKU', key: 'sku', code: true },
        { header: 'In Stock', key: 'stock', numeric: true },
        { header: 'Reorder At', key: 'reorder', numeric: true },
        { header: 'Price', key: 'price', numeric: true },
      ],
    },
    quickLinks: [goTo('Inventory', 'Package', '/inventory'), goTo('Parts Network', 'Network', '/parts-network')],
  },
  '/stripe-payment-processing': {
    notice: 'Card processing needs the gateway keys on the live API; the demo shows the flow only.',
    quickLinks: [goTo('Payments', 'CreditCard', '/payments'), goTo('Invoices', 'Receipt', '/invoices')],
  },
  '/refund-management': {
    layout: 'board',
    board: {
      columns: [
        { id: 'requested', label: 'Requested', tone: 'warning' },
        { id: 'approved', label: 'Approved', tone: 'info' },
        { id: 'paid', label: 'Paid' },
      ],
      groupBy: -1,
    },
    quickLinks: [goTo('Payments', 'CreditCard', '/payments'), goTo('Receipts', 'ReceiptText', '/receipts')],
  },

  // ── Quality & emerging tech ─────────────────────────────────────────────
  '/wearable-integration': {
    layout: 'monitor',
    monitor: { gauges: [{ label: 'Devices', fromRows: true, max: 20, tone: 'info' }], feedTitle: 'Device Events' },
    notice: 'Pair a device to see live events; none is paired in the demo.',
    quickLinks: [goTo('Technicians', 'HardHat', '/technicians')],
  },
  '/voice-commands': {
    /*  A command log, not a register: the four stats count what the stations
     *  heard today against how many are listening, and the one section is a
     *  feed in time order. That is a monitor, the same read as the camera wall
     *  and the telematics feed. The sibling interface screen keeps its
     *  searchable table, because a phrase mapping is a row you look up. */
    layout: 'monitor',
    monitor: {
      gauges: [
        { label: 'Recognised', fromRows: true, max: 50, tone: 'info' },
        { label: 'Failed', value: 0, max: 50, tone: 'warning' },
        { label: 'Active Stations', value: 0, max: 16 },
      ],
      feedTitle: 'Command History',
    },
    notice: 'Commands arrive from a paired microphone; none is connected in the demo.',
    quickLinks: [goTo('Voice Interface', 'Mic', '/voice-command-interface'), goTo('AI Assistant', 'Bot', '/aiassistant')],
  },
  '/voice-command-interface': { quickLinks: [goTo('Voice Commands', 'MicVocal', '/voice-commands'), goTo('AI Assistant', 'Bot', '/aiassistant')] },
  '/drone-inspection': {
    layout: 'wizard',
    wizard: {
      steps: [
        { id: 'plan', label: 'Plan flight', icon: 'Route', fields: [{ name: 'area', label: 'Area', type: 'text', required: true }] },
        { id: 'review', label: 'Review', icon: 'Camera', fields: [{ name: 'notes', label: 'Findings', type: 'textarea' }] },
      ],
      submit: 'Record inspection',
      done: 'Inspection recorded — flights need a paired drone',
    },
    actions: [{ label: 'New Inspection', icon: 'Plus', intent: 'primary', kind: 'wizard' }],
    notice: 'Flights need a paired drone; the demo records plans only.',
  },
  '/ar-repair-guide': { layout: 'split', quickLinks: [goTo('Technician Knowledge Base', 'BookOpen', '/technician-kb')] },
  '/ar-overlay': { layout: 'gallery', notice: 'Overlays need an AR-capable device.' },
  '/vr-showroom': { layout: 'gallery', notice: 'Walkthroughs need a VR headset; the demo lists the models.' },
  '/blockchain-service-history': { layout: 'split', quickLinks: [goTo('Vehicle History', 'History', '/vehicle-history')] },
  '/smart-contracts': { layout: 'split', quickLinks: [goTo('Fleet Contracts', 'FileText', '/fleet-contract')] },
  '/quantum-computing': {
    layout: 'monitor',
    monitor: { gauges: [{ label: 'Jobs', fromRows: true, max: 10, tone: 'info' }], feedTitle: 'Optimisation Runs' },
    notice: 'Experimental — runs need a quantum provider account; nothing is simulated here.',
  },
  '/digital-signage': {
    layout: 'monitor',
    monitor: { gauges: [{ label: 'Screens online', fromRows: true, max: 10, tone: 'info' }], feedTitle: 'Screens' },
    notice: 'Pair a display to publish to it; none is paired in the demo.',
  },
  '/security-cameras': {
    layout: 'monitor',
    monitor: { gauges: [{ label: 'Cameras online', fromRows: true, max: 16, tone: 'info' }, { label: 'Alerts', value: 0, max: 16, tone: 'warning' }], feedTitle: 'Cameras' },
    notice: 'Feeds need a camera network; none is connected in the demo.',
  },
  '/telematics-integration': {
    layout: 'monitor',
    monitor: { gauges: [{ label: 'Devices', fromRows: true, max: 50, tone: 'info' }], feedTitle: 'Device Feed' },
    quickLinks: [goTo('Vehicle Tracking', 'MapPin', '/vehicle-tracking'), goTo('Fleet Management', 'Truck', '/fleet-management')],
  },
  '/smart-parts-recommender': { layout: 'split', quickLinks: [goTo('Inventory', 'Package', '/inventory')] },
  '/smart-inventory-forecasting': {
    collection: {
      key: 'parts',
      fields: [
        { header: 'Part', key: 'name' },
        { header: 'SKU', key: 'sku', code: true },
        { header: 'In Stock', key: 'stock', numeric: true },
        { header: 'Reorder At', key: 'reorder', numeric: true },
      ],
    },
    quickLinks: [goTo('Inventory', 'Package', '/inventory'), goTo('Inventory Reports', 'PackageSearch', '/inventory-reports')],
  },
  '/video-consultations': { layout: 'calendar', quickLinks: [goTo('Appointments', 'Calendar', '/appointments')] },
}

/** The def with its layout choices applied. */
export function withLayout(def: FeatureDef): FeatureDef {
  const overrides = FEATURE_LAYOUTS[def.route]
  return overrides ? { ...def, ...overrides } : def
}
