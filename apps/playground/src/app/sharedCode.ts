/** Code in the address, after `#code=`: nothing is sent to a server. */
const PREFIX = '#code='

const toBase64 = (bytes: Uint8Array): string =>
  btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')

const fromBase64 = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), character => character.codePointAt(0)!)

const pipe = async (bytes: Uint8Array<ArrayBuffer>, through: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer())

/** The address of the page with this code in it. */
export const createShareAddress = async (code: string): Promise<string> => {
  const address = new URL(location.href)

  address.hash = PREFIX.slice(1) + toBase64(await pipe(new TextEncoder().encode(code), new CompressionStream('deflate-raw')))

  return address.href
}

/** The code in the address; null without any, or when it is cut short. */
export const readSharedCode = async (): Promise<string | null> => {
  if (!location.hash.startsWith(PREFIX)) return null

  try {
    return new TextDecoder().decode(await pipe(fromBase64(location.hash.slice(PREFIX.length)), new DecompressionStream('deflate-raw')))
  } catch {
    return null
  }
}
