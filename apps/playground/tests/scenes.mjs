/** The scenes of `/vanilla.html` that both backends draw. */
export const SCENES = [
  'line',
  'area',
  'scatter',
  'values',
  'bars',
  'heatmap',
  'polar',
  'shapes',
  'custom',
  'shared',
  'curves',
  'stacked',
  'across',
  'pie',
  'rose',
  'statistics',
  'candles',
  'contours',
  'symbols',
  'trees',
  'flows',
  'regions',
  'surface',
  'space-scatter',
  'space-line',
  'space-bars',
  'space-clear',
  'space-stream',
]

/** Scenes whose colours are a ramp's, or mixed with what is behind. */
export const RAMP_SCENES = new Set(['heatmap', 'contours', 'surface', 'space-clear', 'space-stream'])
