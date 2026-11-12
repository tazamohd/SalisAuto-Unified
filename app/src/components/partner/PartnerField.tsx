import { useId, type ReactNode } from 'react'

/** A labelled form field for the partner entry screens: the label, the
 *  control, and — when the server or the form refused it — the reason, tied to
 *  the control with `aria-describedby` so a screen reader reads it on focus.
 *
 *  The control is a render prop because it needs the generated ids:
 *
 *      <PartnerField label={t('Email')} error={errors.email}>
 *        {(props) => <Input {...props} type="email" />}
 *      </PartnerField> */
export function PartnerField({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: string
  error?: string | null
  children: (props: { id: string; 'aria-describedby'?: string; invalid: boolean }) => ReactNode
}) {
  const id = useId()
  const noteId = `${id}-note`
  const note = error ?? hint
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold leading-5 text-heading">
        {label}
      </label>
      {children({ id, 'aria-describedby': note ? noteId : undefined, invalid: Boolean(error) })}
      {note ? (
        <p id={noteId} className={error ? 'text-[13px] font-medium text-orange-ink' : 'text-[13px] text-muted'}>
          {note}
        </p>
      ) : null}
    </div>
  )
}
