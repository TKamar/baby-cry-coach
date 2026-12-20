import needsData from './needs.json'
import combinationsData from './combinations.json'
import signsData from './signs.json'
import redFlagsData from './redFlags.json'
import weeksData from './weeks.json'
import type { Localized, NeedId } from '../engine/types'

export interface Need {
  id: NeedId
  sound: Localized
  name: Localized
  hear: Localized
  signs: string[]
  firstAction: Localized
  tips: Localized[]
}

export interface Sign {
  id: string
  label: Localized
  weights: Partial<Record<NeedId, number>>
}

export interface RedFlag {
  id: string
  label: Localized
}

export const needs = needsData.needs as Need[]
export const signs = signsData.signs as Sign[]
export const redFlags = redFlagsData.redFlags as RedFlag[]
export const emergencyNumber = redFlagsData.emergencyNumber

export function getNeed(id: NeedId): Need {
  const need = needs.find((n) => n.id === id)
  if (!need) throw new Error(`Unknown need: ${id}`)
  return need
}

export function getSign(id: string): Sign | undefined {
  return signs.find((s) => s.id === id)
}

interface MilestoneRange {
  /** First week (0-based weeks of age) the range applies from. Ranges are sorted. */
  fromWeeks: number
  items: Localized[]
}

const milestoneRanges = weeksData.milestones as MilestoneRange[]
export const safeSleepTips = weeksData.safeSleep as Localized[]

/** Milestones many babies reach around this age. `ageWeeks` counts whole weeks from 0. */
export function milestonesFor(ageWeeks: number): Localized[] {
  let found = milestoneRanges[0]
  for (const range of milestoneRanges) if (ageWeeks >= range.fromWeeks) found = range
  return found.items
}

/** One safe-sleep tip per week, in rotation. */
export function safeSleepTipFor(ageWeeks: number): Localized {
  return safeSleepTips[ageWeeks % safeSleepTips.length]
}

type Combinations = Record<NeedId, Record<NeedId, Localized[]>>
const combinations = combinationsData as unknown as Combinations

/** Ordered action steps for a primary need and a secondary need. */
export function actionSteps(primary: NeedId, secondary: NeedId): Localized[] {
  return combinations[primary][secondary]
}
