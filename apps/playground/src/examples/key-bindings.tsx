import {
  Axes,
  Chart,
  DoubleClickReset,
  DragPan,
  DragZoom,
  KeyPan,
  KeyReset,
  KeyZoom,
  Line,
  WheelZoom,
} from '@plotkit/react'
import { useState } from 'react'

const signal = Float32Array.from(
  { length: 5000 },
  (_value, i) => Math.sin(i / 90) + 0.5 * Math.sin(i / 17) + 0.2 * Math.sin(i / 3),
)

const Select = ({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  onChange: (value: string) => void
}) => (
  <label>
    {label}
    <select
      value={value}
      onChange={event => {
        onChange(event.target.value)
        // Keys pressed in a field are for the field
        event.target.blur()
      }}
    >
      {options.map(option => (
        <option key={option}>{option}</option>
      ))}
    </select>
  </label>
)

export default function Example() {
  const [zoomKey, setZoomKey] = useState('Shift')
  const [boxKey, setBoxKey] = useState('Alt')
  const [resetKey, setResetKey] = useState('r')

  return (
    <div className="stack">
      <div className="toolbar">
        <Select
          label="Wheel zooms with"
          value={zoomKey}
          options={['Shift', 'Control', 'z', 'Space']}
          onChange={setZoomKey}
        />
        <Select
          label="Box zoom with"
          value={boxKey}
          options={['Alt', 'b', 'Control+Shift']}
          onChange={setBoxKey}
        />
        <Select
          label="Reset with"
          value={resetKey}
          options={['r', 'Escape', '0', 'Mod+k']}
          onChange={setResetKey}
        />
      </div>
      <Chart label="A signal to explore">
        <Axes x="Sample" />
        <Line data={signal} stroke="#257de0" width={1.5} />

        {/* Each is a component: take one away, change its keys, or add another */}
        <WheelZoom axes="x" keys={zoomKey} />
        <DragZoom keys={boxKey} fill="#f47230" />
        <DragPan />
        <KeyZoom zoomIn={['+', '=']} zoomOut="-" />
        <KeyPan />
        <KeyReset press={resetKey} />
        <DoubleClickReset />
      </Chart>
    </div>
  )
}
