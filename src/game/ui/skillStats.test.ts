import { describe, expect, it } from 'vitest'

import { compareStats } from './skillStats'

const LEVEL_1 = 'Fires a bolt.\nDamage: 10\nInterval: 1.00s'
const LEVEL_2 =
  'Fires a bolt.\nDamage: 15\nInterval: 1.00s\n\nAt Lv.2:\ndamage: +5'

describe('skill stats on level-up', () => {
  it('shows the old value only of the stats that change', () => {
    expect(compareStats(LEVEL_2, LEVEL_1)).toEqual([
      { label: 'Damage', value: '15', before: '10' },
      { label: 'Interval', value: '1.00s' }
    ])
  })

  it('has nothing to compare for a new skill', () => {
    expect(compareStats(LEVEL_1)).toEqual([
      { label: 'Damage', value: '10' },
      { label: 'Interval', value: '1.00s' }
    ])
  })
})
