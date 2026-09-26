import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
import { matchNavTarget, normaliseCode, parseVoiceCommand, stageFromWords } from '@/screens/ai/voice'

/** The two voice surfaces (BLK-013 wave 2, pack AI).
 *
 *  Both were honest gaps after BLK-004 removed their fabrications (an
 *  invented vocabulary with toggles that stored nothing; six transcripts
 *  attributed to named staff with confidence scores). They are now a fixed
 *  grammar over real actions — open a job card, move one through the server's
 *  stage machine, go to a screen the role can see, find a customer — driven by
 *  the browser's own speech recogniser or by typing. What is pinned:
 *    - the grammar, in English and Arabic, and that anything else is "not
 *      understood" rather than guessed;
 *    - the screens read real collections (jobs, customers) and never bring the
 *      old fabrications back;
 *    - a command runs from the typed fallback when the browser has no speech
 *      recognition (jsdom has none). */

describe('the voice grammar', () => {
  it('parses the job commands in English and Arabic', () => {
    expect(parseVoiceCommand('open job A3F8B2C1')).toEqual({ kind: 'open_job', code: 'A3F8B2C1' })
    expect(parseVoiceCommand('Open job card a 3 f 8 b 2 c 1.')).toEqual({ kind: 'open_job', code: 'A3F8B2C1' })
    expect(parseVoiceCommand('move job A3F8B2C1 to quality check')).toEqual({ kind: 'advance_job', code: 'A3F8B2C1', stage: 'qc' })
    expect(parseVoiceCommand('افتح أمر العمل A3F8B2C1')).toEqual({ kind: 'open_job', code: 'A3F8B2C1' })
    expect(parseVoiceCommand('انقل أمر العمل A3F8B2C1 إلى الإصلاح')).toEqual({ kind: 'advance_job', code: 'A3F8B2C1', stage: 'repair' })
  })

  it('parses navigation and customer search, and refuses to guess anything else', () => {
    expect(parseVoiceCommand('go to appointments')).toEqual({ kind: 'navigate', target: 'appointments' })
    expect(parseVoiceCommand('open job cards')).toEqual({ kind: 'navigate', target: 'job cards' })
    expect(parseVoiceCommand('find customer Ahmed Al-Rashid')).toEqual({ kind: 'find_customer', query: 'Ahmed Al-Rashid' })
    expect(parseVoiceCommand('ابحث عن العميل أحمد')).toEqual({ kind: 'find_customer', query: 'أحمد' })
    expect(parseVoiceCommand('move job A3F8B2C1 to the moon').kind).toBe('unknown')
    expect(parseVoiceCommand('make me a coffee').kind).toBe('unknown')
    expect(stageFromWords('the inspection')).toBe('inspection')
    expect(normaliseCode('jc-12 34')).toBe('JC1234')
  })

  it('matches a navigation target only among the items given', () => {
    const items = [
      { label: 'Appointments', route: '/appointments' },
      { label: 'Job Cards', route: '/job-cards' },
    ]
    expect(matchNavTarget('job cards', items, (s) => s)?.route).toBe('/job-cards')
    expect(matchNavTarget('payroll', items, (s) => s)).toBeNull()
  })
})

describe('VoiceCommands', () => {
  it('shows the real command set and the open job cards, with no invented vocabulary', async () => {
    const { VoiceCommands } = await import('@/screens/ai/VoiceCommands')
    const { container } = renderWithProviders(<VoiceCommands />, { role: 'owner' })

    expect(await screen.findByText('move job <code> to <stage>')).toBeInTheDocument()
    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    const body = container.textContent ?? ''
    for (const fiction of ['Assign technician', 'Scan barcode', 'Wake Word Sensitivity', 'Urdu']) {
      expect(body).not.toContain(fiction)
    }
    expect(container.querySelectorAll('input[type="range"]')).toHaveLength(0)
  })

  it('runs a typed command and reports what it did', async () => {
    const user = userEvent.setup()
    const { VoiceCommands } = await import('@/screens/ai/VoiceCommands')
    renderWithProviders(<VoiceCommands />, { role: 'owner' })

    expect(screen.getByText(/This browser has no speech recognition/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Command'), 'make me a coffee')
    await user.click(screen.getByRole('button', { name: 'Run' }))
    expect(await screen.findByText('Not understood. Nothing was done.')).toBeInTheDocument()
  })
})

describe('VoiceCommandInterface', () => {
  it('searches customers by voice command and lists the real matches', async () => {
    const user = userEvent.setup()
    const { VoiceCommandInterface } = await import('@/screens/ai/VoiceCommandInterface')
    const { container } = renderWithProviders(<VoiceCommandInterface />, { role: 'owner' })

    await user.type(screen.getByLabelText('Command'), 'find customer Ahmed')
    await user.click(screen.getByRole('button', { name: 'Run' }))
    await waitFor(() => expect(screen.getByTestId('voice-customer-matches')).toHaveTextContent('Ahmed Al-Rashid'))

    const body = container.textContent ?? ''
    for (const fiction of ['Omar H.', 'Sara M.', 'open_job_card', '76%', '1.5s']) {
      expect(body).not.toContain(fiction)
    }
  })

  it('lists only the screens the role can already navigate to', async () => {
    const { VoiceCommandInterface } = await import('@/screens/ai/VoiceCommandInterface')
    renderWithProviders(<VoiceCommandInterface />, { role: 'technician' })
    expect(await screen.findByText('Screens you can open by voice')).toBeInTheDocument()
    expect(screen.queryByText('Model Settings')).toBeNull()
  })
})
