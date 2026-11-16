/** One screen from the design handoff, with its route and source files. */
export interface ScreenDef {
  /** Component key, e.g. `JobCards` or `CallCenter.Logs`. */
  key: string;
  /** App route from handoff/SCREEN_MAP.md. */
  route: string;
  /** Desktop `.dc.html` source, if the design has one. */
  desktop: string | null;
  /** Mobile `.dc.html` source, if the design has one. */
  mobile: string | null;
  /** One-line purpose from SCREEN_MAP.md. */
  purpose: string;
  /** SCREEN_MAP.md section heading, used to group the screen index. */
  section: string;
}
