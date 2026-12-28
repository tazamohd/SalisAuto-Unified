/** The refusals more than one route gives, worded once in both languages. */
import type { LocalizedMessage } from '@salis/contract'

export const NOT_LINKED_TO_CUSTOMER: LocalizedMessage = {
  en: 'This account is not linked to a customer record.',
  ar: 'هذا الحساب غير مرتبط بسجل عميل.',
}

export const NOT_LINKED_TO_TECHNICIAN: LocalizedMessage = {
  en: 'This account is not linked to a technician record.',
  ar: 'هذا الحساب غير مرتبط بسجل فني.',
}

export const STAFF_TOOL_ONLY: LocalizedMessage = {
  en: 'This is a workshop staff tool.',
  ar: 'هذه الأداة مخصصة لموظفي الورشة.',
}

export const STAFF_VIEW_ONLY: LocalizedMessage = {
  en: 'This view is for workshop staff.',
  ar: 'هذه الصفحة مخصصة لموظفي الورشة.',
}

export const WORKSHOP_FLOOR_STAFF_ONLY: LocalizedMessage = {
  en: 'The workshop floor is read by workshop staff.',
  ar: 'صفحة أرضية الورشة مخصصة لموظفي الورشة.',
}
