import { type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'
import { FIELD_HEIGHTS, fieldSurface, type FieldSize } from './Input'

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  /** 44 px by default, 48 px for `lg`; `sm` is the compact toolbar filter. */
  size?: FieldSize
  invalid?: boolean
  autoFilled?: boolean
}

export function Select({ className, size = 'md', invalid, autoFilled, children, ...rest }: SelectProps) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={cn(fieldSurface({ invalid, autoFilled }), 'cursor-pointer px-3', FIELD_HEIGHTS[size], className)}
      {...rest}
    >
      {children}
    </select>
  )
}
