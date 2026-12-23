/**
 * Draws the playground in Chromium and checks what is on screen, on WebGPU and on WebGL2:
 *   xvfb-run -a node apps/playground/tests/run.mjs [name…]
 * With names, runs the checks whose name holds one of them. Pictures go to `test-results/`. The browser has to be headed: a
 * headless one has no WebGPU device. Without a GPU it draws on the CPU, so never read a frame rate from it.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import { createServer } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright')
const SWIFTSHADER = ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-features=Vulkan', '--use-vulkan=swiftshader']
const RESULTS = fileURLToPath(new URL('../test-results/', import.meta.url))
const BLUE = [37, 125, 224]
const ORANGE = [244, 114, 48]
const SCENES = [
  'line',
  'area',
  'scatter',
  'bars',
  'heatmap',
  'polar',
  'shapes',
  'custom',
  'shared',
  'curves',
  'stacked',
  'across',
  'pie',
  'rose',
  'statistics',
  'candles',
  'contours',
  'symbols',
]
/** Scenes whose colours are a ramp's. */
const RAMP_SCENES = new Set(['heatmap', 'contours'])
/** Both backends run the same shaders: more than this apart, as a mean per channel out of 255, is a bug in one. */
const LARGEST_DIFFERENCE = 1.5

const check = (condition, message) => {
  if (!condition) throw new Error(message)
}

/** The pixels of a screenshot, decoded by the browser that took it. */
const readPixels = async (page, png) => {
  const base64 = await page.evaluate(
    async source => {
      const image = await createImageBitmap(await (await fetch(source)).blob())
      const canvas = new OffscreenCanvas(image.width, image.height)
      const context = canvas.getContext('2d')

      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(0, 0, image.width, image.height)
      let text = ''

      for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192))

      return btoa(text)
    },
    `data:image/png;base64,${png.toString('base64')}`,
  )

  return Buffer.from(base64, 'base64')
}

const countColor = (pixels, [red, green, blue]) => {
  let count = 0

  for (let i = 0; i < pixels.length; i += 4) {
    if (Math.abs(pixels[i] - red) + Math.abs(pixels[i + 1] - green) + Math.abs(pixels[i + 2] - blue) < 24) count++
  }

  return count
}

const pictures = new Map()

const openScene = async (page, name, backend) => {
  await page.goto(`/vanilla.html?scene=${name}&backend=${backend}`)
  await page.waitForFunction(scene => globalThis.canvases?.get(scene)?.backend, name)
  // The first frame compiles the pipelines
  await page.waitForTimeout(400)
  check((await page.evaluate(scene => canvases.get(scene).backend, name)) === backend, `${name}: not drawn with ${backend}`)
}

const photograph = async (page, name) => {
  const png = await page.locator('.chart').first().screenshot()

  await writeFile(`${RESULTS}${name}.png`, png)

  return readPixels(page, png)
}

const readView = page =>
  page.evaluate(() => [...canvases.values()][0].plots.keys().next().value.x).then(({ startPosition, endPosition }) => [startPosition, endPosition])

const checks = new Map()

for (const name of SCENES) {
  checks.set(`draws-${name}`, async page => {
    for (const backend of ['webgpu', 'webgl2']) {
      await openScene(page, name, backend)
      pictures.set(`${name}-${backend}`, await photograph(page, `${name}-${backend}`))
    }

    const first = pictures.get(`${name}-webgpu`)
    const second = pictures.get(`${name}-webgl2`)
    let difference = 0

    for (let i = 0; i < first.length; i++) difference += Math.abs(first[i] - second[i])

    difference /= first.length
    check(difference < LARGEST_DIFFERENCE, `${name}: WebGPU and WebGL2 differ by ${difference.toFixed(2)}`)
    if (!RAMP_SCENES.has(name)) check(countColor(first, BLUE) > 100, `${name}: hardly any blue`)
  })
}

checks.set('gestures', async page => {
  await openScene(page, 'line', 'webgpu')
  const box = await page.locator('.chart').boundingBox()
  const middle = [box.x + box.width / 2, box.y + box.height / 2]

  await page.mouse.move(...middle)
  await page.mouse.wheel(0, -1000)
  await page.waitForTimeout(100)
  const zoomed = await readView(page)

  check(zoomed[1] - zoomed[0] < 400, `the wheel did not zoom: ${zoomed}`)
  await page.mouse.down()
  await page.mouse.move(middle[0] + 60, middle[1], { steps: 3 })
  await page.mouse.up()
  const panned = await readView(page)

  check(panned[0] < zoomed[0] && Math.abs(panned[1] - panned[0] - (zoomed[1] - zoomed[0])) < 1e-6, `a drag did not pan: ${zoomed} to ${panned}`)
  await page.mouse.dblclick(...middle)
  check((await readView(page)).join() === '0,1000', 'a double-click did not reset')
})

