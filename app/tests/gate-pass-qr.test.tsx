import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { GatePassQr } from '@/screens/workshop/GatePassQr'
import { arabic } from './helpers/render'

/** The gate pass QR (MM-09): a real image of the code, named for a screen
 *  reader in the reader's language. */
describe('GatePassQr', () => {
  it('renders the pass code as a labelled QR image', async () => {
    window.localStorage.setItem('salis-lang', 'ar')
    render(
      <PreferencesProvider>
        <GatePassQr code="7K3M9Q2WXT" />
      </PreferencesProvider>
    )
    const image = await screen.findByRole('img', { name: arabic('Gate pass QR code') })
    expect(image.getAttribute('src')).toMatch(/^data:image\/png;base64,/)
  })
})
