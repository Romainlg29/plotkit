import { Area, Chart, Line } from '@plotkit/react'

const walk = (seed: number) => {
  let value = 50

  return Array.from({ length: 60 }, (_value, i) => {
    value += Math.sin(i * 1.7 + seed * 3) * 4 + Math.sin(i / 9 + seed) * 3

    return value
  })
}

const rows = [
  { name: 'Visits', now: '48.2k', data: walk(1), color: '#257de0' },
  { name: 'Orders', now: '1,204', data: walk(2), color: '#00a884' },
  { name: 'Refunds', now: '37', data: walk(4), color: '#f47230' },
  { name: 'Errors', now: '0.2%', data: walk(6), color: '#8b5cf6' },
]

export default function Example() {
  return (
    <div style={{ display: 'grid', height: '100%', gridAutoRows: '1fr', gap: 8 }}>
      {rows.map(({ name, now, data, color }) => (
        <div
          key={name}
          style={{ display: 'grid', gridTemplateColumns: '5rem 1fr 4rem', minHeight: 0 }}
        >
          <span style={{ alignSelf: 'center' }}>{name}</span>
          <Chart label={name} margin={4} interactive={false}>
            <Area
              data={data}
              base={Math.min(...data)}
              fill={color}
              opacity={0.35}
              baseOpacity={0}
            />
            <Line data={data} stroke={color} width={2} />
          </Chart>
          <strong style={{ alignSelf: 'center', textAlign: 'right' }}>{now}</strong>
        </div>
      ))}
    </div>
  )
}
