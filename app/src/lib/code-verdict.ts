/** What a person signing with a one-time code is told when the code does not
 *  verify, shared by the public approval link and the customer-approval screen.
 *  The server answers with a token (`wrong_code`, `expired`, `exhausted`,
 *  `no_challenge`), which never reaches the page. */
export interface CodeVerdict {
  reason?: string
  attemptsLeft?: number
}

/** Only a wrong code leaves the challenge answerable; after any other verdict
 *  a new code has to be sent. */
export const codeStillAnswerable = (verdict: CodeVerdict): boolean => verdict.reason === 'wrong_code'

export function codeVerdictText({ reason, attemptsLeft }: CodeVerdict, t: (key: string) => string): string {
  switch (reason) {
    case 'expired':
      return t('This code has expired. Send a new one.')
    case 'exhausted':
      return t('Too many attempts. Send a new code.')
    case 'no_challenge':
      return t('No code is pending for this estimate. Send a new one.')
    case 'wrong_code':
      return attemptsLeft != null
        ? `${t('The code did not match.')} ${t('Attempts left')}: ${attemptsLeft}`
        : t('The code did not match.')
    default:
      return t('The code did not match.')
  }
}
