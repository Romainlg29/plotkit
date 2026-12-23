import { LabelMark, Mark, type MarkOptions, type PlotFrame, type PlotLabel } from '@plotkit/three'

/**
 * A label whose text and place are options of the mark itself, as the props of a component are.
 * @example
 *
 * @internal
 */
export class SingleLabelMark extends Mark<PlotLabel & MarkOptions> {
  protected readonly label: LabelMark

  constructor(options: PlotLabel & MarkOptions) {
    super(options)
    this.label = new LabelMark({ labels: [options] })
    this.add(this.label)
  }

  override update(frame: PlotFrame): void {
    this.label.setOptions({ labels: [this.options] })
    this.label.update(frame)
  }

  override dispose(): void {
    super.dispose()
    this.label.dispose()
  }
}
