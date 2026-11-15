import { hasSignatureStroke, parseSignaturePath } from './signature-path'

function inkColor(): string {
  const root = getComputedStyle(document.documentElement)
  return root.getPropertyValue('--salis-blue').trim() || getComputedStyle(document.body).color
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  if (typeof canvas.toBlob !== 'function') return Promise.resolve(null)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

/** Rasterise only at the upload boundary. The path stays the authoritative
 * drawn artifact while it is being edited; fitting its bounds to the PNG keeps
 * a drawing intact across pointer input sizes and device pixel ratios. */
export function drawnSignaturePng(path: string): Promise<Blob | null> {
  if (!hasSignatureStroke(path)) return Promise.resolve(null)
  const commands = parseSignaturePath(path)
  if (!commands) return Promise.resolve(null)
  const canvas = document.createElement('canvas')
  canvas.width = 800
  canvas.height = 220
  const context = canvas.getContext('2d')
  if (!context) return Promise.resolve(null)

  const xs = commands.map((command) => command.x)
  const ys = commands.map((command) => command.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const margin = 20
  const scale = Math.min(
    (canvas.width - margin * 2) / Math.max(1, maxX - minX),
    (canvas.height - margin * 2) / Math.max(1, maxY - minY),
  )
  const offsetX = (canvas.width - (maxX - minX) * scale) / 2
  const offsetY = (canvas.height - (maxY - minY) * scale) / 2

  context.strokeStyle = inkColor()
  context.lineWidth = 3
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.beginPath()
  for (const command of commands) {
    const x = offsetX + (command.x - minX) * scale
    const y = offsetY + (command.y - minY) * scale
    if (command.command === 'M') context.moveTo(x, y)
    else context.lineTo(x, y)
  }
  context.stroke()
  return toBlob(canvas)
}

function drawTypedName(canvas: HTMLCanvasElement, name: string): boolean {
  const context = canvas.getContext('2d')
  if (!context) return false
  canvas.width = 800
  canvas.height = 220
  context.fillStyle = inkColor()
  context.font = '600 56px "Brush Script MT", cursive'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.direction = document.dir === 'rtl' ? 'rtl' : 'ltr'
  context.fillText(name.trim(), canvas.width / 2, canvas.height / 2, canvas.width - 40)
  return true
}

export function typedSignaturePng(name: string): Promise<Blob | null> {
  if (!name.trim()) return Promise.resolve(null)
  const canvas = document.createElement('canvas')
  return drawTypedName(canvas, name) ? toBlob(canvas) : Promise.resolve(null)
}

export function typedSignatureDataUrl(name: string): string {
  if (!name.trim()) return ''
  const canvas = document.createElement('canvas')
  if (!drawTypedName(canvas, name) || typeof canvas.toDataURL !== 'function') return ''
  try {
    return canvas.toDataURL('image/png')
  } catch {
    return ''
  }
}
