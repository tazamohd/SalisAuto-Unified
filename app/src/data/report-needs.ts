/** The modules each report reads besides the one its screen is gated on.
 *
 *  A report opens on `reports:v`, but its figures come from other collections,
 *  each with its own grant. A role that holds the first and not the rest lands
 *  on a page that fails with a refusal halfway down. The report library
 *  (`ReportSuite`) and the report tabs (`design-nav`) both offer a report only
 *  to a role that may read everything it needs, and both ask here, so the two
 *  cannot disagree. Keyed by registry screen name. */
export const REPORT_NEEDS = {
  OperationalReports: ['jobcards', 'appointments', 'technicians', 'invoices', 'expenses'],
  WorkshopReports: ['jobcards', 'technicians'],
  InventoryReports: ['inventory'],
  CustomReports: ['accounting'],
} as const satisfies Record<string, readonly string[]>
