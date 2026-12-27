/** Browsers hide `crypto.subtle` outside secure contexts, e.g. the lab opened by LAN address on a phone. */
export class InsecureContextError extends Error {
  constructor() {
    super('Labelling works only on the computer, at http://localhost:5174. On the phone, use the speed check.')
    this.name = 'InsecureContextError'
  }
}

/** SHA-256 of the file's contents, in hex: how a reopened video finds its labels. Stays in the lab's IndexedDB. */
export async function hashFile(file: File): Promise<string> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) throw new InsecureContextError()
  const digest = await subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
