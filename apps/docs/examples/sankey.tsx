import { Chart, Sankey, Tooltip, useHit } from '@plotkit/react'

const nodes = [
  { name: 'Solar', color: '#d99a1c' },
  { name: 'Wind', color: '#00a884' },
  { name: 'Gas', color: '#f47230' },
  { name: 'Nuclear', color: '#8b5cf6' },
  { name: 'Grid', color: '#257de0' },
  { name: 'Heat', color: '#e0457b' },
  { name: 'Homes', color: '#64748b' },
  { name: 'Industry', color: '#64748b' },
  { name: 'Transport', color: '#64748b' },
  { name: 'Losses', color: '#9ca3af' },
]
const links = [
  { from: 'Solar', to: 'Grid', value: 21 },
  { from: 'Wind', to: 'Grid', value: 39 },
  { from: 'Gas', to: 'Grid', value: 18 },
  { from: 'Gas', to: 'Heat', value: 34 },
  { from: 'Nuclear', to: 'Grid', value: 52 },
  { from: 'Grid', to: 'Homes', value: 44 },
  { from: 'Grid', to: 'Industry', value: 51 },
  { from: 'Grid', to: 'Transport', value: 17 },
  { from: 'Grid', to: 'Losses', value: 18 },
  { from: 'Heat', to: 'Homes', value: 23 },
  { from: 'Heat', to: 'Industry', value: 11 },
]

const Readout = () => {
  const index = useHit()?.index ?? -1
  // The nodes come first, then the links
  const link = links[index - nodes.length]

  if (link !== undefined) {
    return (
      <>
        <strong>
          {link.from} to {link.to}
        </strong>
        <span>{link.value} TWh</span>
      </>
    )
  }

  return nodes[index] === undefined ? null : <strong>{nodes[index].name}</strong>
}

/** Flows as thick as their values. */
export default function SankeyChart() {
  return (
    <Chart label="Where energy goes" margin={8}>
      <Sankey nodes={nodes} links={links} format={value => `${value} TWh`} />
      <Tooltip className="example-tooltip">
        <Readout />
      </Tooltip>
    </Chart>
  )
}
