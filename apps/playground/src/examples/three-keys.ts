import {
  DragPan,
  Interaction,
  type InteractionPoint,
  KeyReset,
  WheelZoom,
} from '@plotkit/core'
import { AxesMark, Chart, LabelMark, ScatterMark } from '@plotkit/three'

const x = Float32Array.from({ length: 400 }, () => Math.random() * 100)
const y = x.map(value => value * 0.6 + Math.random() * 40)

/** An interaction of your own: a double click leaves a pin. */
class PinInteraction extends Interaction {
  readonly pins: { text: string; x: number; y: number }[] = []
  readonly mark = new LabelMark({
    labels: this.pins,
    color: '#f47230',
    weight: 700,
    size: 14,
  })

  override doubleClick(_event: MouseEvent, point: InteractionPoint): boolean {
    const [pinX, pinY] = point.area.readValues(point.x, point.y)

    this.pins.push({ text: `● ${pinX.toFixed(0)}, ${pinY.toFixed(0)}`, x: pinX, y: pinY })
    this.mark.setOptions({ labels: [...this.pins] })

    return true
  }
}

export default function draw(container: HTMLElement) {
  const chart = new Chart({
    container,
    label: 'Double click to pin, Control and the wheel to zoom, R to reset',
    x: [0, 100],
    y: [0, 100],
  })
  const pin = new PinInteraction()

  chart.add(
    new AxesMark(),
    new ScatterMark({ data: { x, y }, fill: '#257de0', opacity: 0.6, radius: 4 }),
    pin.mark,
  )
  chart.add(
    new WheelZoom({ keys: ['Control', 'z'] }),
    new DragPan(),
    new KeyReset({ press: 'r' }),
    pin,
  )

  return () => chart.dispose()
}
