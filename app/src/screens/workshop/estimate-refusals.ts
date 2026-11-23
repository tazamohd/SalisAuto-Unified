import { usePreferences } from '@/providers/PreferencesProvider'
import { transitionFailureMessage } from './api'

/** Bilingual readings of the estimate refusals (C3, 22–23 Nov audit).
 *
 *  The approve / reject / line-edit actions show the server's own sentence —
 *  it alone knows which rule refused — but the server speaks English. These
 *  are its known refusals word for word (`rules/transitions.ts`'s lifecycle
 *  table, `routes/estimates.ts`'s 409s, `rules/workshop.ts`'s freshness check,
 *  `rules/approvals.ts`'s segregation of duties) with the Arabic reading
 *  beside each. A sentence not listed passes through in English: the server's
 *  wording is still better than a generic line, and the general `t()` catalog
 *  has already had its chance at it.
 *
 *  Kept here rather than in `ar-overrides-*.ts` deliberately: these keys never
 *  occur as literals in a screen (the message arrives from the API at
 *  runtime), so in the catalog they would be orphans against
 *  `ar-coverage.test.ts`'s ratchet. Beside their one consumer, the pair of
 *  sentence and translation is discoverable, and the English half is the
 *  string to grep for when the server roughens or rewords a rule. */
const REFUSAL_AR: Record<string, string> = {
  // The lifecycle table (`checkTransition('estimate', …)`): SAL-11, a draft
  // is not a quote yet and must be put forward before it is decided.
  'An estimate at draft cannot move to approved.': 'عرض السعر في حالة مسودة لا يمكن نقله إلى معتمد.',
  'An estimate at draft cannot move to rejected.': 'عرض السعر في حالة مسودة لا يمكن نقله إلى مرفوض.',
  'An estimate at expired cannot move to approved.': 'عرض السعر المنتهي لا يمكن نقله إلى معتمد.',
  'An estimate at rejected cannot move to approved. rejected is final.':
    'عرض السعر المرفوض لا يمكن نقله إلى معتمد؛ الرفض نهائي.',
  'An estimate at approved cannot move to rejected. approved is final.':
    'عرض السعر المعتمد لا يمكن نقله إلى مرفوض؛ الاعتماد نهائي.',
  // The routes' same-state 409s and the frozen-document 409.
  'This estimate is already approved.': 'هذا العرض معتمد بالفعل.',
  'This estimate is already rejected.': 'هذا العرض مرفوض بالفعل.',
  'This estimate changed since you loaded it.': 'تغيّر هذا العرض منذ فتحته.',
  'An approved estimate cannot be edited. Raise a revision instead.':
    'لا يمكن تعديل عرض سعر معتمد. أنشئ نسخة معدّلة بدلاً من ذلك.',
  // Freshness, the ceiling and segregation of duties, in the order the
  // approve route checks them.
  'This estimate has expired and cannot be approved.': 'انتهت صلاحية هذا العرض ولا يمكن اعتماده.',
  "That amount is above this role's approval ceiling.": 'هذا المبلغ يتجاوز سقف الاعتماد لهذا الدور.',
  'The person who raised this cannot also approve it.': 'من أنشأ الطلب لا يمكنه اعتماده أيضًا.',
}

/** What an estimate action's error toast says: the server's sentence where it
 *  has one (`transitionFailureMessage`), run through the general catalog, and
 *  through the known-refusal table above when the session reads Arabic. */
export function useEstimateRefusalText(): (cause: unknown, fallback: string) => string {
  const { t, rtl } = usePreferences()
  return (cause, fallback) => {
    const message = t(transitionFailureMessage(cause, fallback))
    return rtl ? (REFUSAL_AR[message] ?? message) : message
  }
}
