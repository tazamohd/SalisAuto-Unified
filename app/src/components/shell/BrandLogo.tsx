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

/**
 * The full-colour logo for navy surfaces, in either theme: the blue-orange
 * artwork, whose white wordmark reads on navy where the full-colour file's
 * navy wordmark would vanish. Same 1024px square framing as `BrandLogo`.
 */
export function BrandLogoOnNavy({
  alt = 'SALIS AUTO',
  className,
  style,
}: {
  alt?: string
  className?: string
  style?: CSSProperties
}) {
  return (
    <img
      src="/assets/logo-blue-orange.png"
      alt={alt}
      width={1024}
      height={1024}
      style={style}
      className={className}
    />
  )
}

/**
 * The text wordmark for navy surfaces — the sidebar and the mobile app bar
 * (MASTER §2, §5): SALIS in white, AUTO in blue-bright, Montserrat bold.
 * Always Latin and left-to-right, so an RTL page does not swap the two words.
 * `size="lg"` is the sidebar's 22px; `md` the app bar's 18px. With `arabic`
 * it adds «سلس أوتو» under it at 13px.
 */
export function BrandWordmark({
  size = 'lg',
  arabic = false,
  className,
}: {
  size?: 'md' | 'lg'
  arabic?: boolean
  className?: string
}) {
  const mark = (
    <span
      dir="ltr"
      lang="en"
      className={cn(
        'self-start font-display font-bold tracking-[0.04em] text-white',
        size === 'lg' ? 'text-[22px] leading-7' : 'text-lg leading-6',
        arabic ? undefined : className
      )}
    >
      SALIS <span className="text-salis-bright">AUTO</span>
    </span>
  )
  if (!arabic) return mark
  return (
    <span className={cn('flex flex-col gap-0.5', className)}>
      {mark}
      <span lang="ar" className="self-start text-[13px] leading-5 text-white/70">
        سلس أوتو
      </span>
    </span>
  )
}
