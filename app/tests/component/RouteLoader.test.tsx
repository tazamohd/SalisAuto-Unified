import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RouteLoader } from '@/components/shell/RouteLoader'
import { STORAGE_KEYS } from '@/lib/storage'

/** The route-level Suspense fallback sits outside every provider, so it reads
 *  the visitor's persisted language choice directly — and an Arabic user never
 *  sees English. `<html lang>` is not the signal: the document ships as Arabic
 *  before any provider has applied the visitor's choice. */
describe('RouteLoader', () => {
  afterEach(() => {
    window.localStorage.removeItem(STORAGE_KEYS.lang)
    document.documentElement.lang = 'en'
  })

  it('speaks English without a stored choice, whatever the shipped document says', () => {
    document.documentElement.lang = 'ar'
    render(<RouteLoader />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading...')
  })

  it('speaks Arabic when the visitor chose Arabic', () => {
    window.localStorage.setItem(STORAGE_KEYS.lang, 'ar')
    render(<RouteLoader />)
    expect(screen.getByRole('status')).toHaveTextContent('جارٍ التحميل...')
  })
})
