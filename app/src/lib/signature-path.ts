/** The app deliberately does not depend on `@salis/contract`. This parser
 * mirrors `signatureSvgPath` in `entities/approval.ts`: only concrete M/L
 * commands with finite coordinates are accepted, and a signature needs at
 * least one non-zero-length line. */
export interface SignatureCommand {
  command: 'M' | 'L'
  x: number
  y: number
}

const COMMAND = /^([ML])\s+(-?(?:\d+(?:\.\d+)?|\.\d+))\s+(-?(?:\d+(?:\.\d+)?|\.\d+))$/

export function parseSignaturePath(path: string): SignatureCommand[] | null {
  const trimmed = path.trim()
  if (!trimmed) return null
  const tokens = trimmed.split(/(?=[ML])/).map((token) => token.trim()).filter(Boolean)
  const commands: SignatureCommand[] = []
  for (const token of tokens) {
    const match = COMMAND.exec(token)
    if (!match) return null
    const x = Number(match[2])
    const y = Number(match[3])
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null
    commands.push({ command: match[1] as 'M' | 'L', x, y })
  }
  return commands.length > 0 && commands[0]?.command === 'M' ? commands : null
}

export function hasSignatureStroke(path: string): boolean {
  const commands = parseSignaturePath(path)
  if (!commands) return false
  let cursor: SignatureCommand | null = null
  let drawn = false
  for (const command of commands) {
    if (command.command === 'M') {
      cursor = command
      continue
    }
    if (!cursor) return false
    if (command.x !== cursor.x || command.y !== cursor.y) drawn = true
    cursor = command
  }
  return drawn
}
