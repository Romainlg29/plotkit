/**
 * Keys to hold or to press, as `KeyboardEvent.key` names them: `'Shift'`, `'z'`, `'ArrowLeft'`, `'Space'`. Join several
 * with a plus, `'Control+Shift'`; `'Mod'` is Control or Command.
 */
export type KeyCombination =
  | 'Shift'
  | 'Alt'
  | 'Control'
  | 'Meta'
  | 'Mod'
  | 'Space'
  | 'Escape'
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'ArrowUp'
  | 'ArrowDown'
  | (string & Record<never, never>)

/** One combination, or several of which any will do. */
export type KeyBinding = KeyCombination | readonly KeyCombination[]

/** What a mouse, a wheel or a key event says of the modifiers. */
type ModifierState = Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>

const MODIFIERS = new Set(['shift', 'alt', 'control', 'meta', 'mod'])

/** A plus with something after it: the last one can be the plus key itself. */
const SEPARATOR = /\+(?=.)/

const parsed = new Map<string, readonly string[]>()

const parse = (combination: string): readonly string[] => {
  let names = parsed.get(combination)

  if (names === undefined) {
    names = combination.split(SEPARATOR).map(name => (name === ' ' ? 'space' : name.trim().toLowerCase()))
    if (names.includes('')) throw new Error(`"${combination}" names no key. Write it as "Shift", "z" or "Control+Shift".`)

    parsed.set(combination, names)
  }

  return names
}

const listCombinations = (binding: KeyBinding): readonly string[] => (typeof binding === 'string' ? [binding] : binding)

/** Whether a key goes by a name: what it types, or its place on the keyboard, as Alt changes what a letter types on a Mac. */
const isNamed = (key: string, code: string, name: string): boolean => {
  const typed = key === ' ' ? 'space' : key.toLowerCase()

  return typed === name || code.toLowerCase() === name || (name.length === 1 && code.toLowerCase() === `key${name}`)
}

const isModifierHeld = (event: ModifierState, name: string): boolean => {
  switch (name) {
    case 'shift':
      return event.shiftKey
    case 'alt':
      return event.altKey
    case 'control':
      return event.ctrlKey
    case 'meta':
      return event.metaKey
    default:
      return event.ctrlKey || event.metaKey
  }
}

/** The keys held down, by where they are on the keyboard. */
type HeldKeys = ReadonlyMap<string, string>

const isHeld = (event: ModifierState, held: HeldKeys, name: string): boolean => {
  if (MODIFIERS.has(name)) return isModifierHeld(event, name)

  for (const [code, key] of held) if (isNamed(key, code, name)) return true

  return false
}

/**
 * How many keys of a binding are held, when all of one of its combinations are; -1 when none is. A binding left out is
 * always held, with no key. More keys than it asks for do not matter.
 *
 * @internal
 */
export const countHeldKeys = (binding: KeyBinding | undefined, event: ModifierState, held: HeldKeys): number => {
  if (binding === undefined) return 0

  let most = -1

  for (const combination of listCombinations(binding)) {
    const names = parse(combination)

    if (names.length > most && names.every(name => isHeld(event, held, name))) most = names.length
  }

  return most
}

/** Whether Control, Alt and Command are held exactly as asked, so that Control+Z is not taken for Z. */
const hasSameModifiers = (event: ModifierState, names: readonly string[]): boolean => {
  if (event.altKey !== names.includes('alt') || (names.includes('shift') && !event.shiftKey)) return false

  if (names.includes('mod')) return event.ctrlKey || event.metaKey

  return event.ctrlKey === names.includes('control') && event.metaKey === names.includes('meta')
}

/**
 * Whether pressing a key completes a binding.
 *
 * @internal
 */
export const isPressOf = (binding: KeyBinding | undefined, event: KeyboardEvent): boolean => {
  if (binding === undefined) return false

  return listCombinations(binding).some(combination => {
    const names = parse(combination)
    const key = names.at(-1)!

    if (!isNamed(event.key, event.code, key) || !hasSameModifiers(event, names)) return false

    // A symbol such as + may need Shift to be typed at all; a letter does not
    return !event.shiftKey || names.includes('shift') || !/^[a-z]$/.test(key)
  })
}
