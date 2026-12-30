import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { createRepository, repository, type Repository } from '@/data/repository'

/**
 * The seam between screens and their data source, wired into the React tree.
 *
 * The provider starts on `repository` — the backend `active.ts` chose at module
 * load, the HTTP client when `VITE_API_URL` is set and the deferred fixture
 * handle when it is not. Both are usable from the first render, so no screen
 * waits and no empty state flashes on page load.
 *
 * It used to start on `mockRepository` and upgrade to whatever
 * `createRepository()` returned, which under HTTP meant one paint of fixture
 * rows as a placeholder. That is gone: it put the whole fixture backend, and
 * through it `data/generated/tables.ts`, in the entry chunk of every build —
 * 31.9 kB that a live build then never read. The fixtures now arrive in their
 * own async chunk on the first collection call (`data/repository/deferred-fixtures.ts`),
 * and a live build paints real rows rather than demo ones.
 *
 * The `createRepository()` round trip stays because that function is async by
 * contract: it is the seam a backend that has to be *built* asynchronously
 * would arrive through. Against both of today's backends it resolves to the
 * value already in state, so the reference check below leaves the tree alone.
 */

const RepositoryContext = createContext<Repository>(repository)

export function RepositoryProvider({
  children,
  initial,
}: {
  children: ReactNode
  /** Test seam: skip the async setup and provide a repository directly. */
  initial?: Repository
}) {
  const [repo, setRepo] = useState<Repository>(initial ?? repository)

  useEffect(() => {
    if (initial) return
    let cancelled = false
    createRepository().then((next) => {
      if (!cancelled && next !== repository) setRepo(next)
    })
    return () => {
      cancelled = true
    }
  }, [initial])

  return <RepositoryContext.Provider value={repo}>{children}</RepositoryContext.Provider>
}

/** Read the repository from context. */
export function useRepository(): Repository {
  return useContext(RepositoryContext)
}
