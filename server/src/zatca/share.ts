/** Whether a document may be shown or sent to its buyer (its QR, its XML).
 *
 *  A Phase-1 document (no ZATCA status) and a simplified one — shareable at
 *  the point of sale and reported within 24 hours — always may. A standard
 *  (B2B) one only once the authority has cleared it, or reported it when
 *  clearance was switched off. A rejected document never may: it is not a
 *  tax document. Pure, so the registry presenter and the routes share it. */
export function zatcaShareable(row: { zatcaStatus?: string | null; zatcaProfile?: string | null }): boolean {
  if (!row.zatcaStatus) return true
  if (row.zatcaStatus === 'rejected') return false
  if (row.zatcaProfile === 'standard') return row.zatcaStatus === 'cleared' || row.zatcaStatus === 'reported'
  return true
}
