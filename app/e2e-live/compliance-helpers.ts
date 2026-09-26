import { expect, type Locator, type Page } from '@playwright/test'
import { LIVE_API, apiGet } from './helpers'

/** Shared steps for the compliance-register live specs (BLK-013 wave 2, pack
 *  AF). Each spec creates a record through its screen, advances it one legal
 *  step with the screen's own lifecycle button, reads the result back from the
 *  API, and then proves the server refuses a move the transition table does
 *  not list — so the refusal is the server's rule and not just a button the
 *  screen chose not to draw. */

/** A PATCH straight to the API, bypassing the screen, for the illegal move. */
export async function apiPatch(page: Page, token: string, path: string, body: unknown) {
  return page.request.patch(`${LIVE_API}${path}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    data: body,
  })
}

/** The one row on the page carrying `text`, once it has rendered. */
export async function tableRow(page: Page, text: string): Promise<Locator> {
  const row = page.locator('tr', { hasText: text })
  await expect(row).toHaveCount(1, { timeout: 15_000 })
  return row
}

/** The record the API holds with `field` equal to `value`. */
export async function apiFind<T extends Record<string, unknown>>(
  page: Page,
  token: string,
  path: string,
  field: string,
  value: string,
): Promise<T> {
  const list = await apiGet<{ rows: T[] }>(page, token, `${path}?pageSize=200`)
  const found = list.rows.find((row) => row[field] === value)
  expect(found, `${path} holds a row with ${field} = ${value}`).toBeTruthy()
  return found as T
}

/** A title unique to this run, so a spec never matches a previous run's row. */
export function unique(label: string): string {
  return `${label} ${Date.now().toString(36).toUpperCase()}`
}
