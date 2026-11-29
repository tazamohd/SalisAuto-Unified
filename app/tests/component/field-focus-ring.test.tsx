import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { Search } from '@/components/ui/Search'
import { renderWithProviders } from '../helpers/render'

/** Why this exists: Tailwind's built-in `outline-none` (and `outline-hidden`) set
 *  `--tw-outline-style: none`, and the `focus-visible:outline` ring reads that
 *  variable, so a field that carried both drew no ring at all. The shared
 *  fields must drop both `outline-none` and `outline-hidden` and carry a 3px ring in both themes. */
const hasRing = (el: Element) => {
  const cls = el.className
  expect(cls).not.toMatch(/(^|\s)outline-(none|hidden)(\s|$)/)
  expect(cls).toMatch(/focus-visible:outline-\[3px\]/)
  expect(cls).toMatch(/focus-visible:outline-salis-blue/)
  expect(cls).toMatch(/dark:focus-visible:outline-salis-bright/)
}

describe('shared field focus ring', () => {
  it('gives the text input, select and textarea a visible focus-visible ring', () => {
    const { container } = render(
      <>
        <Input aria-label="a" />
        <Select aria-label="b"><option>1</option></Select>
        <Textarea aria-label="c" />
      </>,
    )
    for (const el of container.querySelectorAll('input, select, textarea')) hasRing(el)
  })

  it('rings the list search field from its wrapper, drawn inside the border', () => {
    const { container } = renderWithProviders(<Search value="" onChange={() => undefined} />)
    const wrapper = container.querySelector('input[type="search"]')!.parentElement!
    expect(wrapper.className).toMatch(/focus-within:outline-\[3px\]/)
    expect(wrapper.className).toMatch(/focus-within:outline-offset-\[-3px\]/)
    expect(wrapper.className).toMatch(/dark:focus-within:outline-salis-bright/)
  })
})
