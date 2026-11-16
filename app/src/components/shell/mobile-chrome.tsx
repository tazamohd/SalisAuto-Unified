import { createContext, useContext, type ReactNode } from 'react'

/** Which routes own their own mobile chrome, and how a screen reaches the nav.
 *
 *  THE PROBLEM THIS SOLVES. `AppShell` renders `MobileHeader` — a 56px bar
 *  with a hamburger, avatar and controls — above every screen below 860px, and
 *  gives the screen a padded `<main>` that is itself the scroll container. The
 *  workshop-flow artboards draw mobile differently: the screen's *own* navy
 *  header is the top of the viewport, the body is the only scrolling region,
 *  and a tab bar or action bar sits below it, outside the scroll. A screen
 *  cannot produce that from inside a padded scroller — it would nest a second
 *  scroller and stack two headers.
 *
 *  So a ported screen opts in here, and `AppShell` hands it the whole column:
 *  no `MobileHeader`, no page padding, no backdrop, `overflow-hidden`, and the
 *  screen renders `MobileTopHeader` / body / `MobileTabBar` itself.
 *
 *  WHY A ROUTE LIST rather than a flag the screen sets. A child telling its
 *  parent "I own the header" can only do so after it has rendered, so the
 *  shell would paint its own header first and remove it on the next frame —
 *  a visible double header on every navigation. The route is known before
 *  anything renders. The list is the smallest shared edit a ported screen
 *  needs, and `check-design-coverage` tracks ported screens independently, so
 *  a screen that is ported and missing from here shows up as a design-review
 *  finding rather than as silence.
 *
 *  WHY THIS DOES NOT WEAKEN THE TABLET GATE. `e2e/tablet.spec.ts` requires a
 *  visible `button[aria-label]` matching /^open menu$/i on every
 *  `data-shell="app"` route at a mobile width — 441 routes ratcheted at zero —
 *  and the design's root header has no hamburger. It does not need one: the
 *  artboards reach navigation through the tab bar's fourth item, "More", and
 *  `MobileTabBar`'s `onOpenNav` renders that item as exactly such a button.
 *  The drawer it opens is the one `AppShell` already owns. So the contract is
 *  met as written and the gate is untouched — which is the whole reason this
 *  shape was chosen over editing the spec. A screen that opts in here and does
 *  not pass `onOpenNav` to its tab bar will fail that gate, correctly.
 */
/** A route listed here gets no `MobileHeader` from the shell, so it is added
 *  only in the commit that gives that screen its own `MobileTopHeader` and
 *  `MobileTabBar` — never ahead of it. Listed early, the screen would render
 *  with no header and no way to reach navigation, and would fail the tablet
 *  gate, correctly. */
