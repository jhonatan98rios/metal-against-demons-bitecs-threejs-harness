const TIME_ELAPSED_EXT = 0x88bf
// ponytail: once a second — writing the page more often could cause the very
// stutter this is here to find
const REPORT_MS = 1000
/** A frame this late missed at least one refresh of a 60 Hz screen. */
const SLOW_FRAME_MS = 25

interface Screen {
  getContext: () => WebGLRenderingContext | WebGL2RenderingContext
  getPixelRatio: () => number
}

interface Profiler {
  frameStart(): void
  logicDone(): void
  frameDone(): void
  destroy(): void
}

interface Totals {
  since: number
  frames: number
  logic: number
  draw: number
  worst: number
  slow: number
}

const emptyTotals = (since: number): Totals => ({
  since,
  frames: 0,
  logic: 0,
  draw: 0,
  worst: 0,
  slow: 0
})

/** The text of the overlay. `gpu` is null where the browser hides it. */
export function formatReport(
  totals: Totals,
  now: number,
  gpu: number | null,
  pixelRatio: number
): string {
  const { since, frames, logic, draw, worst, slow } = totals
  const count = Math.max(1, frames)
  return [
    `FPS   ${((frames * 1000) / (now - since)).toFixed(0)}`,
    `logic ${(logic / count).toFixed(1)} ms`,
    `draw  ${(draw / count).toFixed(1)} ms`,
    `gpu   ${gpu === null ? 'n/a' : `${gpu.toFixed(1)} ms`}`,
    `worst ${worst.toFixed(0)} ms`,
    `slow  ${slow}`,
    `res   ${pixelRatio.toFixed(2)}x`
  ].join('\n')
}

/** Times the GPU, one frame at a time. Results arrive some frames later. */
function createGpuTimer(gl: WebGL2RenderingContext) {
  const supported = gl.getExtension('EXT_disjoint_timer_query_webgl2') !== null
  const query = supported ? gl.createQuery() : null
  const state: {
    phase: 'idle' | 'timing' | 'waiting'
    last: number | null
  } = { phase: 'idle', last: null }

  return {
    begin() {
      if (!query || state.phase !== 'idle') return
      gl.beginQuery(TIME_ELAPSED_EXT, query)
      state.phase = 'timing'
    },
    end() {
      if (state.phase !== 'timing') return
      gl.endQuery(TIME_ELAPSED_EXT)
      state.phase = 'waiting'
    },
    poll() {
      if (!query || state.phase !== 'waiting') return
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return
      const nanoseconds = gl.getQueryParameter(query, gl.QUERY_RESULT) as number
      state.last = nanoseconds / 1e6
      state.phase = 'idle'
    },
    last: () => state.last,
    destroy: () => gl.deleteQuery(query)
  }
}

function createPanel(): HTMLPreElement {
  const panel = document.createElement('pre')
  Object.assign(panel.style, {
    position: 'fixed',
    top: '80px',
    left: '16px',
    width: '120px',
    height: '115px',
    margin: '0',
    padding: '4px 6px',
    boxSizing: 'border-box',
    font: '12px/15px monospace',
    color: '#0f0',
    background: 'rgba(0, 0, 0, 0.7)',
    pointerEvents: 'none',
    zIndex: '20',
    // ponytail: keeps the layout of its text away from the rest of the page
    contain: 'strict'
  })
  document.body.appendChild(panel)
  return panel
}

/** Frame times on the screen, for phones without a debugger. */
function createProfiler(screen: Screen): Profiler {
  const gl = screen.getContext() as WebGL2RenderingContext
  const panel = createPanel()
  const gpu = createGpuTimer(gl)
  const mark = { start: performance.now(), logic: 0 }
  const current = { totals: emptyTotals(mark.start) }

  return {
    frameStart() {
      const now = performance.now()
      const gap = now - mark.start
      const { totals } = current
      totals.worst = Math.max(totals.worst, gap)
      if (gap > SLOW_FRAME_MS) totals.slow += 1
      mark.start = now
      gpu.poll()
      if (now - totals.since < REPORT_MS) return
      panel.textContent = formatReport(
        totals,
        now,
        gpu.last(),
        screen.getPixelRatio()
      )
      current.totals = emptyTotals(now)
    },
    logicDone() {
      mark.logic = performance.now()
      current.totals.logic += mark.logic - mark.start
      gpu.begin()
    },
    frameDone() {
      gpu.end()
      current.totals.draw += performance.now() - mark.logic
      current.totals.frames += 1
    },
    destroy() {
      gpu.destroy()
      panel.remove()
    }
  }
}

/** The profiler, when the address has `perf` in it. */
export const setupProfiler = (screen: Screen) =>
  new URLSearchParams(window.location.search).has('perf')
    ? createProfiler(screen)
    : null
