import { afterEach, describe, expect, it, vi } from 'vitest'

import { enterFullscreen, onFullscreenExit } from './fullscreen'

afterEach(() => vi.unstubAllGlobals())

const stubDocument = (requestFullscreen?: () => Promise<void>) => {
  const doc = Object.assign(new EventTarget(), {
    fullscreenElement: null as object | null,
    documentElement: { requestFullscreen }
  })
  vi.stubGlobal('document', doc)
  return doc
}

describe('fullscreen', () => {
  it('does nothing in a browser without support', () => {
    stubDocument()
    expect(enterFullscreen).not.toThrow()
  })

  it('goes on when the browser refuses', async () => {
    const request = vi.fn(() => Promise.reject(new TypeError('no gesture')))
    stubDocument(request)
    enterFullscreen()
    await Promise.resolve()
    expect(request).toHaveBeenCalledOnce()
  })

  it('reports leaving, not entering', () => {
    const doc = stubDocument()
    const onExit = vi.fn()
    const stop = onFullscreenExit(onExit)
    const change = (element: object | null) => {
      doc.fullscreenElement = element
      doc.dispatchEvent(new Event('fullscreenchange'))
    }
    change({})
    expect(onExit).not.toHaveBeenCalled()
    change(null)
    expect(onExit).toHaveBeenCalledOnce()
    stop()
    change(null)
    expect(onExit).toHaveBeenCalledOnce()
  })
})
