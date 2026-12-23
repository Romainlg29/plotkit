import { PlotCanvas } from '@plotkit/three'

import { vanillaScenes } from './scenes/vanilla.ts'

const parameters = new URLSearchParams(location.search)
const only = parameters.get('scene')
const root = document.querySelector('#scenes')!
const style = getComputedStyle(document.documentElement)
const colors = [style.getPropertyValue('--series-1'), style.getPropertyValue('--series-2'), style.getPropertyValue('--series-3')] as const

/** For the browser checks: every canvas by its scene's name. */
const canvases = new Map<string, PlotCanvas>()

for (const [name, scene] of vanillaScenes) {
  if (only !== null && only !== name) continue

  const card = document.createElement('figure')
  const caption = document.createElement('figcaption')
  const description = document.createElement('p')
  const chart = document.createElement('div')

  card.className = 'card'
  chart.className = 'chart'
  caption.textContent = scene.title
  description.textContent = scene.description
  caption.append(description)
  card.append(caption, chart)
  root.append(card)

  const canvas = new PlotCanvas({ container: chart, label: scene.title, backend: parameters.get('backend') === 'webgl2' ? 'webgl2' : 'auto' })

  scene.build(canvas, colors)
  canvases.set(name, canvas)
}

Object.assign(globalThis, { canvases })
