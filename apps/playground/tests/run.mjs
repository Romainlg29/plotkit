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

import { addControlChecks } from './controls.mjs'
import { countColor, readPixels } from './pixels.mjs'
import { RAMP_SCENES, SCENES } from './scenes.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const SWIFTSHADER = ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-features=Vulkan', '--use-vulkan=swiftshader']
const RESULTS = fileURLToPath(new URL('../test-results/', import.meta.url))
const BLUE = [37, 125, 224]
const ORANGE = [244, 114, 48]
/** Both backends run the same shaders: more than this apart, as a mean per channel out of 255, is a bug in one. */
const LARGEST_DIFFERENCE = 1.5

/** ANGLE's remarks on its own speed, which say nothing about the picture. */
const PERFORMANCE_REMARK = /GL Driver Message \(OpenGL, Performance/

const check = (condition, message) => {
  if (!condition) throw new Error(message)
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

checks.set('legend', async page => {
  for (const name of ['legend', 'three-legend']) {
    await page.goto(`/?example=${name}&view=chart`)
    const button = page.locator('button', { hasText: /North|Expected/ })

    await button.waitFor()
    await page.waitForTimeout(400)
    const shown = await page.screenshot({ path: `${RESULTS}${name}.png` })

    await button.hover()
    await page.waitForTimeout(300)
    const faded = await page.screenshot({ path: `${RESULTS}${name}-faded.png` })

    check(!shown.equals(faded), `${name}: pointing at a name changed nothing`)
    await button.click()
    await page.mouse.move(2, 2)
    await page.waitForTimeout(300)
    check((await button.getAttribute('aria-pressed')) === 'false', `${name}: the click did not hide it`)
    await page.screenshot({ path: `${RESULTS}${name}-hidden.png` })
  }
})

/** A picture at another size has more ticks, not larger text, and leaves the page as it was. */
checks.set('image', async page => {
  for (const backend of ['webgpu', 'webgl2']) {
    for (const scene of ['bars', 'space-bars']) {
      await openScene(page, scene, backend)
      const before = await photograph(page, `image-page-${scene}-${backend}`)
      const { width, height, corner, picture } = await page.evaluate(async name => {
        const blob = await canvases.get(name).toBlob({ width: 900, height: 700, pixelRatio: 1.5, background: 'rgb(255 0 255)' })
        const image = await createImageBitmap(blob)
        const context = new OffscreenCanvas(image.width, image.height).getContext('2d')

        context.drawImage(image, 0, 0)

        return {
          width: image.width,
          height: image.height,
          corner: [...context.getImageData(2, 2, 1, 1).data],
          picture: btoa(Array.from(new Uint8Array(await blob.arrayBuffer()), byte => String.fromCharCode(byte)).join('')),
        }
      }, scene)
      const png = Buffer.from(picture, 'base64')

      await writeFile(`${RESULTS}image-${scene}-${backend}.png`, png)
      check(width === 1350 && height === 1050, `${backend}: the image is ${width} by ${height}`)
      check(corner.join() === '255,0,255,255', `${backend}: the background is ${corner}`)
      check(countColor(await readPixels(page, png), BLUE) > 5000, `${backend}: the image has no ${scene}`)
      const after = await photograph(page, `image-page-${scene}-${backend}`)

      check(
        before.every((value, i) => value === after[i]),
        `${backend}: the picture changed the page`,
      )
    }
  }
})

checks.set('orbit', async page => {
  for (const backend of ['webgpu', 'webgl2']) {
    await openScene(page, 'space-bars', backend)
    const box = await page.locator('.chart').boundingBox()
    const middle = [box.x + box.width / 2, box.y + box.height / 2]
    const readOrbit = () =>
      page.evaluate(() => {
        const [plot] = canvases.get('space-bars').plots.keys()
        const { azimuthDegrees, elevationDegrees, zoom, panX } = plot.orbit

        return { azimuthDegrees, elevationDegrees, zoom, panX }
      })

    await page.mouse.move(...middle)
    await page.keyboard.press('ArrowRight')
    check((await readOrbit()).azimuthDegrees === 50, 'the key did not turn the plot')

    await openScene(page, 'space-scatter', backend)
    const readPlot = () =>
      page.evaluate(() => {
        const [plot] = canvases.get('space-scatter').plots.keys()

        return { azimuth: plot.orbit.azimuthDegrees, zoom: plot.orbit.zoom, isActive: plot.cursor.active, z: plot.cursor.z, index: plot.hit?.index }
      })
    const left = [box.x + box.width * 0.3, middle[1]]

    await page.mouse.move(...left)
    await page.waitForTimeout(150)
    const pointed = await readPlot()

    check(pointed.isActive && Number.isFinite(pointed.z) && pointed.index >= 0, `no point is found: ${JSON.stringify(pointed)}`)
    await page.mouse.down()
    await page.mouse.move(left[0] - 50, left[1], { steps: 3 })
    check((await readPlot()).azimuth === 50, 'a drag did not turn the plot')
    await page.mouse.up()
    await page.mouse.wheel(0, -500)
    await page.waitForTimeout(150)
    check((await readPlot()).zoom > 1.2, 'the wheel did not zoom the plot')
    await photograph(page, `orbit-${backend}`)
    await page.mouse.dblclick(...left)
    check((await readPlot()).azimuth === 30 && (await readPlot()).zoom === 1, 'a double click did not reset the plot')
  }
})

/** A flat canvas that is given a 3D plot moves to a device with a depth buffer, and draws both. */
checks.set('adds-depth', async page => {
  for (const backend of ['webgpu', 'webgl2']) {
    await openScene(page, 'space-scatter', backend)
    await page.evaluate(async () => {
      const canvas = canvases.get('space-scatter')
      const [space] = canvas.plots.keys()

      canvas.remove(space)
      await new Promise(resolve => {
        setTimeout(resolve, 300)
      })
      canvas.add(space)
    })
    await page.waitForTimeout(400)
    const pixels = await photograph(page, `adds-depth-${backend}`)

    check(countColor(pixels, ORANGE) > 500, `${backend}: the flat plot is missing`)
    check(countColor(pixels, BLUE) > 100, `${backend}: the 3D plot is missing`)
  }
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

checks.set('animation', async page => {
  await openScene(page, 'line', 'webgpu')
  const readCounts = () => page.evaluate(() => ({ ...globalThis.counts }))

  await page.evaluate(() => {
    const [canvas] = canvases.values()
    const { render } = canvas
    const [plot] = canvas.plots.keys()

    globalThis.counts = { calls: 0, renders: 0 }
    canvas.render = function () {
      counts.renders++
      render.call(this)
    }
    globalThis.stop = canvas.onFrame(seconds => {
      counts.calls++
      plot.x.setRange(seconds, 500 + seconds)
    })
  })
  await page.waitForTimeout(500)
  const { calls, renders } = await readCounts()

  check(calls > 3 && Math.abs(calls - renders) <= 1, `expected one picture for each call, got ${renders} for ${calls}`)
  // Far below the page: out of view
  await page.locator('.chart').evaluate(chart => (chart.style.marginTop = '4000px'))
  await page.waitForTimeout(300)
  const hidden = await readCounts()

  await page.waitForTimeout(300)
  check((await readCounts()).calls === hidden.calls, 'the callback runs while the canvas is off screen')
  await page.locator('.chart').evaluate(chart => (chart.style.marginTop = '0'))
  await page.waitForTimeout(300)
  check((await readCounts()).calls > hidden.calls, 'the callback did not start again')
  await page.evaluate(() => stop())
  const stopped = await readCounts()

  await page.waitForTimeout(300)
  check((await readCounts()).calls === stopped.calls, 'the callback runs after it was stopped')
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

addControlChecks(checks, { check, photograph })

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
for (const name of [
  'live-signal',
  'live-million&points=50000&rate=50000',
  'spectrogram',
  'live-surface',
  'million-3d&points=20000',
  'scene',
  'live-scene',
  'line-3d',
  'candlesticks',
  'business-time',
  'through-zero',
  'three-keys',
  'save-image',
]) {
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
  for (const link of links.filter(name => !/million/.test(name))) {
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

  const page = await browser.newPage({ baseURL: server.resolvedUrls.local[0], viewport: { width: 640, height: 420 }, colorScheme: 'light' })
  const errors = []

  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type()) && !PERFORMANCE_REMARK.test(message.text())) errors.push(message.text())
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
