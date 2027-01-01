/** Helpers for state kept in the numeric fields of a component. */

/** Writes the stats of a level into the component of the entity that uses them. */
export function writeStats<K extends string>(
  component: Record<NoInfer<K>, Float32Array>,
  eid: number,
  stats: Record<K, number>
): void {
  for (const stat of Object.keys(stats) as K[])
    component[stat][eid] = stats[stat]
}

/**
 * Adds to a timer kept in a component field. Says when `interval` seconds have
 * passed, at most once per call, and then starts over.
 */
export function tickTimer(
  elapsed: Float32Array,
  eid: number,
  dt: number,
  interval: number
): boolean {
  elapsed[eid] += dt
  // ponytail: tolerance, or ten steps of 0.1 could fall short of 1
  if (elapsed[eid] < interval - 1e-4) return false
  elapsed[eid] = 0
  return true
}
