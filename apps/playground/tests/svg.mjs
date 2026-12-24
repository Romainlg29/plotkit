import { writeFile } from 'node:fs/promises'

/** Of all pixels, how many may differ much: the browser's own shapes and glyphs have slightly other edges than the shaders'. */
const MOST_DIFFERENT = 0.004

/** Scenes with every kind of mark, and whether a picture is inside their file: for grids, and what stands in space. */
const CHECKED = new Map([
  ...['line', 'area', 'values', 'bars', 'shapes', 'pie', 'symbols', 'trees', 'flows', 'statistics', 'arrows', 'streamlines', 'trends'].map(name => [
    name,
    false,
  ]),
  ...['heatmap', 'color-bars', 'polar', 'surface', 'space-bars', 'space-scatter'].map(name => [name, true]),
])

/** Draws a scene twice at one size, as an SVG file and as a PNG, and counts the pixels that differ much. */
const compare = async name => {
  const canvas = canvases.get(name)
  const size = { width: 600, height: 400, background: 'white' }
  const svg = toSvg(canvas, size)
  const image = new Image()

  image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  await image.decode()
  const drawings = [image, await createImageBitmap(await canvas.toBlob({ ...size, pixelRatio: 2 }))]
  const sheet = new OffscreenCanvas(1200, 1600)
  const context = sheet.getContext('2d', { willReadFrequently: true })
  const [first, second] = drawings.map((drawing, i) => {
    context.drawImage(drawing, 0, i * 800, 1200, 800)

    return context.getImageData(0, i * 800, 1200, 800).data
  })
  let different = 0

  for (let i = 0; i < first.length; i += 4) {
    if (Math.max(...[0, 1, 2].map(channel => Math.abs(first[i + channel] - second[i + channel]))) > 100) different++
  }

  const picture = await (await sheet.convertToBlob()).arrayBuffer()

  return {
    svg,
    different: different / (1200 * 800),
    picture: btoa(Array.from(new Uint8Array(picture), byte => String.fromCharCode(byte)).join('')),
  }
}

/** What `toSvg` writes looks like the chart, and only what SVG has no shapes for is a picture in it. */
export const checkSvg = async (page, { check, openScene, results }) => {
  for (const [scene, hasPicture] of CHECKED) {
    await openScene(page, scene, 'webgpu')
    const { svg, different, picture } = await page.evaluate(compare, scene)

    await writeFile(`${results}svg-${scene}.svg`, svg)
    await writeFile(`${results}svg-${scene}.png`, Buffer.from(picture, 'base64'))
    check(different < MOST_DIFFERENT, `${scene}: ${(different * 100).toFixed(2)}% of the SVG looks different`)
    check(svg.includes('<image') === hasPicture, `${scene}: the SVG has ${svg.includes('<image') ? 'a' : 'no'} picture`)
  }
}
