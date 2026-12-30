#!/usr/bin/env node
/** Generates the iOS and Android launcher icons and splash screens from the
 *  brand logo, `public/assets/logo-reversed-white.svg` (the vector artwork with
 *  the white wordmark, made for dark plates) on the `--salis-navy` plate.
 *
 *  Run by hand when the logo changes; the output is committed, like the PWA set
 *  `build-icons.mjs` makes. `npm run check-native` holds what it can.
 *
 *      node scripts/build-native-icons.mjs
 *      CHROMIUM_PATH=/path/to/chromium node scripts/build-native-icons.mjs
 *
 *  Sizes are the ones the Capacitor projects already carry: every file written
 *  here replaces a file of the same name and pixel size. The 1024 iOS icon and
 *  the Play Store icon are opaque — App Store Connect refuses an alpha channel. */
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = join(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = join(APP, 'public/assets/logo-reversed-white.svg')
const RES = 'android/app/src/main/res'
const ASSETS = 'ios/App/App/Assets.xcassets'

const navy = readFileSync(join(APP, 'src/styles/tokens/colors.css'), 'utf8')
  .match(/--salis-navy:\s*(#[0-9A-Fa-f]{6})/)?.[1]
if (!navy) throw new Error('--salis-navy not found in src/styles/tokens/colors.css')

const dataUrl = `data:image/svg+xml;base64,${readFileSync(SOURCE).toString('base64')}`

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
const page = await browser.newPage()

/** The artwork's extent inside the SVG's 500×500 canvas, by alpha. */
const box = await page.evaluate(async (src) => {
  const img = new Image()
  img.src = src
  await img.decode()
  const side = 1000
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0, side, side)
  const { data } = ctx.getImageData(0, 0, side, side)
  let [minX, minY, maxX, maxY] = [side, side, -1, -1]
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      if (data[(y * side + x) * 4 + 3] <= 8) continue
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
  }
  // As fractions of the canvas.
  return { x: minX / side, y: minY / side, w: (maxX - minX + 1) / side, h: (maxY - minY + 1) / side }
}, dataUrl)

/** One PNG. `art` is the artwork's width in pixels, centred. `plate` is
 *  `square` (opaque), `round` (a navy disc on transparency) or `none`. */
async function render(file, width, height, art, plate = 'square') {
  const canvas = art / box.w // drawn size of the whole SVG canvas
  const left = (width - art) / 2 - box.x * canvas
  const top = (height - box.h * canvas) / 2 - box.y * canvas
  await page.setViewportSize({ width, height })
  await page.setContent(
    `<style>
       html,body{margin:0;background:transparent}
       #plate{position:relative;width:${width}px;height:${height}px;overflow:hidden;
         background:${plate === 'none' ? 'transparent' : navy};
         border-radius:${plate === 'round' ? '50%' : '0'}}
       img{position:absolute;left:${left}px;top:${top}px;width:${canvas}px;height:${canvas}px}
     </style><div id="plate"><img src="${dataUrl}" alt=""></div>`
  )
  await page.locator('img').evaluate((img) => img.decode())
  const png = await page.screenshot({ type: 'png', omitBackground: plate !== 'square' })
  mkdirSync(dirname(join(APP, file)), { recursive: true })
  writeFileSync(join(APP, file), png)
}

// iOS: one 1024 icon (the system rounds the corners), and the launch image,
// which `scaleAspectFill` crops to the middle of on every screen.
await render(`${ASSETS}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, 1024, 1024 * 0.82)
for (const name of ['splash-2732x2732', 'splash-2732x2732-1', 'splash-2732x2732-2']) {
  await render(`${ASSETS}/Splash.imageset/${name}.png`, 2732, 2732, 900)
}

// Android launcher icons.
for (const [density, scale] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  const legacy = 48 * scale
  const adaptive = 108 * scale
  await render(`${RES}/mipmap-${density}/ic_launcher.png`, legacy, legacy, legacy * 0.86)
  await render(`${RES}/mipmap-${density}/ic_launcher_round.png`, legacy, legacy, legacy * 0.76, 'round')
  // A launcher may mask to the centred 66dp circle of the 108dp layer, so the
  // artwork's diagonal — not its width — has to fit inside it.
  const art = (66 * scale * box.w) / Math.hypot(box.w, box.h)
  await render(`${RES}/mipmap-${density}/ic_launcher_foreground.png`, adaptive, adaptive, art, 'none')
}

// Android splash screens, at the sizes the project carries.
const SPLASHES = {
  drawable: [480, 320],
  'drawable-land-mdpi': [480, 320],
  'drawable-land-hdpi': [800, 480],
  'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960],
  'drawable-land-xxxhdpi': [1920, 1280],
  'drawable-port-mdpi': [320, 480],
  'drawable-port-hdpi': [480, 800],
  'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600],
  'drawable-port-xxxhdpi': [1280, 1920],
}
for (const [dir, [width, height]] of Object.entries(SPLASHES)) {
  await render(`${RES}/${dir}/splash.png`, width, height, Math.min(width, height) * 0.62)
}

// The Play Console's store icon (uploaded by hand).
await render('store/play-icon-512.png', 512, 512, 512 * 0.82)

await browser.close()
console.log(`build-native-icons: OK — artwork on ${navy}; commit the PNGs`)
