/**
 * Age-based reference values used by the engine.
 *
 * GUESSES: these are rough averages to start from, not medical guidance.
 * Review them against public sources (e.g. NHS, Raising Children Network,
 * Israeli Ministry of Health) before launch, and keep them in one place.
 */

interface AgeBand {
  /** Upper bound of the band, in days (exclusive). */
  untilDays: number
  /** Typical minutes between feeds. */
  feedIntervalMin: number
  /** Typical wake window in minutes. */
  wakeWindowMin: number
}

const BANDS: AgeBand[] = [
  { untilDays: 30, feedIntervalMin: 150, wakeWindowMin: 50 },
  { untilDays: 60, feedIntervalMin: 165, wakeWindowMin: 75 },
  { untilDays: 90, feedIntervalMin: 180, wakeWindowMin: 90 },
  { untilDays: 120, feedIntervalMin: 195, wakeWindowMin: 105 },
  { untilDays: 180, feedIntervalMin: 210, wakeWindowMin: 135 },
  { untilDays: 270, feedIntervalMin: 240, wakeWindowMin: 180 },
  { untilDays: Infinity, feedIntervalMin: 240, wakeWindowMin: 210 },
]

export function ageBand(ageDays: number): AgeBand {
  return BANDS.find((b) => ageDays < b.untilDays) ?? BANDS[BANDS.length - 1]
}

/**
 * Commonly reported growth-spurt windows, in days. Timing varies a lot
 * between babies, so the engine only nudges hunger up a little.
 */
const GROWTH_SPURTS: Array<[number, number]> = [
  [7, 14],
  [14, 21],
  [38, 46],
  [85, 95],
  [175, 190],
]

export function inGrowthSpurt(ageDays: number): boolean {
  return GROWTH_SPURTS.some(([from, to]) => ageDays >= from && ageDays <= to)
}

/** How many days ahead the weekly card warns about a growth spurt. */
const SPURT_NOTICE_DAYS = 7

export type GrowthSpurtStatus = 'now' | 'soon' | undefined

export function growthSpurtStatus(ageDays: number): GrowthSpurtStatus {
  if (inGrowthSpurt(ageDays)) return 'now'
  const soon = GROWTH_SPURTS.some(([from]) => from > ageDays && from - ageDays <= SPURT_NOTICE_DAYS)
  return soon ? 'soon' : undefined
}

export interface WeekInfo {
  /** 1-based week of (corrected) age: days 0–6 are week 1. */
  week: number
  /** Whole months, for babies a year and older. */
  months: number
  wakeWindowMin: number
  feedIntervalMin: number
  growthSpurt: GrowthSpurtStatus
}

/** Facts for the "your week" card. The UI picks texts from the content files. */
export function weekInfo(ageDays: number): WeekInfo {
  const band = ageBand(ageDays)
  return {
    week: Math.floor(ageDays / 7) + 1,
    months: Math.floor(ageDays / 30.44),
    wakeWindowMin: band.wakeWindowMin,
    feedIntervalMin: band.feedIntervalMin,
    growthSpurt: growthSpurtStatus(ageDays),
  }
}
