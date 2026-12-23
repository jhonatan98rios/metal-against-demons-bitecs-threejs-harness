import { createWorld } from 'bitecs'
import { expect, it, vi } from 'vitest'

import { XP } from '../shared/components/XP'
import { createLevelUpSystem, runXpRequirement } from './levelUpSystem'

const PLAYER = 1

it('raises one level per update and carries the leftover XP over', () => {
  const world = Object.assign(createWorld(), { playerEid: PLAYER })
  XP.level[PLAYER] = 1
  XP.next[PLAYER] = runXpRequirement(1)
  XP.current[PLAYER] = 260
  const onLevelUp = vi.fn()
  const system = createLevelUpSystem(world, onLevelUp)

  system.update()
  expect(onLevelUp).toHaveBeenCalledTimes(1)
  expect([XP.level[PLAYER], XP.current[PLAYER]]).toEqual([2, 160])

  system.update()
  expect(onLevelUp).toHaveBeenCalledTimes(2)
  expect([XP.level[PLAYER], XP.current[PLAYER]]).toEqual([3, 10])

  system.update()
  expect(onLevelUp).toHaveBeenCalledTimes(2)
})
