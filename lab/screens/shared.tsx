import type { Video } from '../model'

export const buttonClass =
  'rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-40'
export const quietButtonClass =
  'rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40'
export const panelClass = 'rounded-lg border border-slate-800 bg-slate-900 p-4'

/** Open files for this session only, keyed by their SHA-256. Never stored. */
export type OpenFiles = Map<string, File>

const urls = new WeakMap<File, string>()

/**
 * One blob URL per open file, made once and kept for the session: the App holds every open File
 * until the tab closes anyway, and a blob URL of a File points at the file, not a copy.
 */
export function objectUrl(file: File | undefined): string | undefined {
  if (!file) return undefined
  let url = urls.get(file)
  if (!url) {
    url = URL.createObjectURL(file)
    urls.set(file, url)
  }
  return url
}

/** Short local names (V1, V2…) in the order videos were added; only for this screen, not the export. */
export function videoNames(videos: Video[]): Map<string, string> {
  const ordered = [...videos].sort((a, b) => (a.addedAt ?? 0) - (b.addedAt ?? 0) || a.id.localeCompare(b.id))
  return new Map(ordered.map((v, i) => [v.id, `V${i + 1}`]))
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function seconds(value: number): string {
  return `${value.toFixed(1)} s`
}
