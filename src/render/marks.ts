const QUARTILES = [0.25, 0.5, 0.75]

export const MARK_LEVELS = [1, 3, 4, 0, 2, 3, 1, 0, 2]

export const levelsOf = (days: readonly number[]) => {
  const active = days.filter((count) => count > 0).sort((a, b) => a - b)
  const limits = QUARTILES.map((share) => active[Math.floor(share * (active.length - 1))] ?? 0)
  return (count: number) => (count > 0 ? 1 + limits.filter((limit) => count > limit).length : 0)
}
