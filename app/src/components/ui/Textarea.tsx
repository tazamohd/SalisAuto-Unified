import { forwardRef, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'
import { fieldSurface } from './Input'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean
  autoFilled?: boolean
}

/** Multi-line field on the shared surface (`fieldSurface`): 44 px minimum,
 *  the same invalid and auto-filled treatments as `Input`. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid, autoFilled, className, ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(fieldSurface({ invalid, autoFilled }), 'min-h-11 w-full resize-y px-3.5 py-2.5 text-sm', className)}
      {...props}
    />
  )
})
