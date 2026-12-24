/** Something drawn at most once per frame. @internal */
export interface FrameTask {
  render(): void
}

/** Something that moves at every frame, before the page's canvases draw. @internal */
export interface FrameAnimation {
  advance(milliseconds: number): void
}

const pending = new Set<FrameTask>()
const animations = new Set<FrameAnimation>()
let request: number | null = null

const runFrame = (milliseconds: number): void => {
  // Asked for first: what the animations change is then drawn in this frame, not in the next
  request = animations.size > 0 ? requestAnimationFrame(runFrame) : null
  for (const animation of animations) animation.advance(milliseconds)

  const tasks = [...pending]

  pending.clear()
  for (const task of tasks) task.render()
}

/**
 * Draws `task` in the next frame. However many ask, there is one frame callback on the page, and none when nothing changed. @internal
 * @example
 *
 * @internal
 */
export const scheduleFrame = (task: FrameTask): void => {
  pending.add(task)
  request ??= requestAnimationFrame(runFrame)
}

/**
 * Takes back what `scheduleFrame` asked for.
 * @example
 *
 * @internal
 */
export const cancelFrame = (task: FrameTask): void => {
  pending.delete(task)
}

/**
 * Moves something at every frame until `stopAnimation`.
 * @example
 *
 * @internal
 */
export const startAnimation = (animation: FrameAnimation): void => {
  animations.add(animation)
  request ??= requestAnimationFrame(runFrame)
}

/**
 * Stops what `startAnimation` started; the page asks for no more frames once nothing is left.
 * @example
 *
 * @internal
 */
export const stopAnimation = (animation: FrameAnimation): void => {
  animations.delete(animation)
  if (animations.size > 0 || pending.size > 0 || request === null) return

  cancelAnimationFrame(request)
  request = null
}
