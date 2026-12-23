import { afterEach, describe, expect, it, vi } from 'vitest'

import { createInput } from './input'

afterEach(() => vi.unstubAllGlobals())

describe('createInput', () => {
  it('stops listening after destroy', () => {
    const target = new EventTarget()
    vi.stubGlobal('window', target)
    const press = (key: string) =>
      target.dispatchEvent(Object.assign(new Event('keydown'), { key }))

    const input = createInput()
    press('w')
    expect(input.getAxis()).toEqual({ x: 0, z: -1 })

    input.destroy()
    press('d')
    expect(input.isDown('d')).toBe(false)
  })
})
