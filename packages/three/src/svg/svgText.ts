/**
 * Two digits are finer than any printer, and keep the file small.
 *
 * @internal
 */
export const writeNumber = (value: number): string => String(Math.round(value * 100) / 100 + 0)

/**
 * A point of a path, after the letter of its command.
 *
 * @internal
 */
export const writePoint = (x: number, y: number): string => `${writeNumber(x)} ${writeNumber(y)}`

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

/** @internal */
export const escapeText = (text: string): string => text.replaceAll(/[&<>"]/g, character => ESCAPES[character]!)

/**
 * The attributes that are there, each with a space before it.
 */
const writeAttributes = (attributes: Readonly<Record<string, string | number | undefined>>): string =>
  Object.entries(attributes)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => ` ${name}="${typeof value === 'number' ? writeNumber(value) : escapeText(value!)}"`)
    .join('')

/** @internal */
export const writeElement = (name: string, attributes: Readonly<Record<string, string | number | undefined>>, content = ''): string =>
  content === '' ? `<${name}${writeAttributes(attributes)}/>` : `<${name}${writeAttributes(attributes)}>${content}</${name}>`

const PATH_DATA = 'd'
const CIRCLE_RADIUS = 'r'

/** @internal */
export const writePath = (data: string, attributes: Readonly<Record<string, string | number | undefined>> = {}): string =>
  writeElement('path', { ...attributes, [PATH_DATA]: data })

/** @internal */
export const writeCircle = (x: number, y: number, radius: number): string => writeElement('circle', { cx: x, cy: y, [CIRCLE_RADIUS]: radius })

/** Red, green, blue and alpha, from 0 to 1. */
export type SvgColor = readonly [red: number, green: number, blue: number, alpha: number]

const writeChannel = (value: number): string =>
  Math.round(Math.min(1, Math.max(0, value)) * 255)
    .toString(16)
    .padStart(2, '0')

/**
 * The two attributes of a colour, for programs that know no alpha in a colour.
 *
 * @internal
 */
export const writePaint = (name: 'fill' | 'stroke' | 'stop', [red, green, blue, alpha]: SvgColor): Record<string, string | number | undefined> => ({
  [name === 'stop' ? 'stop-color' : name]: `#${writeChannel(red)}${writeChannel(green)}${writeChannel(blue)}`,
  [`${name}-opacity`]: alpha >= 1 ? undefined : alpha,
})

/**
 * What other elements name: clip paths and gradients, each written once.
 *
 * @internal
 */
export class SvgDefinitions {
  protected readonly ids = new Map<string, string>()
  protected readonly prefix: string

  constructor(prefix: string) {
    this.prefix = prefix
  }

  /** The `url(…)` of a definition. */
  add(name: string, attributes: Readonly<Record<string, string | number | undefined>>, content: string): string {
    const written = `${writeAttributes(attributes)}>${content}</${name}>`
    const key = `<${name}${written}`
    let id = this.ids.get(key)

    if (id === undefined) {
      id = `${this.prefix}-${this.ids.size + 1}`
      this.ids.set(key, id)
    }

    return `url(#${id})`
  }

  write(): string {
    const list = [...this.ids].map(([element, id]) => element.replace(/^<\w+/, start => `${start} id="${id}"`))

    return list.length === 0 ? '' : `<defs>${list.join('')}</defs>`
  }
}

/** A shape without its fill. */
export interface FilledShape {
  readonly fill: SvgColor
  readonly element: string
}

/**
 * Puts neighbours of one colour in a group that has it, which makes the file much smaller.
 *
 * @internal
 */
export const writeFilledShapes = (shapes: Iterable<FilledShape>): string => {
  const groups: { paint: string; elements: string[] }[] = []

  for (const { fill, element } of shapes) {
    const paint = writeAttributes(writePaint('fill', fill))

    if (groups.at(-1)?.paint !== paint) groups.push({ paint, elements: [] })

    groups.at(-1)!.elements.push(element)
  }

  return groups.map(({ paint, elements }) => `<g${paint}>${elements.join('')}</g>`).join('')
}
