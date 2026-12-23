import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { Card } from './examples/Card.tsx'
import { DragThreshold } from './examples/DragThreshold.tsx'
import { InScene } from './examples/InScene.tsx'
import { LinkedCharts } from './examples/LinkedCharts.tsx'
import { LiveMillions } from './examples/LiveMillions.tsx'
import { LiveSignal } from './examples/LiveSignal.tsx'
import { Spectrogram } from './examples/Spectrogram.tsx'

const EXAMPLES = [
  { name: 'linked', title: 'Linked charts', description: 'Two canvases that share a view and a cursor.', Example: LinkedCharts },
  { name: 'live', title: 'Live signal', description: '20,000 samples a second.', Example: LiveSignal },
  { name: 'drag', title: 'A limit to drag', description: 'Drag the line; drag elsewhere to pan.', Example: DragThreshold },
  { name: 'spectrogram', title: 'Spectrogram', description: 'A row at a time.', Example: Spectrogram },
  { name: 'scene', title: 'In a 3D scene', description: 'The same marks with React Three Fiber.', Example: InScene },
] as const

/** On its own page only: it keeps the GPU busy. */
const HEAVY_EXAMPLES = [
  { name: 'millions', title: 'A live million', description: 'A million samples a second, as a line and as a million points.', Example: LiveMillions },
] as const

const only = new URLSearchParams(location.search).get('example')

createRoot(document.querySelector('#root')!).render(
  <StrictMode>
    <div className="gallery">
      {(only === null ? EXAMPLES : [...EXAMPLES, ...HEAVY_EXAMPLES].filter(({ name }) => name === only)).map(({ name, title, description, Example }) => (
        <Card key={name} title={title} description={description}>
          <Example />
        </Card>
      ))}
    </div>
  </StrictMode>,
)
