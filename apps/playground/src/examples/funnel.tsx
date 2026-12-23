import { Chart, Funnel } from '@plotkit/react'

const stages = ['Visits', 'Sign-ups', 'Trials', 'Orders', 'Renewals']
const people = [12_400, 7300, 4100, 1900, 950]

export default function Example() {
  return (
    // sides="steps" keeps the sides of each stage straight
    <Chart label="From visit to renewal" margin={12} interactive={false}>
      <Funnel data={people} names={stages} />
    </Chart>
  )
}
