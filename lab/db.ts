import Dexie, { type EntityTable } from 'dexie'
import type { Segment, Video } from './model'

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
