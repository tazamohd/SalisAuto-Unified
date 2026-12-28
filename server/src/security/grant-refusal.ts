/** The refusal for a grant the caller's role does not hold. */
import type { LocalizedMessage } from '@salis/contract'
import { forbidden, type ApiError } from '../http/errors'
import { describeAction, type GrantAction } from './actions'

/** What the reader is told. It names neither the role nor the module: both are
 *  identifiers (`frontdesk`, `jobcards`), which mean nothing on a screen in
 *  either language. The API message keeps them. */
const READER_WORDING: Record<GrantAction, LocalizedMessage> = {
  v: {
    en: 'Your role cannot view this. Ask the workshop owner.',
    ar: 'لا يسمح دورك بعرض هذا. اطلب ذلك من مالك الورشة.',
  },
  c: {
    en: 'Your role cannot add this. Ask the workshop owner.',
    ar: 'لا يسمح دورك بإضافة هذا. اطلب ذلك من مالك الورشة.',
  },
  e: {
    en: 'Your role cannot change this. Ask the workshop owner.',
    ar: 'لا يسمح دورك بتغيير هذا. اطلب ذلك من مالك الورشة.',
  },
  d: {
    en: 'Your role cannot delete this. Ask the workshop owner.',
    ar: 'لا يسمح دورك بحذف هذا. اطلب ذلك من مالك الورشة.',
  },
  a: {
    en: 'Your role cannot approve this. Ask the workshop owner.',
    ar: 'لا يسمح دورك باعتماد هذا. اطلب ذلك من مالك الورشة.',
  },
  x: {
    en: 'Your role cannot export this. Ask the workshop owner.',
    ar: 'لا يسمح دورك بتصدير هذا. اطلب ذلك من مالك الورشة.',
  },
}

export function grantRefused(
  role: string,
  action: GrantAction,
  module: string,
  message = `The ${role} role may not ${describeAction(action)} ${module}.`,
): ApiError {
  return forbidden(READER_WORDING[action], message)
}
