import { Axes, Axis, Bars, Chart, Line, useAxisView } from '@plotkit/react'

const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]
const rain = [78, 62, 55, 48, 52, 40, 31, 36, 54, 82, 91, 85]
const temperature = [6, 7, 9, 12, 15, 18, 21, 21, 18, 14, 9, 7]

export default function Example() {
  // A view of its own for the second axis, fitted to the marks that use it
  const degrees = useAxisView({ domain: [0, 25] })

  return (
    <Chart label="Climate" x={months} y={[0, 100]}>
      <Axes y={{ title: 'Rain (mm)', color: '#257de0' }} grid="y" />
      <Bars data={rain} fill="#257de0" cornerRadius={4} />
      <Line
        data={temperature}
        yView={degrees}
        stroke="#f47230"
        width={3}
        curve="smooth"
      />
      <Axis edge="right" view={degrees} title="Temperature (°C)" color="#f47230" />
    </Chart>
  )
}
