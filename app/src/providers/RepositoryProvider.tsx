import { createContext, useContext, type ReactNode } from 'react'
import { repository, type Repository } from '@/data/repository'

/**
 * The seam between screens and their data source, wired into the React tree.
 *
 * The backend is selected synchronously when the repository module loads. A
 * live build therefore never renders through the fixture repository, even for
 * its first paint; the no-API development build intentionally uses fixtures.
 */
const RepositoryContext = createContext<Repository>(repository)

export function RepositoryProvider({
  children,
  initial,
}: {
  children: ReactNode
  /** Test seam: provide a repository directly. */
  initial?: Repository
}) {
  return <RepositoryContext.Provider value={initial ?? repository}>{children}</RepositoryContext.Provider>
}

/** Read the repository from context. */
export function useRepository(): Repository {
  return useContext(RepositoryContext)
}
