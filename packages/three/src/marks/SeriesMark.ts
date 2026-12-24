import { type SampleData, type SampleSeries, toSampleSeries } from '@plotkit/core'

import type { PlotFrame } from '../PlotFrame.js'
import { findSamplesInside } from './findInside.js'
import type { PixelOutline } from './PixelOutline.js'
import { Mark, type MarkExtent, type Subscribable, type ViewedMarkOptions } from './Mark.js'
import { type ReadableParts, readSamples } from './readableParts.js'

/** A mark whose options have the samples it draws. */
interface SeriesMarkOptions extends ViewedMarkOptions {
  data: SampleData
}

/**
 * A mark that draws one series of samples, as they are.
 *
 * @internal
 */
export abstract class SeriesMark<Options extends SeriesMarkOptions> extends Mark<Options> {
  /** The samples drawn. */
  get series(): SampleSeries {
    return toSampleSeries(this.options.data)
  }

  override readExtent(): MarkExtent {
    return { x: this.series.readXRange(), y: this.series.readYRange() }
  }

  override readParts(): ReadableParts {
    return readSamples(this.series)
  }

  override findInside(outline: PixelOutline, frame: PlotFrame): readonly number[] {
    return findSamplesInside(this.series, outline, this.placeIn(frame))
  }

  protected override listSources(): readonly (Subscribable | undefined)[] {
    return [this.series, this.options.xView, this.options.yView]
  }
}
