/** The browser cannot play this file (for example an iPhone HEVC original on Windows). */
export class VideoNotPlayableError extends Error {
  constructor() {
    super("This browser can't open this video. Videos sent by WhatsApp usually work; iPhone originals (HEVC) may need converting first.")
    this.name = 'VideoNotPlayableError'
  }
}

/** A muted, off-screen video element for `file`, ready on its first frame. Rejects within `timeoutMs`. */
export function openVideo(file: File, timeoutMs = 10_000): Promise<HTMLVideoElement> {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  const url = URL.createObjectURL(file)
  return new Promise((resolve, reject) => {
    const fail = () => {
      clearTimeout(timer)
      video.removeAttribute('src')
      URL.revokeObjectURL(url)
      reject(new VideoNotPlayableError())
    }
    const timer = setTimeout(fail, timeoutMs)
    video.onerror = fail
    video.onloadeddata = () => {
      clearTimeout(timer)
      if (video.videoWidth === 0 || !Number.isFinite(video.duration)) fail()
      else resolve(video)
    }
    video.src = url
  })
}

/** Releases what `openVideo` took. */
export function closeVideo(video: HTMLVideoElement): void {
  const url = video.src
  video.removeAttribute('src')
  video.load()
  if (url.startsWith('blob:')) URL.revokeObjectURL(url)
}

function seek(video: HTMLVideoElement, time: number, timeoutMs = 5_000): Promise<void> {
  if (Math.abs(video.currentTime - time) < 1e-6 && video.readyState >= 2) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      video.removeEventListener('seeked', done)
      reject(new VideoNotPlayableError())
    }, timeoutMs)
    function done() {
      clearTimeout(timer)
      resolve()
    }
    video.addEventListener('seeked', done, { once: true })
    video.currentTime = time
  })
}

/**
 * Seeks to each frame time of the segment and yields it, in seconds from the segment start,
 * once the frame is shown. Never seeks past the end of the video.
 */
export async function* framesAt(video: HTMLVideoElement, startSec: number, lengthSec: number, fps: number): AsyncGenerator<number> {
  const count = Math.floor(lengthSec * fps)
  const last = Math.max(0, video.duration - 0.001)
  for (let i = 0; i < count; i++) {
    const t = i / fps
    await seek(video, Math.min(startSec + t, last))
    yield t
  }
}
