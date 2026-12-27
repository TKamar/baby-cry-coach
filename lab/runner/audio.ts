/** YAMNet's native rate: decoding straight to it saves memory and a resampling step. */
export const SAMPLE_RATE = 16000

/** The mean of the channels over [start, end), clamped to the data. */
export function mixToMono(channels: Float32Array[], start: number, end: number): Float32Array {
  if (channels.length === 0) return new Float32Array(0)
  const length = channels[0].length
  const from = Math.max(0, Math.min(Math.floor(start), length))
  const to = Math.max(from, Math.min(Math.floor(end), length))
  const mono = new Float32Array(to - from)
  for (const channel of channels) {
    for (let i = from; i < to; i++) mono[i - from] += channel[i] / channels.length
  }
  return mono
}

const decoded = new WeakMap<File, Promise<AudioBuffer | null>>()

/**
 * The file's sound at 16 kHz, decoded once per file. Null when the browser cannot decode it
 * or the video has no sound track. The file is read in memory only; nothing is stored.
 */
export function decodeAudio(file: File): Promise<AudioBuffer | null> {
  let pending = decoded.get(file)
  if (!pending) {
    pending = (async () => {
      try {
        const context = new OfflineAudioContext(1, 1, SAMPLE_RATE)
        return await context.decodeAudioData(await file.arrayBuffer())
      } catch {
        return null
      }
    })()
    decoded.set(file, pending)
  }
  return pending
}
