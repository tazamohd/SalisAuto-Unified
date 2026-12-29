import { PLATE_FORMAT_HINT } from '@contract/rules/plates'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Field } from './Field'
import { useFormContext } from './FormElement'
import { fieldId } from './useZodForm'

/** The choice beside a plate box for a plate that is not an ordinary Saudi one.
 *  Ticked, the box takes any plate of 3 to 16 characters. */
export function OtherPlateChoice({
  id,
  checked,
  onChange,
  disabled,
}: {
  id: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  const { t } = usePreferences()
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-body">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-describedby={`${id}-kinds`}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 flex-shrink-0 accent-salis-blue"
      />
      <span>
        <span className="font-semibold">{t('Other plate')}</span>{' '}
        <span id={`${id}-kinds`} className="text-xs text-muted">
          {t('Foreign, diplomatic, temporary or custom')}
        </span>
      </span>
    </label>
  )
}

/** A plate box with its format as the hint and "Other plate" beside it. The
 *  form's schema applies the rule (`checkPlate` in `lib/plate.ts`) and its
 *  values carry `plateOther`. */
export function PlateField({ name = 'plate', required, hint }: { name?: string; required?: boolean; hint?: string }) {
  const { t } = usePreferences()
  const form = useFormContext()
  const other = form.values.plateOther === true
  const format = t(other ? 'As written on the plate, 3 to 16 characters.' : PLATE_FORMAT_HINT)
  return (
    <div className="flex min-w-0 flex-col">
      <Field
        name={name}
        label="Plate"
        required={required}
        placeholder={t('RUH 4821')}
        hint={hint ? `${format} ${t(hint)}` : format}
      />
      <OtherPlateChoice
        id={fieldId(form.id, 'plateOther')}
        checked={other}
        onChange={(checked) => {
          form.setValue('plateOther', checked)
          /* Setting the box again clears a refusal the choice has answered. */
          form.setValue(name, form.values[name])
        }}
      />
    </div>
  )
}
