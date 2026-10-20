import { describe, expect, it } from 'vitest'
import { apiUrl, buildUrl } from './http'

/** `VITE_API_URL` is `/api/v1` in the docker-compose build (nginx proxies it),
 *  so URL building must work for an origin-relative base, not only an absolute one. */
describe('buildUrl', () => {
  it('resolves an origin-relative base against the page origin', () => {
    const url = buildUrl('/api/v1', 'customers', { page: 2, q: 'ali' })
    expect(url).toBe(`${window.location.origin}/api/v1/customers?page=2&q=ali`)
  })

  it('leaves an absolute base untouched', () => {
    expect(buildUrl('https://api.example.com/v1/', 'customers')).toBe(
      'https://api.example.com/v1/customers',
    )
  })
})

describe('apiUrl', () => {
  it('accepts relative and absolute hrefs', () => {
    expect(apiUrl('/api/v1/x').pathname).toBe('/api/v1/x')
    expect(apiUrl('https://a.test/x').host).toBe('a.test')
  })
})
