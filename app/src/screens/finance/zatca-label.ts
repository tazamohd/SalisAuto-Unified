/** Where an invoice stands with ZATCA, in words, from `zatcaStatus` alone
 *  (`invoiceRow` in packages/contract). A draft has not been submitted; an
 *  issued invoice with no Phase-2 status was issued without a CSID and carries
 *  the Phase-1 QR only. Never a "cleared" the server did not report. The result
 *  is an English source string for `t()`. */
export function zatcaLabel(status: string, zatcaStatus: string | null | undefined): string {
  if (zatcaStatus) return `ZATCA: ${zatcaStatus.replace(/_/g, ' ')}`
  return status === 'draft' ? 'ZATCA: not submitted' : 'ZATCA: Phase 1 QR only'
}
