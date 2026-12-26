import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TechnicianProfile } from '@/screens/hr/TechnicianProfile'
import { RepositoryError, repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import type { Language, RoleId } from '@/data/types'
import { renderWithProviders } from '../helpers/render'
import { technicianOverviewFixture } from '../helpers/technician-profile'

/** BOARD-050: a technician's skills with levels, and the workshop's target. */

const live = vi.hoisted(() => ({ skills: null as null | { save: ReturnType<typeof vi.fn> }, board: null as unknown }))

vi.mock('@/data/repository/apis-technician-skills', () => ({
  get technicianSkillsApi() {
    return live.skills
  },
}))
vi.mock('@/data/repository/apis-technician-kpis', () => ({
  get technicianKpiApi() {
    return live.board
  },
}))
vi.mock('@/screens/hr/certifications-api', () => ({
  useTechnicianCertificates: () => ({ data: { linked: true, rows: [] }, error: null, isSuccess: true, isLoading: false, isError: false }),
}))

const NAME = 'Skilled Tech'
seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).technicians, [
  {
    name: NAME,
    specialty: 'Brakes',
    skills: [
      { name: 'Brakes', nameAr: 'فرامل', level: null },
      { name: 'Hybrid batteries', nameAr: 'بطاريات هجينة', level: 2 },
    ],
  },
])

beforeEach(() => {
  live.skills = { save: vi.fn().mockResolvedValue({}) }
  live.board = null
})

const open = (role: RoleId = 'manager', language: Language = 'en') =>
  renderWithProviders(<TechnicianProfile techRef={NAME} />, { role, language })

async function edit() {
  const user = userEvent.setup()
  open()
  await user.click(await screen.findByRole('button', { name: 'Edit skills' }))
  return { user, dialog: within(await screen.findByRole('dialog')) }
}

describe('technician skills', () => {
  it('lists each skill once, with its level when it was assessed', async () => {
    open()
    const list = await screen.findByRole('list', { name: 'Skills' })
    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Brakes', 'Hybrid batteries L2Level 2'])
  })

  it('reads the Arabic names in Arabic', async () => {
    open('manager', 'ar')
    expect(await screen.findByText('بطاريات هجينة')).toBeInTheDocument()
  })

  it('saves the whole list on the version that was opened', async () => {
    /* A seeded fixture row is on version 1. */
    const { user, dialog } = await edit()
    expect(dialog.getByRole('button', { name: 'Save skills' })).toBeDisabled()
    await user.selectOptions(dialog.getAllByLabelText('Level')[0]!, '3')
    await user.click(dialog.getByRole('button', { name: 'Remove: Hybrid batteries' }))
    await user.click(dialog.getByRole('button', { name: 'Add skill' }))
    await user.type(dialog.getAllByLabelText('Name')[1]!, ' Suspension ')
    /* A row left empty is not a skill. */
    await user.click(dialog.getByRole('button', { name: 'Add skill' }))
    await user.click(dialog.getByRole('button', { name: 'Save skills' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(live.skills!.save).toHaveBeenCalledWith(expect.any(String), {
      expectedVersion: 1,
      skills: [
        { name: 'Brakes', nameAr: 'فرامل', level: 3 },
        { name: 'Suspension', nameAr: null, level: null },
      ],
    })
  })

  it('sends nothing while a skill is named twice, and marks the second', async () => {
    const { user, dialog } = await edit()
    await user.click(dialog.getByRole('button', { name: 'Add skill' }))
    await user.type(dialog.getAllByLabelText('Name')[2]!, 'brakes')
    await user.click(dialog.getByRole('button', { name: 'Save skills' }))
    expect(dialog.getAllByLabelText('Name')[2]).toHaveAccessibleDescription('This skill is already on the list.')
    expect(dialog.getAllByLabelText('Name')[2]).toHaveFocus()
    expect(live.skills!.save).not.toHaveBeenCalled()
  })

  it('keeps the draft and says why when the save is refused', async () => {
    live.skills!.save.mockRejectedValue(new RepositoryError('version_conflict', 'This technician was changed since you opened them. Reload and try again.', 409))
    const { user, dialog } = await edit()
    await user.type(dialog.getAllByLabelText('Name')[0]!, ' and discs')
    await user.click(dialog.getByRole('button', { name: 'Save skills' }))
    expect(await dialog.findByText(/was changed since you opened them/)).toBeInTheDocument()
    expect(dialog.getAllByLabelText('Name')[0]).toHaveValue('Brakes and discs')
  })

  it('offers no editing to a role that may only read technicians, or without a server', async () => {
    const reader = open('advisor')
    await screen.findByRole('list', { name: 'Skills' })
    expect(screen.queryByRole('button', { name: 'Edit skills' })).not.toBeInTheDocument()
    reader.unmount()
    live.skills = null
    open()
    await screen.findByRole('list', { name: 'Skills' })
    expect(screen.queryByRole('button', { name: 'Edit skills' })).not.toBeInTheDocument()
  })
})

describe('efficiency target', () => {
  const tile = async () => within(await screen.findByRole('group', { name: 'Efficiency' }))

  it('is drawn under the figure when the workshop set one, and not otherwise', async () => {
    live.board = { board: async () => technicianOverviewFixture({ efficiencyTargetPct: 85 }), series: async () => null }
    const first = open()
    expect((await tile()).getByText(/^Target 85% · Billed ÷ clocked/)).toBeInTheDocument()
    first.unmount()
    live.board = { board: async () => technicianOverviewFixture(), series: async () => null }
    open()
    expect((await tile()).queryByText(/Target/)).not.toBeInTheDocument()
  })
})
