import { addComponent, addEntity, createWorld } from 'bitecs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Active } from '../core/shared/components/Active'
import { Animation } from '../core/shared/components/Animation'
import { Position } from '../core/shared/components/Position'
import { Velocity } from '../core/shared/components/Velocity'
import { createWorkerPool } from './createWorkerPool'
import type { WorkerMessage } from './types'

// the pool looks for Worker when its module loads, so this runs before it
const postMessage = vi.hoisted(() => {
  const spy = vi.fn<(message: unknown) => void>()
  vi.stubGlobal(
    'Worker',
    class {
      postMessage = spy
      terminate() {}
    }
  )
  return spy
})

function setup(entityCount: number) {
  const world = createWorld()
  const eids = Array.from({ length: entityCount }, () => {
    const eid = addEntity(world)
    addComponent(world, eid, Animation)
    Active.isActive[eid] = 1
    Position.x[eid] = 0
    Velocity.x[eid] = 4
    return eid
  })
  const pool = createWorkerPool(world)
  postMessage.mockClear() // the init messages
  return { pool, eids }
}

describe('createWorkerPool', () => {
  beforeEach(() => postMessage.mockClear())

  it('moves a normal horde on the main thread, without messages', () => {
    const { pool, eids } = setup(300)
    pool.update(0.5)
    expect(postMessage).not.toHaveBeenCalled()
    expect(eids.every((eid) => Position.x[eid] === 2)).toBe(true)
  })

  it('shares a huge horde between the workers', () => {
    const { pool } = setup(2000)
    pool.update(0.5)
    const counts = postMessage.mock.calls.map(([message]) => {
      const sent = message as WorkerMessage
      return sent.type === 'update' ? sent.count : 0
    })
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(2000)
  })
})
