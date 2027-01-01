import { describe, expect, it } from 'vitest'

import { formatReport } from './createProfiler'

const totals = {
  since: 1000,
  frames: 50,
  logic: 100,
  draw: 250,
  worst: 41.6,
  slow: 2
}

describe('formatReport', () => {
  it('shows the average of each part and the slow frames', () => {
    expect(formatReport(totals, 2000, 12.34, 1.414).split('\n')).toEqual([
      'FPS   50',
      'logic 2.0 ms',
      'draw  5.0 ms',
      'gpu   12.3 ms',
      'worst 42 ms',
      'slow  2',
      'res   1.41x'
    ])
  })

  it('says when the browser hides the GPU time', () => {
    expect(formatReport(totals, 2000, null, 2)).toContain('gpu   n/a')
  })
})
