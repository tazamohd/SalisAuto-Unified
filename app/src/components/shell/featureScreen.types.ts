/** Types shared by the feature-screen shell.
 *
 *  `Stat` lives here rather than in `FeatureScreen.tsx` because the feature
 *  definitions describe screens as data, and `app/src/data/feature-rows.ts`
 *  derives seed rows from those definitions. `server/scripts/seed.ts` imports
 *  that data module, so anything it can reach transitively is compiled by the
 *  server's `tsc` too — which has no JSX and no DOM lib, and should not need
 *  them to seed a database. Keeping the type in a component-free module keeps
 *  the data layer free of a dependency on React.
 *
 *  `FeatureScreen.tsx` re-exports `Stat`, so every existing
 *  `import { type Stat } from '@/components/shell/FeatureScreen'` keeps working.
 */

export interface Stat {
  label: string
  value: string | number
  /** Small line under the value, e.g. "Requires attention". */
  caption?: string
  /** Draws attention without colour: the lead card is gradient-filled. */
  highlight?: boolean
  /** Orange for anything needing action. Blue is the neutral/positive tone —
   *  the palette has no green or red (README §7). */
  tone?: 'warning' | 'info'
  icon?: string
}
