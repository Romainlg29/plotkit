import { createSymmetricLogarithmicScale } from '@plotkit/core'
import { Axes, Bars, Chart, Rule } from '@plotkit/react'

const NAMES = ['Energy', 'Food', 'Metals', 'Paper', 'Rail', 'Steel', 'Tea', 'Wood']
const gains = [420_000, 1_300, -52, 8, 0, -19_000, 95, -760_000]
const fills = gains.map(gain => (gain < 0 ? '#f47230' : '#257de0'))

// Even from -10 to 10, logarithmic past them: small gains show next to large losses
const money = { scale: createSymmetricLogarithmicScale(10), domain: [-1e6, 1e6] as const }

export default function Example() {
  return (
    <Chart label="Gains and losses" x={NAMES} y={money}>
      <Axes y="Gain (€)" grid="y" />
      <Bars data={gains} fills={fills} cornerRadius={3} />
      <Rule y={0} opacity={0.5} />
    </Chart>
  )
}
