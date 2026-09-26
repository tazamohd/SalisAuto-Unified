import { setupServer } from 'msw/node'
import { handlers } from './handlers'

/** The shared MSW server for the live-build integration suite.
 *
 *  Each test file starts/stops this itself (rather than a global setup file)
 *  so `onUnhandledRequest: 'error'` fails loudly and locally when a screen
 *  under test reaches an endpoint no handler here expects — the same
 *  discipline the repository seam already applies to its own transport
 *  assertions. */
export const server = setupServer(...handlers)
