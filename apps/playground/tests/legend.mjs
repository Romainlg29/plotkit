/** Points at a name of a legend, which fades the others, and clicks it, which hides its mark. */
export const checkLegend = async (page, { check, results }) => {
  for (const name of ['legend', 'three-legend']) {
    await page.goto(`/?example=${name}&view=chart`)
    const button = page.locator('button', { hasText: /North|Expected/ })

    await button.waitFor()
    await page.waitForTimeout(400)
    const shown = await page.screenshot({ path: `${results}${name}.png` })

    await button.hover()
    await page.waitForTimeout(300)
    const faded = await page.screenshot({ path: `${results}${name}-faded.png` })

    check(!shown.equals(faded), `${name}: pointing at a name changed nothing`)
    await button.click()
    await page.mouse.move(2, 2)
    await page.waitForTimeout(300)
    check((await button.getAttribute('aria-pressed')) === 'false', `${name}: the click did not hide it`)
    await page.screenshot({ path: `${results}${name}-hidden.png` })
  }
}
