import type { CSSProperties } from 'react'
import { cn } from '@/lib/cn'

/**
 * The SALIS AUTO logo, following the theme. Light surfaces get the full-colour
 * artwork (navy wordmark); dark surfaces get the reversed artwork (white
 * wordmark). Both files share the same 1024px square framing, so switching
 * never shifts layout. The hidden copy is display:none, so assistive tech
 * announces the logo once.
 */
export function BrandLogo({
  alt = 'SALIS AUTO',
  className,
  style,
}: {
  alt?: string
  className?: string
  style?: CSSProperties
}) {
  return (
    <>
      <img
        src="/assets/logo-full-colour.png"
        alt={alt}
        width={1024}
        height={1024}
        style={style}
        className={cn(className, 'dark:hidden')}
      />
      <img
        src="/assets/logo-blue-orange.png"
        alt={alt}
        width={1024}
        height={1024}
        style={style}
        className={cn(className, 'hidden dark:block')}
      />
    </>
  )
}
