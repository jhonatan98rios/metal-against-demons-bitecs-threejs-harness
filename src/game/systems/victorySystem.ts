import { Not, query, World } from 'bitecs'
import { Boss } from '../core/enemies/components/Boss'
import { Enemy } from '../core/enemies/components/Enemy'
import { ENDLESS, Spawner } from '../core/enemies/components/Spawner'
import { Inactive } from '../core/shared/components/Inactive'

/**
 * Victory when no target is alive and none is still to come. The target is the
 * boss in a boss phase, and every enemy in the others.
 */
export function createVictorySystem(
  world: World,
  onVictory: () => void,
  isBossPhase = false
) {
  const target = isBossPhase ? Boss : Enemy
  // ponytail: an endless horde never finishes, so it cannot hold the victory
  const isSpawnPending = () =>
    query(world, [Spawner]).some((eid) => Spawner.total[eid] !== ENDLESS)

  return {
    update() {
      if (isSpawnPending()) return
      if (query(world, [target, Not(Inactive)]).length === 0) onVictory()
    }
  }
}
