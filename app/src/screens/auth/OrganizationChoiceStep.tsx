import { useEffect, useRef } from 'react'
import type { PhoneSignInOption } from '@contract/auth'
import { Icon } from '@/components/ui/Icon'
import { isRoleId, roleMeta } from '@/data/rbac'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The step after a right code, for a number with accounts in more than one
 *  organization. The names and roles are the server's own list
 *  (`phoneSignInChoice`); nothing is picked for the reader.
 *
 *  `error` is a refusal the reader can retry from here, such as a lost
 *  connection. A refused ticket sends them back to the code step instead. */
export function OrganizationChoiceStep({
  options,
  onChoose,
  error,
  busy,
}: {
  options: readonly PhoneSignInOption[]
  onChoose: (orgId: string) => void
  /** Catalogue key of what is wrong, or null. */
  error: string | null
  busy: boolean
}) {
  const { t, rtl } = usePreferences()
  /* The code field that had focus is gone; without this a keyboard or screen
   * reader user is left at the top of the page. */
  const note = useRef<HTMLParagraphElement>(null)
  useEffect(() => note.current?.focus(), [])

  return (
    <>
      <p ref={note} id="org-choice-note" tabIndex={-1} className="m-0 text-sm leading-6 text-muted outline-none">
        {t('Your number has more than one account. Choose the one to open.')}
      </p>
      <ul aria-labelledby="org-choice-note" className="m-0 flex list-none flex-col gap-3 p-0">
        {options.map((option) => (
          <li key={option.orgId}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onChoose(option.orgId)}
              className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-start hover:bg-blue-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue disabled:opacity-60"
            >
              <Icon name="Building2" size={20} aria-hidden className="shrink-0 text-salis-blue-ink" />
              <span className="flex min-w-0 flex-1 flex-col">
                {/* `bdi`: a name in the other script keeps its own order but
                    stays on the side of the role under it. */}
                <span className="break-words text-[15px] font-semibold leading-6 text-heading">
                  <bdi>{rtl && option.nameAr ? option.nameAr : option.name}</bdi>
                </span>
                {isRoleId(option.role) ? (
                  <span className="text-[13px] leading-5 text-muted">
                    {rtl ? roleMeta(option.role).ar : roleMeta(option.role).label}
                  </span>
                ) : null}
              </span>
              <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={18} aria-hidden className="shrink-0 text-muted" />
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="m-0 text-[13px] font-medium text-orange-ink">
        {error ? t(error) : null}
      </p>
    </>
  )
}
