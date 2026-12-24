import { AxesMark, CrosshairMark, ScatterMark, SmallMultiples } from '@plotkit/three'

const COUNT = 20_000
const MACHINES = ['Press', 'Lathe', 'Mill', 'Saw', 'Drill', 'Fan']
const COLORS = ['#38bdf8', '#f97316', '#22c55e', '#a855f7', '#f43f5e', '#eab308']

// Three lists that go together: which machine, how fast it turned, how warm it was
const machines = Array.from(
  { length: COUNT },
  (_value, i) => MACHINES[i % MACHINES.length]!,
)
const readNoise = (i: number, seed: number) =>
  Math.sin(i * 12.9898 + seed) + Math.sin(i * 78.233 + seed) + Math.sin(i * 39.425 + seed)
const speed = machines.map((_name, i) => 50 + 12 * readNoise(i, 1))
const heat = speed.map(
  (value, i) => 20 + (i % MACHINES.length) * 6 + value * 0.4 + 6 * readNoise(i, 2),
)

/** One plot per machine, over the same axes. */
export default function example(container: HTMLElement) {
  const multiples = new SmallMultiples({
    container,
    label: 'Heat by speed, for six machines',
    data: { x: speed, y: heat },
    by: machines,
    columns: 3,
    draw: (plot, { name, data }) =>
      plot.add(
        new AxesMark({ x: 'Speed (turns/s)', y: 'Heat (°C)' }),
        new ScatterMark({
          data,
          radius: 1.5,
          opacity: 0.5,
          fill: COLORS[MACHINES.indexOf(name)]!,
        }),
        new CrosshairMark(),
      ),
  })

  return () => multiples.dispose()
}
