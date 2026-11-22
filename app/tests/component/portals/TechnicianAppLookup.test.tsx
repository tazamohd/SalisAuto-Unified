import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { TechnicianAppLookup } from '@/screens/portals/technician/TechnicianAppLookup'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Parts Lookup — the technician's search over `useCollection('parts')`. The
 *  fixture build answers with the registry's own parts, so the table renders
 *  real rows: the part number and the name below are `PARTS[0]`.
 *
 *  Asserted in both directions: the page heading, a part the collection
 *  carries, and that no load failure is showing. */

describe('TechnicianAppLookup', () => {
  it('renders the heading and a part from the catalogue, in English and Arabic', async () => {
    await forEachLanguage(
      TechnicianAppLookup,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The screen's own collection: the SKU is a code, the name is copy. */
        expect(await screen.findByText('OF-TY-118'), label).toBeInTheDocument()
        expect(screen.getByText(t('Oil Filter (Toyota)')), label).toBeInTheDocument()

        expect(headingText(), label).toContain(t('Parts Lookup'))

        /* Rows arrived, so neither the empty state nor the error state shows. */
        expect(screen.queryByText(t('No parts on file')), label).toBeNull()
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
      },
      { role: 'technician' },
    )
  })
})
