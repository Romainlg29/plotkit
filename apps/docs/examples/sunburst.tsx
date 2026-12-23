import { listNodes } from '@plotkit/core'
import { Chart, Sunburst, Tooltip, useHit } from '@plotkit/react'

const year = {
  name: 'Spending',
  children: [
    {
      name: 'Home',
      children: [
        { name: 'Rent', value: 9600 },
        { name: 'Power', value: 1300 },
        { name: 'Internet', value: 420 },
      ],
    },
    {
      name: 'Food',
      children: [
        { name: 'Groceries', value: 4100 },
        { name: 'Eating out', value: 1900 },
      ],
    },
    {
      name: 'Travel',
      children: [
        {
          name: 'Trips',
          children: [
            { name: 'Hotels', value: 1400 },
            { name: 'Trains', value: 700 },
          ],
        },
        { name: 'Bike', value: 350 },
      ],
    },
    { name: 'Savings', value: 5200 },
  ],
}
const nodes = listNodes(year)

const Readout = () => {
  const node = nodes[useHit()?.index ?? -1]

  return node === undefined ? null : (
    <>
      <strong>{node.node.name}</strong>
      <span>{node.value.toLocaleString('en')} €</span>
    </>
  )
}

/** A tree as rings. */
export default function SunburstChart() {
  return (
    // Take the projection off for an icicle: the same tree, in rows
    <Chart label="A year of spending" projection={{ innerRadius: 0.2 }} margin={8} interactive={false}>
      <Sunburst data={year} />
      <Tooltip className="example-tooltip">
        <Readout />
      </Tooltip>
    </Chart>
  )
}