checks.set('keys', async page => {
  await openScene(page, 'keys', 'webgpu')
  const box = await page.locator('.chart').boundingBox()
  const middle = [box.x + box.width / 2, box.y + box.height / 2]
  const readSpan = async () => {
    const [start, end] = await readView(page)

    return end - start
  }

  await page.mouse.move(...middle)
  await page.mouse.wheel(0, -500)
  await page.waitForTimeout(100)
  check((await readSpan()) === 6, 'the wheel zoomed without its key')
  await page.keyboard.down('z')
  await page.mouse.wheel(0, -500)
  await page.waitForTimeout(100)
  await page.keyboard.up('z')
  const zoomed = await readSpan()

  check(zoomed < 4, `the wheel did not zoom with its key held: ${zoomed}`)
  await page.keyboard.press('i')
  check((await readSpan()) < zoomed, 'the key did not zoom')
  await page.keyboard.press('r')
  check((await readSpan()) === 6, 'the key did not reset')
  await page.keyboard.down('Shift')
  await page.mouse.down()
  await page.mouse.move(middle[0] + 120, middle[1] + 60, { steps: 4 })
  await page.waitForTimeout(150)
  // A screenshot would take the pointer away from the drag
  const picture = await page.evaluate(async () => {
    const bytes = new Uint8Array(await (await [...canvases.values()][0].toBlob()).arrayBuffer())

    return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
  })

  await writeFile(`${RESULTS}keys-box.png`, Buffer.from(picture, 'base64'))
  await page.mouse.up()
  await page.keyboard.up('Shift')
  check((await readSpan()) < 3, 'the box did not zoom')
})

checks.set('idle', async page => {
  await openScene(page, 'line', 'webgpu')
  const frames = await page.evaluate(async () => {
    const [canvas] = canvases.values()
    const { render } = canvas
    let count = 0

    canvas.render = function () {
      count++
      render.call(this)
    }
    await new Promise(resolve => {
      setTimeout(resolve, 500)
    })
    const idle = count

    for (let i = 0; i < 50; i++) canvas.invalidate()

    await new Promise(resolve => {
      setTimeout(resolve, 200)
    })

    return [idle, count - idle]
  })

  check(frames.join() === '0,1', `expected no frame at rest and one for 50 changes, got ${frames}`)
})

checks.set('react-linked', async page => {
  await page.goto('/?example=linked&view=chart')
  await page.waitForTimeout(1200)
  const box = await page.locator('.chart').first().boundingBox()

  await page.mouse.move(box.x + 200, box.y + 60)
  await page.waitForTimeout(200)
  check((await page.locator('.tooltip:visible').count()) === 1, 'one tooltip shows, on the chart under the pointer')
  check(/kW/.test(await page.locator('.tooltip:visible').innerText()), 'the tooltip has no value')
  const pixels = await photograph(page, 'react-linked')

  check(countColor(pixels, BLUE) > 300 && countColor(pixels, ORANGE) > 300, 'a chart is missing')
})

checks.set('react-drag', async page => {
  await page.goto('/?example=drag-limit&view=chart')
  await page.waitForTimeout(1200)
  const readRule = async () => {
    const pixels = await photograph(page, 'react-drag')
    const width = pixels.length / 4 / 280
    const rows = Array.from({ length: 280 }, (_value, row) => countColor(pixels.subarray(row * width * 4, (row + 1) * width * 4), ORANGE))

    return rows.indexOf(Math.max(...rows))
  }
  const box = await page.locator('.chart').boundingBox()
  const before = await readRule()

  await page.mouse.move(box.x + 300, box.y + before)
  await page.mouse.down()
  await page.mouse.move(box.x + 300, box.y + before + 50, { steps: 4 })
  await page.mouse.up()
  await page.mouse.move(0, 0)
  await page.waitForTimeout(200)
  const after = await readRule()

  check(Math.abs(after - before - 50) <= 2, `the limit moved ${after - before} pixels, not 50`)
})

checks.set('stream', async page => {
  for (const backend of ['webgpu', 'webgl2']) {
    await openScene(page, 'stream', backend)
    await page.waitForFunction(() => [...canvases.get('stream').plots.keys()][0].children.length === 2)
    await page.waitForTimeout(400)
    const pixels = await photograph(page, `stream-${backend}`)

    check(countColor(pixels, ORANGE) > 1000, `${backend}: the last samples are missing`)
    check(countColor(pixels, BLUE) === 0, `${backend}: the stream shows ${countColor(pixels, BLUE)} pixels of samples it forgot or misplaced`)
    // Without the cover, the stream itself
    await page.evaluate(() => {
      const [plot] = canvases.get('stream').plots.keys()

      plot.remove(plot.children[1])
    })
    await page.waitForTimeout(200)
    const uncovered = countColor(await photograph(page, `stream-${backend}-uncovered`), BLUE)

    check(uncovered > 1000, `${backend}: the stream drew only ${uncovered} pixels`)
  }
})

