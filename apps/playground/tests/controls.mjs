import { addGridChecks } from './grids.mjs'

/** The checks of what stands over a chart, or beside it to control it. */
export const addControlChecks = (checks, tools) => {
  const { check, photograph } = tools

  addGridChecks(checks, tools)
  addTransitionCheck(checks, tools)
  checks.set('three-tooltip', async page => {
    await page.goto('/?example=three-tooltip&view=chart')
    await page.waitForTimeout(1200)
    const box = await page.locator('canvas').boundingBox()
    const tooltip = page.locator('.tooltip')

    check(!(await tooltip.isVisible()), 'a tooltip shows without a pointer')
    await page.mouse.move(box.x + 420, box.y + 200)
    await page.waitForTimeout(200)
    const place = await tooltip.boundingBox()

    check(/% at/.test(await tooltip.innerText()), 'the tooltip has no value')
    check(Math.abs(place.x + place.width - (box.x + 408)) < 2, `the tooltip is not beside the pointer: ${JSON.stringify(place)}`)
    const button = page.getByRole('button', { name: 'Zoom on the peak' })
    const before = await button.boundingBox()

    await photograph(page, 'three-tooltip')
    await button.click()
    await page.waitForTimeout(200)
    const after = await button.boundingBox()

    check(after.x - before.x > 100, `the button did not follow its value: ${before.x} to ${after.x}`)
  })

  for (const name of ['range-slider', 'three-range-slider']) {
    checks.set(name, async page => {
      await page.goto(`/?example=${name}&view=chart`)
      await page.waitForTimeout(1500)
      const box = await page.locator('canvas').last().boundingBox()
      const y = box.y + box.height / 2
      const readPicture = () => page.locator('canvas').first().screenshot()
      const before = await readPicture()
      const right = box.x + box.width - 18

      // From the end of the data, or into the range
      await page.mouse.move(right, y)
      await page.mouse.down()
      await page.mouse.move(right - 250, y, { steps: 4 })
      await page.mouse.up()
      await page.waitForTimeout(300)
      check(!before.equals(await readPicture()), 'the slider did not move the other chart')
      await photograph(page, name)
    })
  }
}

const addTransitionCheck = (checks, { check, photograph, results }) => {
  /** A change moves the picture over some frames, then leaves it still; less motion shows the end at once. */
  checks.set('transitions', async page => {
    await page.goto('/?example=transitions&view=chart')
    await page.waitForTimeout(2500)
    const readPicture = () => page.locator('canvas').first().screenshot()
    const before = await photograph(page, 'transitions-before')

    await page.getByRole('button', { name: '2026' }).click()
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${results}transitions-moving.png` })
    await page.waitForTimeout(1500)
    const after = await photograph(page, 'transitions-after')
    const settled = await readPicture()

    check(!before.every((value, i) => value === after[i]), 'the bars did not move')
    await page.waitForTimeout(300)
    check(settled.equals(await readPicture()), 'the chart still moves')

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.getByRole('button', { name: '2023' }).click()
    await page.waitForTimeout(250)
    const quick = await readPicture()

    await page.waitForTimeout(700)
    check(quick.equals(await readPicture()), 'the chart moves for a reader who wants less motion')
  })
}
