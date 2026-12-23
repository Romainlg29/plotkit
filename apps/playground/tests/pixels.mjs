/** The pixels of a screenshot, decoded by the browser that took it. */
export const readPixels = async (page, png) => {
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

/** How many pixels are close to a colour. */
export const countColor = (pixels, [red, green, blue]) => {
  let count = 0

  for (let i = 0; i < pixels.length; i += 4) {
    if (Math.abs(pixels[i] - red) + Math.abs(pixels[i + 1] - green) + Math.abs(pixels[i + 2] - blue) < 24) count++
  }

  return count
}
