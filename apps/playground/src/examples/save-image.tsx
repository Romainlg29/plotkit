import { Area, Axes, Chart, Line } from '@plotkit/react'
import type { PlotCanvas, PlotImageOptions } from '@plotkit/three'
import { useRef } from 'react'

const load = Float32Array.from(
  { length: 600 },
  (_value, i) => 50 + 24 * Math.sin(i / 60) + 8 * Math.sin(i / 11),
)

const IMAGES: { name: string; options: PlotImageOptions }[] = [
  { name: 'As here', options: {} },
  {
    name: 'For a post, 1200 × 630',
    options: { width: 1200, height: 630, pixelRatio: 1, background: 'white' },
  },
  { name: 'For print, 4 times sharper', options: { pixelRatio: 4, background: 'white' } },
]

const save = async (canvas: PlotCanvas, options: PlotImageOptions) => {
  const link = document.createElement('a')

  link.href = URL.createObjectURL(await canvas.toBlob(options))
  link.download = 'load.png'
  link.click()
  URL.revokeObjectURL(link.href)
}

export default function Example() {
  const canvas = useRef<PlotCanvas>(null)

  return (
    <div className="stack">
      <div className="toolbar">
        {IMAGES.map(({ name, options }) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              if (canvas.current !== null) void save(canvas.current, options)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <Chart canvasRef={canvas} label="Load over a day">
        <Axes x="Time (min)" y="Load (kW)" />
        <Area data={load} fill="#257de0" opacity={0.3} baseOpacity={0} />
        <Line data={load} stroke="#257de0" width={2} />
      </Chart>
    </div>
  )
}
