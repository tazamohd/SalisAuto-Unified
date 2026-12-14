/** Types shared by the feature-screen shell.
 *
 *  `Stat` lives here rather than in `FeatureScreen.tsx` because the feature
 *  definitions describe screens as data and only need the type. Keeping it in
 *  a component-free module lets a data-only reader (a script, a test) load the
 *  definitions without pulling in JSX or the DOM.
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
