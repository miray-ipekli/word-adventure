// Pip, the parrot who travels with every explorer. Pip grows with what the explorer has really
// learned: the number of strong items (words and phrases recalled right on three different days),
// not XP, so fast tapping does not make Pip grow and a missed day never makes Pip sad.
import { STRONG_BOX } from './srs.js'

export const MASCOT_NAME = 'Pip'

// `from` is the number of strong items a stage starts at.
export const STAGES = [
  { id: 'egg', from: 0 },
  { id: 'chick', from: 3 },
  { id: 'young', from: 25 },
  { id: 'captain', from: 75 },
]

export function strongCount(profile) {
  return Object.values(profile?.cards ?? {}).filter((c) => c && c.box >= STRONG_BOX).length
}

// Where Pip is: the stage, how many strong items are still needed for the next one, and how far
// along the way the explorer is (0–1; 1 at the last stage).
export function mascotStage(strong) {
  let index = 0
  while (index + 1 < STAGES.length && strong >= STAGES[index + 1].from) index++
  const stage = STAGES[index]
  const next = STAGES[index + 1] ?? null
  return {
    id: stage.id,
    index,
    next: next?.id ?? null,
    toNext: next ? next.from - strong : 0,
    progress: next ? (strong - stage.from) / (next.from - stage.from) : 1,
  }
}

// Combo celebrations grow at 3, 5 and 10 right answers in a row. Returns the tier reached exactly
// at this combo (0 when the combo is not on a milestone).
export const COMBO_TIERS = [3, 5, 10]
export function comboMilestone(combo) {
  return COMBO_TIERS.indexOf(combo) + 1
}
