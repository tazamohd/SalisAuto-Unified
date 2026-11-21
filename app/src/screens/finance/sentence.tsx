import { Fragment, type ReactNode } from 'react'

/** `{name}` slots in a translated sentence. */
const SLOT = /\{(\w+)\}/g

/** `fillText('{count} units', { count: 3 })` → `3 units`.
 *
 *  The template is the translated sentence, so Arabic keeps its own word order
 *  instead of an English one built by joining words. A slot with no value is
 *  left as written, which a test can see. */
export function fillText(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(SLOT, (whole, key: string) => (key in values ? String(values[key]) : whole))
}

/** A translated sentence with live values in it, rendered as elements.
 *
 *  Pass the result of `t('Overdue by {count} days')` as `template`. A number
 *  is a count and renders mono and left-to-right, so its digits never reorder
 *  inside Arabic text; any other value (a `Money`, a code) is placed as given. */
export function Sentence({
  template,
  values,
}: {
  template: string
  values: Readonly<Record<string, ReactNode>>
}) {
  const parts = template.split(SLOT)
  /* `split` with one capture group alternates text and slot names. */
  return (
    <>
      {parts.map((part, index) => {
        if (index % 2 === 0) return part ? <Fragment key={index}>{part}</Fragment> : null
        if (!(part in values)) return <Fragment key={index}>{`{${part}}`}</Fragment>
        const value = values[part]
        return typeof value === 'number' ? (
          <span key={index} dir="ltr" className="font-mono">
            {value}
          </span>
        ) : (
          <Fragment key={index}>{value}</Fragment>
        )
      })}
    </>
  )
}
