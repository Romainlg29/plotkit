/** Points at a line, draws around points and clicks one. */
export const checkSelecting = async (page, { check, photograph }) => {
  await page.goto('/?example=nearest-line&view=chart')
  await page.waitForTimeout(1500)
  const box = await page.locator('canvas').boundingBox()
  const names = new Set()

  for (let y = box.y + 30; y < box.y + box.height - 60; y += 6) {
    await page.mouse.move(box.x + box.width * 0.7, y)
    const text = await page.locator('.tooltip').textContent()

    if (text !== '') names.add(text.split(' min')[0].slice(0, 7))
  }

  check(names.size > 2, `the tooltip named ${names.size} of the lines passed over`)
  await photograph(page, 'nearest-line')

  await page.goto('/?example=select-points&view=chart')
  await page.waitForTimeout(1500)
  const chart = await page.locator('canvas').boundingBox()
  const at = (across, down) => [chart.x + chart.width * across, chart.y + chart.height * down]

  const draw = async () => {
    await page.mouse.move(...at(0.2, 0.2))
    await page.keyboard.down('Shift')
    await page.mouse.down()
    for (const place of [at(0.45, 0.15), at(0.5, 0.4), at(0.35, 0.55), at(0.2, 0.45)]) await page.mouse.move(...place, { steps: 6 })

    await page.waitForTimeout(200)
  }

  await draw()
  await page.mouse.up()
  await page.keyboard.up('Shift')
  await page.waitForTimeout(300)
  const text = await page.locator('p').textContent()

  check(/^[\d,]{3,} selected/.test(text), `the lasso selected nothing: ${text}`)
  await photograph(page, 'lasso-selected')
  await page.mouse.click(...at(0.35, 0.4))
  await page.waitForTimeout(200)
  check((await page.locator('p').textContent()).startsWith('1 selected'), 'the click selected no point')
  // A picture takes the pointer away from a drag, so the outline is shown without one
  for (const backend of ['webgpu', 'webgl2']) {
    await page.goto(`/vanilla.html?scene=scatter&backend=${backend}`)
    await page.waitForTimeout(1500)
    await page.evaluate(() => {
      const [plot] = [...canvases.values()][0].plots.keys()

      plot.showOutline([60, 40, 200, 30, 260, 120, 150, 200, 70, 160], '#ff0000')
    })
    await page.waitForTimeout(300)
    await photograph(page, `lasso-${backend}`)
  }
}

/** Clicks a point of space, whose neighbours then stand out. */
export const checkSelectingInSpace = async (page, { check, photograph }) => {
  await page.goto('/?example=nearby-points&view=chart')
  await page.waitForTimeout(1500)
  const box = await page.locator('canvas').boundingBox()

  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(400)
  const text = await page.locator('p').textContent()

  check(/[\d,]+ neighbours/.test(text), `the click found no neighbours: ${text}`)
  await photograph(page, 'nearby-points')
}
