import { Plot as PlotInstance, type PlotOptions } from '@plotkit/three'
import type { ThreeElements } from '@react-three/fiber'
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber/extension'
import { type ReactNode, type Ref, useCallback, useLayoutEffect } from 'react'
import { Vector3 } from 'three'

import { PlotContext } from '../contexts.js'
import { usePlotInstance } from '../usePlotInstance.js'

/** The props of `<ScenePlot>`. */
export interface ScenePlotProps
  extends Omit<PlotOptions, 'region' | 'interactive'>, Pick<ThreeElements['group'], 'position' | 'rotation' | 'scale' | 'quaternion'> {
  /** In pixels, which are the plot's units: scale it to the scene's. */
  width: number
  height: number
  /** Pixels its text is drawn with per unit. Raise it for a plot seen close. Default: 2. */
  pixelRatio?: number
  /** Marks. */
  children?: ReactNode
  ref?: Ref<PlotInstance>
}

const create = (options: PlotOptions): PlotInstance => new PlotInstance(options)

/**
 * A plot in a React Three Fiber scene: a flat object from its bottom left corner, `width` by `height` units, with the same
 * marks as on a canvas. The pointer moves its cursor.
 *
 * @example
 * ```tsx
 * import { Axis, Line } from '@plotkit/react'
 * import { ScenePlot } from '@plotkit/react/fiber'
 * import { Canvas } from '@react-three/fiber'
 * const scene = (
 *   <Canvas>
 *     <ScenePlot width={400} height={240} scale={0.01} position={[-2, -1.2, 0]} x={[0, 3]} y={[0, 10]} ink="white">
 *       <Line data={[2, 8, 3, 9]} stroke="#38bdf8" />
 *       <Axis edge="bottom" />
 *     </ScenePlot>
 *   </Canvas>
 * )
 * ```
 */
export const ScenePlot = ({ width, height, pixelRatio = 2, children, ref, position, rotation, scale, quaternion, ...options }: ScenePlotProps): ReactNode => {
  const plot = usePlotInstance(create, options, { ref })
  const invalidate = useThree(state => state.invalidate)
  const renderer = useThree(state => state.renderer)

  useLayoutEffect(() => plot.setSize(width, height, pixelRatio), [plot, width, height, pixelRatio])
  useLayoutEffect(() => {
    invalidate()

    return plot.subscribe(() => invalidate())
  }, [plot, invalidate])
  useFrame(() => plot.prepare(renderer))

  const onPointerMove = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      const local = plot.worldToLocal(new Vector3().copy(event.point))
      const point = plot.fromPixels(local.x, height - local.y)

      if (point.isInside) plot.cursor.moveTo(point.x, point.y, plot)
      else plot.cursor.leave()
    },
    [plot, height],
  )
  const onPointerLeave = useCallback(() => plot.cursor.leave(), [plot])

  return (
    <group position={position} rotation={rotation} scale={scale} quaternion={quaternion}>
      <primitive object={plot} dispose={null} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} />
      <PlotContext value={plot}>{children}</PlotContext>
    </group>
  )
}