// A software rasteriser cannot keep up with the full million
for (const name of ['live-signal', 'live-million&points=50000&rate=50000', 'spectrogram', 'scene', 'candlesticks', 'three-keys']) {
  const [example] = name.split('&')

  checks.set(`react-${example}`, async page => {
    await page.goto(`/?example=${name}&view=chart`)
    await page.waitForTimeout(2000)
    const pixels = await photograph(page, `react-${example}`)
    const colors = new Set()

    for (let i = 0; i < pixels.length; i += 4) colors.add((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2])

    check(colors.size > 60, `only ${colors.size} colours: nothing was drawn`)
  })
}

checks.set('playground', async page => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.locator('.card canvas').first().waitFor()
  await page.getByRole('link', { name: 'Curves', exact: true }).click()
  const editor = page.getByLabel('The code of the example')

  await editor.waitFor()
  const readLabel = () => page.locator('.stage canvas').getAttribute('aria-label')
  const replaceCode = async code => {
    await editor.click()
    await page.keyboard.press('Control+a')
    await page.evaluate(text => navigator.clipboard.writeText(text), code)
    await page.keyboard.press('Control+v')
    await page.waitForTimeout(1200)
  }
  const code = `import { Chart, Line } from '@plotkit/react'
export default function Example() { return <Chart label="Mine"><Line data={[1, 2]} /></Chart> }`

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await replaceCode(code)
  check((await readLabel()) === 'Mine', 'the chart does not follow its code')
  await replaceCode(`${code} }`)
  check(await page.getByRole('alert').isVisible(), 'a mistake is not shown')
  check((await readLabel()) === 'Mine', 'a mistake took the last chart away')
  await replaceCode(code)
  await page.getByRole('button', { name: 'Copy link' }).click()
  await page.getByRole('button', { name: 'Copied' }).waitFor()
  const link = await page.evaluate(() => navigator.clipboard.readText())

  await page.goto('/')
  await page.goto(link)
  await page.getByRole('button', { name: 'Run this code' }).waitFor()
  check((await page.locator('.stage canvas').count()) === 0, 'code from a link ran by itself')
  await page.getByRole('button', { name: 'Run this code' }).click()
  await page.waitForTimeout(1000)
  check((await readLabel()) === 'Mine', 'code from a link did not run')
  await page.getByRole('button', { name: 'Reset' }).click()
  await page.waitForTimeout(500)
  check((await readLabel()) === 'Orders over a week', 'reset did not bring the example back')
})

/** Every example of the playground draws something and logs nothing. */
checks.set('examples', async page => {
  await page.goto('/')
  const links = await page.locator('.card').evaluateAll(cards => cards.map(card => card.getAttribute('href')))

  check(links.length > 20, `only ${links.length} examples`)
  for (const link of links.filter(name => !/live-million/.test(name))) {
    await page.goto(`/${link}&view=chart`)
    await page.locator('canvas').first().waitFor()
    await page.waitForTimeout(500)
    const pixels = await photograph(page, `example-${link.split('=')[1]}`)
    const colors = new Set()

    for (let i = 0; i < pixels.length; i += 4) colors.add((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2])

    check(colors.size > 20, `${link}: nothing was drawn`)
  }
})

const wanted = process.argv.slice(2)
const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { port: 5199 }, logLevel: 'error' })

await mkdir(RESULTS, { recursive: true })
await server.listen()
const browser = await chromium.launch({ headless: false, args: process.env.BROWSER_CHECKS_GPU ? ['--enable-unsafe-webgpu'] : SWIFTSHADER })
let failures = 0

for (const [name, run] of checks) {
  if (wanted.length > 0 && !wanted.some(part => name.includes(part))) continue

  const page = await browser.newPage({ baseURL: 'http://localhost:5199', viewport: { width: 640, height: 420 }, colorScheme: 'light' })
  const errors = []

  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text())
  })
  try {
    await run(page)
    check(errors.length === 0, `the page logged ${errors.join(' | ')}`)
    console.log(`✓ ${name}`)
  } catch (error) {
    failures++
    console.log(`✗ ${name}: ${error.message}`)
  }

  await page.close()
}

await browser.close()
await server.close()
process.exit(failures > 0 ? 1 : 0)
