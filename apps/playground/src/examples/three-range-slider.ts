import { AreaMark, AxesMark, BarMark, Chart, RangeSliderMark } from '@plotkit/three'

const orders = Float32Array.from(
  { length: 365 },
  (_value, i) => 60 + 30 * Math.sin(i / 40) + 15 * Math.sin(i * 0.9) + Math.random() * 10,
)

const addRow = (container: HTMLElement, height: string) => {
  const row = document.createElement('div')

  row.style.height = height
  container.append(row)

  return row
}

export default function draw(container: HTMLElement) {
  const margin = { left: 56, right: 16 }
  const detail = new Chart({
    container: addRow(container, '72%'),
    label: 'Orders each day',
    margin,
  })
  const overview = new Chart({
    container: addRow(container, '28%'),
    label: 'A year of orders: drag the handles',
    margin: { ...margin, top: 4, bottom: 8 },
  })

  detail.add(
    new AxesMark({ x: 'Day', y: 'Orders', grid: 'y' }),
    new BarMark({ data: orders, fill: '#257de0' }),
  )
  overview.add(
    new AreaMark({ data: orders, fill: '#257de0', opacity: 0.4 }),
    // It moves the view of the other chart
    new RangeSliderMark({ view: detail.plot.x, stroke: '#f47230' }),
  )
  detail.plot.prepare()
  detail.plot.x.setRange(60, 150)

  return () => {
    detail.dispose()
    overview.dispose()
    container.replaceChildren()
  }
}
