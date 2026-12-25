/**
 * MediaPipe's VIDEO mode rejects a timestamp that is not larger than the last one it saw, for
 * the whole life of a model. Segments restart at their own times, so every frame goes through
 * this clock, which shifts later segments forward when they would go back in time.
 */
export function createClock(): (frameMs: number) => number {
  let last = -Infinity
  let offset = 0
  return (frameMs) => {
    let stamp = offset + frameMs
    if (stamp <= last) {
      offset = last + 1 - frameMs
      stamp = last + 1
    }
    last = stamp
    return stamp
  }
}
