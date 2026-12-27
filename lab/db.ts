import Dexie, { type EntityTable } from 'dexie'
import { applyLabels, type LabelSet, type Labeller, type Segment, type Video } from './model'

/**
 * The lab's own IndexedDB, on the owner's computer only. Holds labels and scores, never a
 * video, a frame, a sound or a file name. Separate from the app's database.
 */
export const labDb = new Dexie('stage0-lab') as Dexie & {
  videos: EntityTable<Video, 'id'>
  segments: EntityTable<Segment, 'id'>
}

labDb.version(1).stores({
  videos: 'id',
  segments: '++id, videoId',
})

/** Deletes a video and all its segments, labels and results: what a family that withdraws is promised. */
export async function deleteVideo(id: string): Promise<void> {
  await labDb.transaction('rw', labDb.videos, labDb.segments, async () => {
    await labDb.segments.where('videoId').equals(id).delete()
    await labDb.videos.delete(id)
  })
}

/** Deletes every video, segment, label and result in the lab (the end of Stage 0). */
export async function deleteAllLabData(): Promise<void> {
  await labDb.transaction('rw', labDb.videos, labDb.segments, async () => {
    await labDb.segments.clear()
    await labDb.videos.clear()
  })
}

/**
 * Saves one labeller's labels against the segment as stored now, not a copy a screen read earlier:
 * a result written meanwhile (a run going on) is kept, and the lock rules see it.
 */
export async function saveLabels(id: number, who: Labeller, labels: LabelSet): Promise<void> {
  await labDb.transaction('rw', labDb.segments, async () => {
    const segment = await labDb.segments.get(id)
    if (!segment) throw new Error('This segment no longer exists.')
    await labDb.segments.put(applyLabels(segment, who, labels))
  })
}
