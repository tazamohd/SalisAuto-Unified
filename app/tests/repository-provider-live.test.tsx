import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import type { Repository } from '@/data/repository'

const { liveRepository } = vi.hoisted(() => ({ liveRepository: { source: 'live' } }))

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  repository: liveRepository,
}))

const { RepositoryProvider, useRepository } = await import('@/providers/RepositoryProvider')
const { mockRepository } = await import('@/data/repository')

describe('RepositoryProvider live selection', () => {
  it('supplies the selected live repository on the first render, never fixtures', () => {
    const observed: Repository[] = []
    function Probe() {
      observed.push(useRepository())
      return null
    }

    render(
      <RepositoryProvider>
        <Probe />
      </RepositoryProvider>,
    )

    expect(observed[0]).toBe(liveRepository)
    expect(observed[0]).not.toBe(mockRepository)
  })
})
