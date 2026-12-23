/** Goes through a chart with the keyboard alone, and listens as a screen reader does. */
export const checkReading = async (page, { check, photograph }) => {
  await page.goto('/?example=read-with-keys&view=chart')
  await page.waitForTimeout(2000)
  const canvas = page.locator('canvas')
  const status = page.getByRole('status')

  check((await canvas.getAttribute('role')) === 'application', 'the chart does not say that keys read it')
  await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowRight')
  const first = await status.textContent()

  check(first.startsWith('Shop. ') && first.includes('2026'), `the first value is not read: ${first}`)
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  await page.keyboard.press('ArrowDown')
  check((await status.textContent()).startsWith('Blog. '), `the other line is not read: ${await status.textContent()}`)
  check(await page.locator('.tooltip').isVisible(), 'the tooltip does not follow the keys')
  await photograph(page, 'reading')
  await page.keyboard.press('Escape')
  check((await status.textContent()) === '' && !(await page.locator('.tooltip').isVisible()), 'Escape does not stop reading')
}
