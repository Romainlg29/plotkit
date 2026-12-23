import { categoryColors } from '@plotkit/core'
import { Chart, Network, Tooltip, useHit } from '@plotkit/react'

const TEAMS = ['Web', 'Data', 'Mobile', 'Design', 'Platform']
const SIZE = 14

// Each team works around its lead, and the leads work together
const nodes = TEAMS.flatMap((team, group) =>
  Array.from({ length: SIZE }, (_value, i) => ({
    name: i === 0 ? team : `${team} ${i}`,
    color: categoryColors[group]!,
  })),
)
const links = nodes.flatMap((_node, i) => {
  const lead = i - (i % SIZE)

  if (i === lead) return [{ from: i, to: (i + SIZE) % nodes.length }]

  const friend = lead + ((i * 7) % SIZE)
  const other = (i * 31) % nodes.length

  return [{ from: i, to: lead }, ...(i % 2 === 0 ? [{ from: i, to: friend }] : []), ...(i % 9 === 0 ? [{ from: i, to: other }] : [])]
})

const Readout = () => {
  const node = nodes[useHit()?.index ?? -1]

  return node === undefined ? null : <strong>{node.name}</strong>
}

/** Things and the links between them. */
export default function NetworkChart() {
  return (
    // More names appear as you zoom in
    <Chart label="Who works together" aspect={1} margin={8}>
      <Network nodes={nodes} links={links} />
      <Tooltip className="example-tooltip">
        <Readout />
      </Tooltip>
    </Chart>
  )
}
