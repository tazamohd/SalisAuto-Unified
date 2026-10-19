import { afterEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { STORAGE_KEYS } from '@/lib/storage'

/** Workflow Builder (`D-WorkflowBuilder`, `/workflow-builder`) — one of the
 *  four NO_BACKEND screens. It has no workflow engine behind it, so what it
 *  can honestly persist is the author's draft: name, description and step
 *  labels, saved to device storage (`salis-workflows`) through `lib/storage`.
 *
 *  These tests pin the persistence contract the screen promises:
 *
 *  1. a draft created through the modal is written to storage, and
 *  2. it survives a reload — a fresh mount (what a page reload is) reads
 *     storage first and restores the list without any server round-trip.
 *
 *  The screen carries no built-in workflows of its own — the table beside the
 *  drafts is the `workflowBuilder` collection, empty until the API defines one —
 *  and a saved draft never invents run counts or a "last run". Deleting a draft
 *  removes it from storage so the next reload starts clean. */

const KEY = STORAGE_KEYS.workflows

async function openModalAndSave(name: string, steps: string) {
  const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
  const view = renderScreen(WorkflowBuilder, { role: 'owner' })
  fireEvent.click(screen.getByRole('button', { name: /new workflow/i }))
  fireEvent.change(screen.getByLabelText(/name/i), { target: { value: name } })
  fireEvent.change(screen.getByLabelText(/steps \(comma-separated\)/i), { target: { value: steps } })
  fireEvent.click(screen.getByRole('button', { name: /save draft/i }))
  return view
}

describe('Workflow Builder — draft persistence', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('saves a draft through the modal into device storage', async () => {
    await openModalAndSave('Pre-delivery inspection', 'Check-In, Inspect, QC')
    await waitFor(() => {
      expect(screen.getByText('Pre-delivery inspection')).toBeInTheDocument()
    })
    const raw = window.localStorage.getItem(KEY)
    expect(raw).toBeTruthy()
    const stored = JSON.parse(raw!) as Array<{ name: string; steps: string[] }>
    expect(stored).toHaveLength(1)
    expect(stored[0].name).toBe('Pre-delivery inspection')
    expect(stored[0].steps).toEqual(['Check-In', 'Inspect', 'QC'])
  })

  it('restores drafts after a reload — a fresh mount reads storage first', async () => {
    // What a reload leaves behind: storage, nothing else.
    window.localStorage.setItem(
      KEY,
      JSON.stringify([
        {
          id: 'wf-reload-1',
          name: 'Rebuild estimate flow',
          desc: 'Rebuilt after the pricing change',
          steps: ['Estimate', 'Review', 'Approve'],
          savedAt: '2026-10-15T09:00:00.000Z',
        },
      ]),
    )
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })
    // The restored draft's three steps are all on screen.
    expect(screen.getByText('Rebuild estimate flow')).toBeInTheDocument()
    expect(screen.getByText('Estimate')).toBeInTheDocument()
    expect(screen.getAllByText('Approve').length).toBeGreaterThanOrEqual(1)
  })

  it('keeps a corrupted storage value from crashing the screen', async () => {
    window.localStorage.setItem(KEY, '{not json')
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })
    // The screen still renders; no saved-drafts section appears. The
    // built-in workflow cards are not asserted here: the fixture register for
    // this screen is deliberately empty ("Empty, never invented" in
    // `data/repository/mock.ts`), so there is no card to find — the empty
    // state is what stands in for it.
    expect(screen.getAllByText('Workflow Builder').length).toBeGreaterThanOrEqual(1)
    expect(await screen.findByText('No workflows defined yet')).toBeInTheDocument()
    expect(screen.queryByLabelText(/saved drafts/i)).not.toBeInTheDocument()
  })

  it('deleting a draft removes it from storage so the next reload starts clean', async () => {
    await openModalAndSave('Throwaway flow', 'A, B')
    await waitFor(() => {
      expect(screen.getByText('Throwaway flow')).toBeInTheDocument()
    })
    fireEvent.click(screen.getByRole('button', { name: /delete draft/i }))
    await waitFor(() => {
      expect(screen.queryByText('Throwaway flow')).not.toBeInTheDocument()
    })
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual([])
  })
})
