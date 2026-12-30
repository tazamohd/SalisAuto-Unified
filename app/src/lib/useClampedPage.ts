import { useEffect } from 'react'

/** The slice of a paged read this hook needs. */
interface PagedRead {
  data?: { rows: readonly unknown[]; page: { total: number } }
  isPlaceholderData?: boolean
}

/** Moves a pager back when the list shrinks out from under it.
 *
 *  The server applies the requested offset as given, so dismissing the only
 *  row on the last page answers that page with no rows, and a screen that
 *  hides its pager on an empty page would then read "nothing here" while
 *  earlier pages still hold records, with no way back. Once the server has
 *  answered the current page with nothing (not a kept previous page), this
 *  steps to the last page the new total still fills. */
export function useClampedPage(
  read: PagedRead,
  page: number,
  pageSize: number,
  setPage: (page: number) => void,
): void {
  const empty = read.data !== undefined && read.data.rows.length === 0 && !read.isPlaceholderData
  const total = read.data?.page.total
  useEffect(() => {
    if (!empty || page <= 1 || total === undefined) return
    const last = Math.max(1, Math.ceil(total / pageSize))
    if (page > last) setPage(last)
  }, [empty, page, pageSize, setPage, total])
}
