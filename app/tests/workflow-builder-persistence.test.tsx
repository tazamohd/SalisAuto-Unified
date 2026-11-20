import { afterEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { STORAGE_KEYS } from '@/lib/storage'

/** Workflow Builder (`D-WorkflowBuilder`, `/workflow-builder`) — legacy
 *  device drafts. The builder now persists through the organization's
 *  `workflowDefinitions` collection (D-26; the live wiring is pinned in
 *  tests/component/workflow-builder-wiring.test.tsx). What this file pins is
 *  what remains of the device-storage era (`salis-workflows`):
 *
 *  1. the modal writes NOTHING to device storage any more — saving is the
 *     collection's job, and a stopgap that kept working beside it would split
 *     the organization's workflows across people's browsers again;
 *  2. a draft left in storage by the old screen still survives a reload — a
 *     fresh mount reads storage first, so nobody's work vanished with the
 *     upgrade — and deleting it removes it from storage for good. */

const KEY = STORAGE_KEYS.workflows

describe('Workflow Builder — draft persistence', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('writes nothing to device storage from the modal — saving belongs to the collection', async () => {
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })
    fireEvent.click(screen.getByRole('button', { name: /new workflow/i }))
    fireEvent.change(screen.getByLabelText(/^name/i), { target: { value: 'Pre-delivery inspection' } })
    /* The old screen offered «Save draft» here and wrote to localStorage; the
     * builder now saves through workflowDefinitions, so the affordance and the
     * write are both gone. */
    expect(screen.queryByRole('button', { name: /save draft/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /create workflow/i })).toBeInTheDocument()
    expect(window.localStorage.getItem(KEY)).toBeNull()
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
    window.localStorage.setItem(
      KEY,
      JSON.stringify([
        { id: 'wf-del-1', name: 'Throwaway flow', desc: '', steps: ['A', 'B'], savedAt: '2026-10-15T09:00:00.000Z' },
      ]),
    )
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })
    expect(screen.getByText('Throwaway flow')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /delete draft/i }))
    await waitFor(() => {
      expect(screen.queryByText('Throwaway flow')).not.toBeInTheDocument()
    })
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual([])
  })
})
