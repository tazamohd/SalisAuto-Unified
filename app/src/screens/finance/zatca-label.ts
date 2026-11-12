/** `zatcaStatus` (packages/contract `zatcaStatus`) → its label, an English
 *  source string for `t()`. Spelled out rather than built from the value, so
 *  every label is a literal the Arabic gates can see. */
const ZATCA_STATUS_LABEL: Record<string, string> = {
  pending_clearance: 'ZATCA: pending clearance',
  cleared: 'ZATCA: cleared',
  pending_reporting: 'ZATCA: pending reporting',
  reported: 'ZATCA: reported',
  rejected: 'ZATCA: rejected',
}

/** Where an invoice stands with ZATCA, in words, from `zatcaStatus` alone
 *  (`invoiceRow` in packages/contract). A draft has not been submitted; an
 *  issued invoice with no Phase-2 status was issued without a CSID and carries
 *  the Phase-1 QR only. Never a "cleared" the server did not report. */
export function zatcaLabel(status: string, zatcaStatus: string | null | undefined): string {
  if (zatcaStatus) return ZATCA_STATUS_LABEL[zatcaStatus] ?? zatcaStatus
  return status === 'draft' ? 'ZATCA: not submitted' : 'ZATCA: Phase 1 QR only'
}
