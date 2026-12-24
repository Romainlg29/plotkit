import { Cursor } from '@plotkit/core'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { Anchor, Chart, Plot, PlotCanvas, Tooltip } from '../src/index.js'

let container: HTMLElement
let chart: Chart

const readPlace = (element: HTMLElement): string => (element.style.visibility === 'visible' ? element.style.transform : 'hidden')

beforeEach(() => {
  // There is no GPU here: the canvas says so once
  vi.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.append(container)
  chart = new Chart({ container, x: [0, 100], y: [0, 100], margin: 0 })
  chart.plot.setSize(200, 100)
  chart.plot.prepare()
})

afterEach(() => {
  chart.dispose()
  container.remove()
  vi.restoreAllMocks()
})

it('shows a tooltip beside the pointer, on the side with more room, and hides it when the pointer leaves', () => {
  const tooltip = new Tooltip({ className: 'tooltip', content: ({ x }) => `at ${x}` })

  chart.add(tooltip)
  expect(readPlace(tooltip.element)).toBe('hidden')

  chart.plot.cursor.moveTo(25, 50)
  expect(readPlace(tooltip.element)).toBe('translate(50px, 50px) translate(12px, -50%)')
  expect(container.querySelector('.tooltip')!.textContent).toBe('at 25')

  chart.plot.cursor.moveTo(75, 50)
  expect(readPlace(tooltip.element)).toBe('translate(150px, 50px) translate(calc(-100% - 12px), -50%)')

  chart.plot.cursor.leave()
  expect(readPlace(tooltip.element)).toBe('hidden')
})

it('reads no markup in a text, and hides for no content', () => {
  const tooltip = new Tooltip({ content: ({ x }) => (x > 50 ? null : '<b>bold</b>') })

  chart.add(tooltip)
  chart.plot.cursor.moveTo(10, 10)
  expect(tooltip.element.childElementCount).toBe(0)
  expect(tooltip.element.textContent).toBe('<b>bold</b>')
  chart.plot.cursor.moveTo(60, 10)
  expect(readPlace(tooltip.element)).toBe('hidden')
})

it('shows only on the plot pointed at when plots share a cursor, also one given later', () => {
  const cursor = new Cursor()
  const tooltip = new Tooltip()

  chart.add(tooltip)
  chart.setOptions({ cursor })
  cursor.moveTo(10, 10, new Plot())
  expect(readPlace(tooltip.element)).toBe('hidden')
  cursor.moveTo(10, 10, chart.plot)
  expect(readPlace(tooltip.element)).not.toBe('hidden')
})

it('keeps an anchor at its value while the view moves, and hides it outside', () => {
  const button = document.createElement('button')
  const anchor = new Anchor({ x: 50, y: 50, content: button })

  chart.add(anchor)
  expect(button.parentElement).toBe(anchor.element)
  expect(readPlace(anchor.element)).toContain('translate(100px, 50px)')

  chart.plot.x.setRange(40, 60)
  chart.plot.x.panBy(0.25)
  chart.plot.prepare()
  expect(readPlace(anchor.element)).toContain('translate(50px, 50px)')

  chart.plot.x.setRange(60, 80)
  chart.plot.prepare()
  expect(readPlace(anchor.element)).toBe('hidden')
})

it('says once why a container without a height shows nothing', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const canvas = new PlotCanvas({ container })
  const layOut = (width: number, height: number): void => {
    Object.defineProperties(container, { clientWidth: { value: width, configurable: true }, clientHeight: { value: height, configurable: true } })
    globalThis.dispatchEvent(new Event('resize'))
  }

  chart.canvas.detach()
  // Hidden, as in a closed tab: it may well get a height
  layOut(0, 0)
  expect(warn).not.toHaveBeenCalled()
  layOut(300, 0)
  layOut(400, 0)
  expect(warn).toHaveBeenCalledOnce()
  expect(warn.mock.calls[0]![0]).toContain('Give it a height')
  canvas.dispose()
})

it('leaves the page with its canvas, its plot or itself, and comes back with them', () => {
  const canvas = new PlotCanvas()
  const plot = new Plot()
  const anchor = new Anchor({ x: 0, y: 0, content: 'here' })
  const isShown = (): boolean => container.contains(anchor.element)

  plot.add(anchor)
  canvas.add(plot)
  expect(isShown()).toBe(false)
  canvas.attach(container)
  expect(isShown()).toBe(true)
  canvas.detach()
  expect(isShown()).toBe(false)
  canvas.attach(container)
  canvas.remove(plot)
  expect(isShown()).toBe(false)
  canvas.add(plot)
  expect(isShown()).toBe(true)
  plot.remove(anchor)
  expect(isShown()).toBe(false)
  plot.add(anchor)
  canvas.dispose()
  expect(isShown()).toBe(false)
})

it('moves an element of the page without taking it over', () => {
  const element = document.createElement('p')
  const anchor = new Anchor({ x: 50, y: 50, element })

  container.append(element)
  chart.add(anchor)
  expect(element.style.transform).toContain('translate(100px, 50px)')
  chart.remove(anchor)
  expect(container.contains(element)).toBe(true)
})
