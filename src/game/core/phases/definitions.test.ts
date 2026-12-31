import { existsSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { PHASES } from './definitions'

describe('phase music', () => {
  it.each(PHASES)('$id has a song file', ({ music }) => {
    expect(existsSync(`public${music}`)).toBe(true)
  })

  it('gives each phase its own song', () => {
    expect(new Set(PHASES.map(({ music }) => music)).size).toBe(PHASES.length)
  })
})
