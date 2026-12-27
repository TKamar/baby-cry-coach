import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { deleteAllLabData, deleteVideo, labDb, saveLabels } from './db'
import { LabelsLockedError, type LabelSet, type Segment, type SegmentResult, type Video } from './model'
import { SENSOR_SIGN_IDS } from '../src/sensors'

const video = (id: string): Video => ({ id, family: 'F2', source: 'friend', ageBand: '0-3', durationSec: 30 })
const segment = (videoId: string, startSec = 0): Segment => ({ videoId, startSec, lengthSec: 10, adultInView: false, labels: {} })
const labels = (crying: boolean): LabelSet => ({ signs: Object.fromEntries(SENSOR_SIGN_IDS.map((id) => [id, 'absent'])) as LabelSet['signs'], crying })
const result = { scores: { 10: {}, 5: {} }, found: { face: 1, hands: 1, pose: 1 }, cry: 0, loudnessDb: null, msPerFrame: { face: 1, hands: 1, pose: 1 } } as unknown as SegmentResult

beforeEach(async () => {
  await labDb.segments.clear()
  await labDb.videos.clear()
})

describe('deleteVideo', () => {
  it("removes a video with all its segments, labels and results, and nothing of other videos (a family withdraws)", async () => {
    await labDb.videos.bulkAdd([video('a'), video('b')])
    await labDb.segments.bulkAdd([{ ...segment('a'), labels: { A: labels(true) }, result }, segment('a', 12), segment('b')])
    await deleteVideo('a')
    expect(await labDb.videos.toArray()).toEqual([video('b')])
    expect((await labDb.segments.toArray()).map((s) => s.videoId)).toEqual(['b'])
  })
})

describe('deleteAllLabData', () => {
  it('empties the lab: every video, segment, label and result', async () => {
    await labDb.videos.add(video('a'))
    await labDb.segments.add(segment('a'))
    await deleteAllLabData()
    expect(await labDb.videos.count()).toBe(0)
    expect(await labDb.segments.count()).toBe(0)
  })
})

describe('saveLabels', () => {
  it('saves against the segment as stored now, so a result written after the screen read it is kept', async () => {
    const id = (await labDb.segments.add({ ...segment('a'), labels: { A: labels(true) } }))!
    await labDb.segments.update(id, { result })
    await saveLabels(id, 'B', labels(false))
    const saved = await labDb.segments.get(id)
    expect(saved?.result).toEqual(result)
    expect(saved?.labels.B?.crying).toBe(false)
  })

  it("refuses A's change once a result has been written, even if the screen has not seen the result yet", async () => {
    const id = (await labDb.segments.add({ ...segment('a'), labels: { A: labels(true) } }))!
    await labDb.segments.update(id, { result })
    await expect(saveLabels(id, 'A', labels(false))).rejects.toBeInstanceOf(LabelsLockedError)
    expect((await labDb.segments.get(id))?.labels.A?.crying).toBe(true)
  })
})
