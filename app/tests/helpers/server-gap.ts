import { within } from '@testing-library/react'
import { expect } from 'vitest'

/** Assertions for a surface that waits on the workshop's server.
 *
 *  The endpoint such a surface reads is kept on the element as `data-endpoint`
 *  for whoever inspects the page, and is never printed: an API path, the word
 *  "API" or `VITE_API_URL` means nothing to the person using the workshop. These
 *  helpers pin both halves — the endpoint is still named (so a screen cannot
 *  silently drop the gap), and it is not on screen. */

const DEVELOPER_TEXT = [/\b(?:GET|POST|PATCH|PUT|DELETE) \//, /VITE_API_URL/, /\bAPI\b/]

function matches(value: string, endpoint: string | RegExp): boolean {
  return typeof endpoint === 'string' ? value === endpoint : endpoint.test(value)
}

/** The first element that carries `endpoint` in `data-endpoint`; fails if none does. */
function endpointHolder(endpoint: string | RegExp): HTMLElement {
  const holders = [...document.querySelectorAll<HTMLElement>('[data-endpoint]')].filter((el) =>
    matches(el.dataset.endpoint ?? '', endpoint),
  )
  expect(holders.length, `an element with data-endpoint matching ${String(endpoint)}`).toBeGreaterThan(0)
  return holders[0]!
}

/** No developer wording anywhere a user can read or hear it: the visible text
 *  and every `title` and `aria-label`. */
export function expectNoDeveloperText(root: HTMLElement = document.body): void {
  const spoken = [...root.querySelectorAll<HTMLElement>('[title],[aria-label]')].flatMap((el) => [
    el.getAttribute('title') ?? '',
    el.getAttribute('aria-label') ?? '',
  ])
  for (const text of [root.textContent ?? '', ...spoken]) {
    for (const pattern of DEVELOPER_TEXT) expect(text).not.toMatch(pattern)
  }
}

/** A whole report or region with nothing behind it on this build: the
 *  canonical not-available region (headed, "Not available yet", no figure),
 *  under the element that names the server aggregate it waits on, which is
 *  not printed. Returns the region. A workshop-flow board also asserts
 *  `expectNoDeveloperText()`; some older report screens' reasons still
 *  mention the API and are outside that sweep. */
export function expectServerGap(endpoint: string | RegExp, title?: string): HTMLElement {
  const holder = endpointHolder(endpoint)
  const region = within(holder).getByRole('group', {
    name: title ? `${title} · Not available yet` : / · Not available yet$/,
  })
  expect(region).toHaveAttribute('data-not-available', 'true')
  expect(within(region).getByRole('heading')).toBeInTheDocument()
  expect(within(region).getByText('Not available yet')).toBeInTheDocument()
  expect(holder.textContent ?? '').not.toContain(holder.dataset.endpoint ?? '')
  return region
}

/** A note that names its server endpoint without printing it (the aggregate
 *  gap, the server-totals note): the endpoint rides on `data-endpoint`, and no
 *  part of the page reads it out. Returns the note. */
export function expectEndpointKept(endpoint: string | RegExp): HTMLElement {
  const holder = endpointHolder(endpoint)
  expect(document.body.textContent ?? '').not.toContain(holder.dataset.endpoint ?? '')
  return holder
}

/** The live path: no report-wide not-available region stands under a server
 *  aggregate, because the aggregate answered. */
export function expectNoServerGap(): void {
  const gaps = [...document.querySelectorAll('[data-endpoint] [data-not-available]')]
  expect(gaps).toHaveLength(0)
}
