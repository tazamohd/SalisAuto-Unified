/** `scripts/lib/jsx-props.mjs` — a JSX element's own props, read from TSX
 *  source by the registry builder.
 *
 *  `build-registry.mjs` credits a screen's loading state when it hands
 *  `DataTable` a live `loading` flag, because the table renders skeleton rows
 *  for it. That credit is only honest if the prop really is the table's own:
 *  a `loading` on an element nested inside one of its props belongs to that
 *  element, and a literal `false` is no loading state at all. These pin both,
 *  and the shapes that make a naive "up to the first `>`" read go wrong.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { jsxTagProps, passesScreenFrameQuery, passesTableLoading } from '../../scripts/lib/jsx-props.mjs'

describe('reading an element’s own props', () => {
  it('reads past arrow functions and nested elements to the tag’s real end', () => {
    const [props] = jsxTagProps(
      `<DataTable
        caption="Users list"
        rowKey={(u) => u.id}
        empty={<EmptyState icon="Users" />}
        loading={loadingUsers}
        mobileCard={(u) => (<><Row a="b>c" /></>)}
      />`,
      'DataTable',
    )
    expect([...props.keys()]).toEqual(['caption', 'rowKey', 'empty', 'loading', 'mobileCard'])
    expect(props.get('loading')).toBe('loadingUsers')
    expect(props.get('caption')).toBe('Users list')
  })

  it('does not mistake a comment’s apostrophe for an open quote', () => {
    const [props] = jsxTagProps(`<DataTable {/* don't */} loading={busy} rows={[]} />`, 'DataTable')
    expect(props.get('loading')).toBe('busy')
    expect(props.has('rows')).toBe(true)
  })

  it('records a bare attribute as present', () => {
    const [props] = jsxTagProps(`<DataTable striped rows={rows} />`, 'DataTable')
    expect(props.get('striped')).toBe(true)
  })
})

describe('crediting a DataTable loading state', () => {
  it('credits a live flag handed to the table', () => {
    expect(passesTableLoading(`<DataTable rows={rows} loading={query.isLoading} />`)).toBe(true)
  })

  it('does not credit a literal false', () => {
    expect(passesTableLoading(`<DataTable rows={rows} loading={false} />`)).toBe(false)
  })

  it('does not credit a loading prop that belongs to a nested element', () => {
    expect(
      passesTableLoading(`<DataTable rows={rows} empty={<Panel loading={pending} />} />`),
    ).toBe(false)
  })

  it('does not credit another component’s loading prop', () => {
    expect(passesTableLoading(`<Button loading={saving}>Save</Button>`)).toBe(false)
  })

  it('credits UsersTeams, whose staff read feeds the table’s skeleton rows', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/screens/admin/UsersTeams.tsx'), 'utf8')
    expect(passesTableLoading(src)).toBe(true)
  })
})

describe('crediting ScreenFrame query states', () => {
  it('credits the query that drives the frame’s loading and error panels', () => {
    expect(passesScreenFrameQuery(`<ScreenFrame query={vehiclesQuery}><Table /></ScreenFrame>`)).toBe(true)
  })

  it.each([null, false])('does not credit a query prop set to %s', (value) => {
    expect(passesScreenFrameQuery(`<ScreenFrame query={${value}} />`)).toBe(false)
  })

  it('does not credit a nested component’s query prop', () => {
    expect(passesScreenFrameQuery(`<ScreenFrame toolbar={<Panel query={query} />} />`)).toBe(false)
  })

  /* The Customers and Vehicles registries left the shared frame for their own
   * list layout; their loading state now reaches the registry through the
   * table's `loading` prop, so that is the credit they must keep earning. */
  it.each(['Customers', 'Vehicles'])('credits the %s registry’s table loading in place of the frame', (screen) => {
    const src = readFileSync(resolve(process.cwd(), `src/screens/registry/${screen}.tsx`), 'utf8')
    expect(passesScreenFrameQuery(src)).toBe(false)
    expect(passesTableLoading(src)).toBe(true)
  })
})
