/** Something drawn at most once per frame. */
export interface FrameTask {
  render(): void
}

const pending = new Set<FrameTask>()
let request: number | null = null

const renderPending = (): void => {
  request = null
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
  request ??= requestAnimationFrame(renderPending)
}

/** @internal */
export const cancelFrame = (task: FrameTask): void => {
  pending.delete(task)
}
