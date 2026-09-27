import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** The two voice surfaces (BLK-004). Both rendered fixtures as fact:
 *  `VoiceCommands` invented a command vocabulary with a toggle that stored
 *  nothing and a wake-word slider that moved local state only;
 *  `VoiceCommandInterface` invented six transcripts, each attributed to a
 *  named employee with a confidence score, plus KPI strings ("350", "76%",
 *  "1.5s") that did not even agree with those six rows.
 *
 *  Neither has a backend to wire — voice input needs an external
 *  speech-recognition provider that is not configured here, and no
 *  collection records commands or interactions — so both now show the honest
 *  GAP state. Each case asserts the gap text is present (so the
 *  "is no longer rendered" assertions below cannot pass vacuously against a
 *  screen that rendered nothing at all) and then that the specific fabricated
 *  values are gone. */

describe('VoiceCommands', () => {
  it('shows the honest gap naming the missing collection', async () => {
    const { VoiceCommands } = await import('@/screens/ai/VoiceCommands')
    renderWithProviders(<VoiceCommands />, { role: 'owner' })

    expect(await screen.findByText('Voice command settings have no data source yet')).toBeInTheDocument()
    expect(screen.getByText('voiceCommandSettings')).toBeInTheDocument()
  })

  it('no longer renders the invented vocabulary, toggles or sensitivity slider', async () => {
    const { VoiceCommands } = await import('@/screens/ai/VoiceCommands')
    const { container } = renderWithProviders(<VoiceCommands />, { role: 'owner' })

    const body = container.textContent ?? ''
    for (const fiction of ['Open job card', 'Assign technician', 'Scan barcode', 'Wake Word Sensitivity', 'Urdu']) {
      expect(body).not.toContain(fiction)
    }
    /* The group toggle and the sensitivity slider both persisted nothing. */
    expect(screen.queryAllByRole('switch')).toHaveLength(0)
    expect(container.querySelectorAll('input[type="range"]')).toHaveLength(0)
  })
})

describe('VoiceCommandInterface', () => {
  it('shows the honest gap naming the missing collection', async () => {
    const { VoiceCommandInterface } = await import('@/screens/ai/VoiceCommandInterface')
    renderWithProviders(<VoiceCommandInterface />, { role: 'owner' })

    expect(await screen.findByText('Voice interaction history has no data source yet')).toBeInTheDocument()
    expect(screen.getByText('voiceInteractions')).toBeInTheDocument()
  })

  it('no longer attributes invented transcripts to named staff', async () => {
    const { VoiceCommandInterface } = await import('@/screens/ai/VoiceCommandInterface')
    const { container } = renderWithProviders(<VoiceCommandInterface />, { role: 'owner' })

    const body = container.textContent ?? ''
    for (const fiction of ['Ahmed K.', 'Omar H.', 'Sara M.', 'open_job_card', 'Toyota Camry plate ABC 1234']) {
      expect(body).not.toContain(fiction)
    }
    /* The KPI strings were fixed literals that disagreed with the rows. */
    for (const fiction of ['350', '76%', '1.5s', '124']) {
      expect(body).not.toContain(fiction)
    }
  })
})
