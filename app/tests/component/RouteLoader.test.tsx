import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RouteLoader } from '@/components/shell/RouteLoader'

/** The route-level Suspense fallback sits outside every provider, so it takes
 *  its language from `<html lang>` — and an Arabic user never sees English. */
describe('RouteLoader', () => {
  afterEach(() => {
    document.documentElement.lang = 'en'
  })

  it('speaks English when the document is English', () => {
    render(<RouteLoader />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
  })

  it('speaks Arabic when the document is Arabic', () => {
    document.documentElement.lang = 'ar'
    render(<RouteLoader />)
    expect(screen.getByRole('status')).toHaveTextContent('جارٍ التحميل...')
  })
})
