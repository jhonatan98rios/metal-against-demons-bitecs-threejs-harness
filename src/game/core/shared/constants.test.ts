import { describe, expect, it } from 'vitest'

import { Enemy } from '../enemies/components/Enemy'
import { Position } from './components/Position'
import { clearComponentData } from './constants'

describe('clearComponentData', () => {
  it('drops the data a previous world left behind', () => {
    Enemy.isEnemy[7] = 1
    Position.x[7] = 12
    clearComponentData()
    expect(Enemy.isEnemy[7]).toBe(0)
    expect(Position.x[7]).toBe(0)
  })
})
