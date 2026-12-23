import { listNodes } from '@plotkit/core'
import { Chart, Tooltip, Treemap, useHit } from '@plotkit/react'

const disk = {
  name: 'Disk',
  children: [
    {
      name: 'Photos',
      children: [
        { name: 'Holidays', value: 84 },
        { name: 'Family', value: 52 },
        { name: 'Scans', value: 18 },
        { name: 'Screenshots', value: 9 },
      ],
    },
    {
      name: 'Work',
      children: [
        { name: 'Videos', value: 61 },
        { name: 'Archives', value: 33 },
        { name: 'Slides', value: 14 },
        { name: 'Notes', value: 4 },
      ],
    },
    {
      name: 'Apps',
      children: [
        { name: 'Games', value: 46 },
        { name: 'Editors', value: 12 },
        { name: 'Browsers', value: 7 },
      ],
    },
    { name: 'System', value: 38 },
    { name: 'Free', value: 57, color: '#64748b' },
  ],
}
const nodes = listNodes(disk)
const format = (value: number) => `${value} GB`

const Readout = () => {
  const node = nodes[useHit()?.index ?? -1]

  return node === undefined ? null : (
    <>
      <strong>{node.node.name}</strong>
      <span>{format(node.value)}</span>
    </>
  )
}

/** Parts of a whole as tiles in tiles. */
export default function TreemapChart() {
  return (
    // Zoom in to read the small ones
    <Chart label="What fills the disk" margin={0}>
      <Treemap data={disk} format={format} />
      <Tooltip className="example-tooltip">
        <Readout />
      </Tooltip>
    </Chart>
  )
}
