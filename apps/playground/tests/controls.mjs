/** The checks of what stands over a chart, or beside it to control it. */
export const addControlChecks = (checks, { check, photograph }) => {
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
}
