import { Chart, Gauge } from '@plotkit/react'
import { useEffect, useState } from 'react'

const projection = { startDegrees: -120, sweepDegrees: 240, innerRadius: 0.78 }

const chooseColor = (load: number) => {
  if (load > 85) return '#dc2626'

  return load > 65 ? '#d99a1c' : '#00a884'
}

export default function Example() {
  const [load, setLoad] = useState(58)

  useEffect(() => {
    const timer = setInterval(
      () =>
        setLoad(value => Math.min(98, Math.max(12, value + (Math.random() - 0.5) * 24))),
      1200,
    )

    return () => clearInterval(timer)
  }, [])

  return (
    <Chart label="Server load" projection={projection} margin={16} interactive={false}>
      <Gauge
        data={load}
        fill={chooseColor(load)}
        text={`${Math.round(load)}%`}
        textStyle={{ size: 40 }}
      />
    </Chart>
  )
}