const OWNS_MOBILE_CHROME: ReadonlySet<string> = new Set<string>([
  '/job-cards', // JobCards.Mobile.dc.html
  /* JobCardDetail.Mobile.dc.html. A detail screen, so its chrome is
   * `MobileSubHeader` (back chevron + code) rather than `MobileTopHeader`, and
   * `MobileActionBar` rather than `MobileTabBar` — which means the tablet
   * gate's menu button comes from the header's own "More" control instead of a
   * tab bar's fourth item. Same contract, different part of the design. */
  '/job-card-detail',
  /* CheckIn.Mobile.dc.html — a stage screen, same chrome shape as the detail
   * board: `MobileSubHeader` over one scroller over `MobileActionBar`. Its
   * board draws no overflow control at all, so the nav opener in the header is
   * an addition the tablet gate requires rather than a reskin of something
   * drawn; see the comment at its call site. */
  '/workshop-check-in',
  /* Inspection.Mobile.dc.html — the next stage screen, same chrome shape as
   * the check-in board and the same addition: its phone board draws no
   * overflow control either, so the nav opener in the header is there for the
   * tablet gate rather than copied from the design. */
  '/workshop-inspection',
  /* Estimate.Mobile.dc.html — stage 3, same chrome shape again. Its board
   * draws "Send" as the action bar's primary; the send lives in the
   * customer-approval panel that already owned the channel choice, so the
   * primary here is the shop's approval and the nav opener in the header is
   * the same addition the two boards before it needed. */
  '/workshop-estimate',
  /* SettingsTemplates.Mobile.dc.html — sub-header, one scroller, action bar;
   * the nav opener is the same tablet-gate addition. */
  '/templates',
  /* Dashboard.Mobile.dc.html — the phone half of the canvas's `Main`. A root
   * screen, so the same chrome as the job cards: `MobileTopHeader` over one
   * scroller over `MobileTabBar`, whose "More" is the nav opener. The route
   * serves every staff role; the ones with no board of their own get the same
   * column from `RoleMobileFrame` in `Dashboard.tsx`. */
  '/dashboard',
  /* QualityCheck.Mobile.dc.html — stage 5, same chrome shape and the same
   * added nav opener: its phone board draws no overflow control either. */
  '/workshop-qc',
  /* SettingsZatca.Mobile.dc.html — sub-header and one scroller; the board has
   * no action bar, and the nav opener is the same tablet-gate addition. */
  '/zatca-settings',
  /* SettingsHome.Mobile.dc.html — sub-header with back, one scroller, no
   * action bar; the nav opener is the same tablet-gate addition. */
  '/settings',
  /* LeaveRequests.Mobile.dc.html — a list screen reached from the staff
   * directory, so `MobileSubHeader` over one scroller. The board draws no
   * overflow control, so the header's menu opener is the tablet gate's
   * addition, as on the check-in and inspection boards. */
  '/leave-requests',
  /* PayrollPrep.Mobile.dc.html — the runs list and the opened run in one
   * scroller under `MobileSubHeader`; no overflow control is drawn, so the
   * menu opener is the tablet gate's addition. */
  '/payroll-management',
  /* Staff.Mobile.dc.html — the people landing: `MobileSubHeader` over one
   * scroller, with the menu opener added for the tablet gate as above.
   * `HR-Management` renders the same component, so it owns the chrome too. */
  '/staff-directory',
  '/hr-management',
  /* BankRecon.Mobile.dc.html — section 13, Mini ERP. Same shape: back chevron
   * and title over one scroller over an action bar; the board draws no
   * overflow control, so the header's menu button is the tablet gate's. */
  '/bank-reconciliation',
  /* Expenses.Mobile.dc.html — same shape; its action bar carries "New
   * expense" for a role that may create one. */
  '/expenses',
  /* Reviews.Mobile.dc.html — `MobileSubHeader` over one scroller. The board
   * draws no action bar (nothing on it is a single primary action) and no
   * overflow control; the menu opener is the tablet gate's requirement. */
  '/customer-reviews-ratings',
  /* Campaigns.Mobile.dc.html — sub-header over one scroller; the board's one
   * action sits inside the composer, so there is no action bar. */
  '/campaigns',
  /* Delivery.Mobile.dc.html — stage 6, same chrome shape. Its board draws
   * "Pay & close" as the action bar's primary; payment is recorded in the
   * invoice card, so the primary is the hand-off itself, and the nav opener
   * in the header is the same addition every stage board needed. */
  '/workshop-delivery',
  /* AppointmentsCalendar.Mobile.dc.html — a root screen: `MobileTopHeader`
   * (with the arrivals link) over the day strip and one scroller, "Book
   * appointment" in the action bar. BookAppointment, Arrivals and
   * CallScreen .Mobile.dc.html — `MobileSubHeader` over one scroller; the
   * booking page's and the arrivals' action bars carry their one primary. No
   * board draws an overflow control, so the menu opener is the tablet gate's. */
  '/appointment-calendar',
  '/book-appointment',
  '/reception-queue',
  '/call-center',
  /* ProfitLoss.Mobile.dc.html — Profit-Analysis; same shape, the action bar
   * carrying the export and print the desktop header offers. */
  '/profit-analysis',
  /* Claims, ClaimDetail, ClaimSubmit and ClaimSettlement .Mobile.dc.html —
   * the insurance-claims group, each `MobileSubHeader` over one scroller; the
   * list's, the new claim's and the settlements' action bars carry their one
   * primary. No board draws an overflow control, so the menu opener is the
   * tablet gate's. */
  '/insurance-claims',
  '/claims/detail',
  '/claims/new',
  '/claims/settlements',
  /* FleetAccount, FleetPlan and FleetInvoice .Mobile.dc.html — the fleet
   * account and its two pages, each `MobileSubHeader` over one scroller; the
   * account's and the plan's action bars carry their one primary. None of the
   * boards draws an overflow control, so the menu opener is the tablet gate's. */
  '/fleet-contract',
  '/fleet-plan',
  '/fleet-invoice',
  /* CustomerProfile.Mobile.dc.html — the staff-side customer profile:
   * `MobileSubHeader` (back, name, call) over one scroller over the action
   * bar's «New job card». No overflow control is drawn, so the menu opener is
   * the tablet gate's. */
  '/customer-detail',
  /* Customers.Mobile.dc.html — the staff customer list: `MobileSubHeader`
   * (back, title, total) over one scroller over the action bar's new customer.
   * No overflow control is drawn, so the menu opener is the tablet gate's. */
  '/customers',
  /* Vehicles.Mobile.dc.html — the staff vehicle register: `MobileSubHeader`
   * (back, title, total) over one scroller over the action bar's new vehicle.
   * No overflow control is drawn, so the menu opener is the tablet gate's. */
  '/vehicles',
  /* NewCustomer.Mobile.dc.html — `MobileSubHeader` over one scroller over the
   * action bar's save. No overflow control is drawn, so the menu opener is the
   * tablet gate's. */
  '/customers/new',
  /* VehicleProfile.Mobile.dc.html — one car's page: `MobileSubHeader` (back,
   * make, plate and owner) over one scroller over the action bar's «New job
   * card». No overflow control is drawn, so the menu opener is the tablet
   * gate's. */
  '/vehicle-detail',
  /* PartsRequest.Mobile.dc.html — stage one of the parts flow
   * (PartsNetwork.SendRequest): `MobileSubHeader` and the four-segment stage
   * bar over one scroller over the action bar's confirm. No overflow control is
   * drawn, so the menu opener is the tablet gate's. */
  '/parts-network/send-request',
  /* PartsQuotes.Mobile.dc.html — the supplier quotes (PartsNetwork.Quotations):
   * `MobileSubHeader` over the request picker and reply count, one scroller of
   * quote cards, and the action bar's total and Accept & Order. No overflow
   * control is drawn, so the menu opener is the tablet gate's. */
  '/parts-network/quotations',
  /* Inventory.Mobile.dc.html — the stock list: `MobileSubHeader` (back,
   * title, low and out counts) over one scroller over the action bar's
   * «Receive goods». The board's own tab bar is the shell's, so the menu
   * opener in the header is the tablet gate's. */
  '/inventory',
  /* PurchaseOrder.Mobile.dc.html — stage three of the parts flow:
   * `MobileSubHeader` and the four-segment stage bar over one scroller over
   * the action bar's Raise Order and Save Draft. No overflow control is
   * drawn, so the menu opener is the tablet gate's. */
  '/purchase-order',
  /* Suppliers.Mobile.dc.html — `MobileSubHeader` (back, title, active count)
   * over one scroller; the board draws no action bar, and «New supplier»
   * takes one for a role that may add a supplier. The menu opener is the
   * tablet gate's. */
  '/suppliers',
  /* Quotes.Mobile.dc.html and QuoteNew.Mobile.dc.html — `MobileSubHeader` over
   * one scroller over the action bar's «New quote» / «Save quote»
   * (finance/finance-phone-parts.tsx). */
  '/quotes',
  '/quotes/new',
  /* SupplierBills.Mobile.dc.html (Accounts-Payable) — `MobileSubHeader` over one
   * scroller over the action bar's «New bill». */
  '/accounts-payable',
  /* Invoices.Mobile.dc.html — a root screen: `MobileTopHeader` over one
   * scroller over `MobileTabBar`, as the job cards. */
  '/invoices',
  /* DailyClose, InvoiceDetail, RecordPayment, Receivables, ReportExport,
   * ReportsHome and RevenueReport phone boards — `MobileSubHeader` over one
   * scroller over an optional action bar (finance/billing-phone-parts.tsx).
   * The nav opener in the header is the tablet gate's addition. */
  '/daily-close',
  '/invoice-detail',
  '/record-payment',
  '/accounts-receivable',
  '/report-export',
  '/reports',
  '/sales-reports',
])

export function ownsMobileChrome(pathname: string): boolean {
  return OWNS_MOBILE_CHROME.has(pathname)
}

interface MobileNavValue {
  /** Opens the shell's navigation drawer — what the tab bar's "More" does. */
  openNav: () => void
}

const MobileNavContext = createContext<MobileNavValue | null>(null)

export function MobileNavProvider({
  openNav,
  children,
}: {
  openNav: () => void
  children: ReactNode
}) {
  return <MobileNavContext.Provider value={{ openNav }}>{children}</MobileNavContext.Provider>
}

/** The drawer opener, for a screen rendering its own `MobileTabBar`.
 *
 *  Returns `undefined` outside an `AppShell` — the customer app, the portals
 *  and the kiosk have their own shells and no drawer to open — so a screen can
 *  pass it straight through to `onOpenNav` and get the design's "More" only
 *  where there is navigation behind it. */
export function useMobileNav(): (() => void) | undefined {
  return useContext(MobileNavContext)?.openNav
}
