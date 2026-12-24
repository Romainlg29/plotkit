/** The checks of plots lined up on one canvas. */
export const addGridChecks = (checks, { check, photograph, results }) => {
  for (const name of ['small-multiples', 'three-small-multiples', 'candlesticks']) {
    /** The first frame is the last: shared axes and margins settle before anything shows. Zooming one plot moves another. */
    checks.set(`grid-${name}`, async page => {
      await page.goto(`/?example=${name}&view=chart`)
      await page.waitForTimeout(1500)
      const box = await page.locator('canvas').boundingBox()
      const farCorner = { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width / 2, height: box.height / 2 }
      const before = await page.screenshot({ clip: farCorner })

      await photograph(page, name)
      await page.waitForTimeout(300)
      check(before.equals(await page.screenshot({ clip: farCorner })), 'the plots still move')
      await page.mouse.move(box.x + box.width / 5, box.y + box.height / 5)
      await page.mouse.wheel(0, -400)
      await page.waitForTimeout(400)
      check(!before.equals(await page.screenshot({ clip: farCorner })), 'zooming one plot does not move the others')
      await page.screenshot({ path: `${results}${name}-zoomed.png` })
    })
  }
}
