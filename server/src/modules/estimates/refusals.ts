/** Why an estimate, or a finding on its way onto one, is refused.
 *
 *  In both languages, because each is something the advisor acts on: the
 *  screen says the reason, not only that the server said no. */
export const ESTIMATE_SIGNED = {
  en: 'The customer has signed this estimate, so it cannot be changed. Raise a new estimate instead.',
  ar: 'وقّع العميل عرض السعر هذا، لذلك لا يمكن تعديله. أنشئ عرض سعر جديدًا بدلًا من ذلك.',
}
export const ESTIMATE_REJECTED = {
  en: 'A rejected estimate cannot be edited. Raise a new estimate instead.',
  ar: 'لا يمكن تعديل عرض سعر مرفوض. أنشئ عرض سعر جديدًا بدلًا من ذلك.',
}
export const SIGNED_BY_APPROVER = {
  en: 'You signed this estimate for the customer, so someone else must approve it.',
  ar: 'أنت من وقّع عرض السعر هذا نيابةً عن العميل، لذلك يجب أن يعتمده شخص آخر.',
}
export const LAST_LINE = {
  en: 'This is the only line left on the estimate. Reject the whole estimate instead.',
  ar: 'هذا هو البند الوحيد المتبقي في عرض السعر. ارفض عرض السعر كاملًا بدلًا من ذلك.',
}
export const ESTIMATE_CHANGED = {
  en: 'This estimate changed after the link was sent. Ask the garage for a new link.',
  ar: 'تغيّر عرض السعر بعد إرسال الرابط. اطلب من الورشة رابطًا جديدًا.',
}
export const ESTIMATE_ALREADY_SIGNED = {
  en: 'The customer has already signed this estimate.',
  ar: 'وقّع العميل عرض السعر هذا بالفعل.',
}
export const ESTIMATE_LAPSED = {
  en: 'This estimate is past its validity date. Set a new date before sending it.',
  ar: 'انتهت صلاحية عرض السعر هذا. حدّد تاريخًا جديدًا قبل إرساله.',
}
export const FINDING_ON_LINE = {
  en: 'This finding is already on an estimate line. Take that line off first.',
  ar: 'هذه الملاحظة موجودة بالفعل في أحد بنود عرض السعر. أزل ذلك البند أولًا.',
}
