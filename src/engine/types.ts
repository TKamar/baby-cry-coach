export const NEED_IDS = ['hunger', 'tired', 'burp', 'gas', 'discomfort'] as const
export type NeedId = (typeof NEED_IDS)[number]

export type Lang = 'he' | 'en'
export type Localized = Record<Lang, string>

/** Everything the engine knows about one crying episode. All fields are optional except the baby's age. */
export interface EngineInput {
  /** Corrected age in days (for premature babies: counted from the due date). */
  ageDays: number
  /** Minutes since the last feed, from the log. */
  minutesSinceFeed?: number
  /** Minutes the baby has been awake, from the log. */
  minutesAwake?: number
  /** Sign ids the parent confirmed or the video sensors detected with confidence. */
  signs?: string[]
  /** The sound the parent heard, or undefined for "not sure". */
  heardSound?: NeedId
  /** Red-flag ids the parent marked. Any red flag overrides everything. */
  redFlags?: string[]
  /** Per-baby weight multipliers learned from "what helped" feedback. */
  personalWeights?: Partial<Record<NeedId, number>>
}

export interface NeedScore {
  need: NeedId
  score: number
}

/** Machine-readable reason codes. The UI turns them into text in the current language. */
export type Reason =
  | { kind: 'sign'; sign: string; need: NeedId }
  | { kind: 'sound'; need: NeedId }
  | { kind: 'sinceFeed'; minutes: number }
  | { kind: 'awake'; minutes: number }
  | { kind: 'recentFeed'; minutes: number }
  | { kind: 'growthSpurt' }
  /** This need helped this baby before ("did it help?" answers). */
  | { kind: 'personal'; need: NeedId }

export type EngineResult =
  | { kind: 'emergency'; redFlags: string[] }
  | {
      kind: 'needs'
      primary: NeedId
      secondary: NeedId
      /** 0 to 1, from the gap between the top two needs. */
      confidence: number
      ranking: NeedScore[]
      reasons: Reason[]
    }
