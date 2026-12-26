/** The one rule about a check marked "not applicable", kept apart from the
 *  inspection service because the collection's writer needs it too and the
 *  service already imports the writers. */
import { notApplicableConflict } from '@salis/contract'
import { ruleViolated } from '../../http/errors'

/** A point that does not apply to the vehicle carries nothing to act on. Asked
 *  of the finding as it would be stored, on create here and on `PATCH` by the
 *  collection's writer, so the caller hears which field is in the way rather
 *  than the database's CHECK. */
export function assertNotApplicableIsBare(finding: Parameters<typeof notApplicableConflict>[0]): void {
  const field = notApplicableConflict(finding)
  if (field === 'measurements') throw ruleViolated('A check marked not applicable cannot carry a reading. Clear the reading first.', field)
  if (field === 'estimateLineId') throw ruleViolated('A check marked not applicable cannot be on an estimate line.', field)
  if (field) throw ruleViolated('This finding is already in review, so it cannot be marked not applicable.', 'severity')
}
