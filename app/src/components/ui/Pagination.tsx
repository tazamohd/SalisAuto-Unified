import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from './Icon'

export interface PaginationProps {
  page: number
  pageSize: number
  total: number
  /** The server stopped counting at its ceiling (DEF-012): `total` is a
   *  lower bound, shown as "5000+", and a next page may exist beyond
   *  `totalPages`. */
  totalIsLowerBound?: boolean
  onPageChange: (page: number) => void
  className?: string
}

/** The pager under a table: «عرض 1–25 من 30 · Showing 1–25 of 30», then
 *  Previous · page numbers · Next.
 *
 *  Previous/Next are the Workshop Flow pager's 44px secondary buttons with
 *  their words visible; their accessible names stay "Previous page" / "Next
 *  page", which contain the visible word (WCAG 2.5.3) and say which control it
 *  is out of context. The page numbers are kept between them: a server-paged
 *  register is hundreds of pages, and two buttons alone would make page 40 a
 *  forty-click walk. The current page is blue fill + `aria-current="page"`. */
export function Pagination({ page, pageSize, total, totalIsLowerBound, onPageChange, className }: PaginationProps) {
  const { t, rtl } = usePreferences()
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const from = Math.min((page - 1) * pageSize + 1, total)
  const to = Math.min(page * pageSize, total)

  const pages = buildPageList(page, totalPages)

  return (
    <nav
      aria-label={t('Pagination')}
      data-testid="data-table-pagination"
      className={cn('flex flex-wrap items-center justify-between gap-3', className)}
    >
      <span data-testid="data-table-summary" className="text-sm text-muted">
        {total > 0 ? (
          <>
            {t('Showing')}{' '}
            <span dir="ltr" className="font-mono">
              {`${from}–${to} ${t('of')} ${total}${totalIsLowerBound ? '+' : ''}`}
            </span>
          </>
        ) : (
          t('No results')
        )}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <PageButton
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label={t('Previous page')}
        >
          <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={16} />
          <span>{t('Previous')}</span>
        </PageButton>

        {pages.map((p, i) =>
          p === '...' ? (
            <span key={`ellipsis-${i}`} className="px-1 text-sm text-muted" aria-hidden="true">
              &hellip;
            </span>
          ) : (
            <PageButton
              key={p}
              active={p === page}
              onClick={() => onPageChange(p as number)}
            >
              <span className="font-mono">{p}</span>
            </PageButton>
          )
        )}

        <PageButton
          disabled={page >= totalPages && !totalIsLowerBound}
          onClick={() => onPageChange(page + 1)}
          aria-label={t('Next page')}
        >
          <span>{t('Next')}</span>
          <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={16} />
        </PageButton>
      </div>
    </nav>
  )
}

function PageButton({
  active,
  disabled,
  onClick,
  children,
  ...rest
}: {
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
  'aria-label'?: string
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded border px-3 text-sm font-semibold transition-colors duration-200',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
        active
          ? 'border-salis-blue bg-salis-blue text-white'
          : 'border-border bg-card text-heading hover:bg-row-hover',
        'disabled:cursor-not-allowed disabled:bg-inset disabled:text-muted'
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

function buildPageList(current: number, total: number): (number | '...')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const pages: (number | '...')[] = [1]

  if (current > 3) pages.push('...')

  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  for (let i = start; i <= end; i++) pages.push(i)

  if (current < total - 2) pages.push('...')
  pages.push(total)

  return pages
}
