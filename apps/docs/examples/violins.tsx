import { Axes, Chart, Violins } from '@plotkit/react'

const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.283)
const sample = (typical: number, spread: number, count = 400) => Array.from({ length: count }, () => typical + spread * normal())

const plans = ['Free', 'Team', 'Business']
// Two kinds of Team users: a box plot would not show them
const minutes = [sample(14, 4), [...sample(16, 4), ...sample(41, 5)], sample(38, 8)]

/** Shapes as wide as values are common. */
export default function ViolinChart() {
  return (
    <Chart label="Time in the app by plan" x={plans} interactive={false}>
      <Axes y="Minutes a day" grid="y" />
      <Violins data={minutes} fills={['#257de0', '#8b5cf6', '#00a884']} />
    </Chart>
  )
}
