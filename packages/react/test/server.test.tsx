// @vitest-environment node
import { Axis, Grid, Line, Plot, PlotCanvas, Tooltip } from '../src/index.js'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'

const DATA = [1, 2, 3]

it('renders on a server, where there is no document and no GPU', () => {
  const html = renderToString(
    <PlotCanvas label="Load">
      <Plot x={[0, 2]} y={[0, 3]}>
        <Grid />
        <Line data={DATA} />
        <Axis edge="bottom" />
        <Tooltip>value</Tooltip>
      </Plot>
    </PlotCanvas>,
  )

  expect(html).toContain('value')
  expect(html).not.toContain('<canvas')
})
