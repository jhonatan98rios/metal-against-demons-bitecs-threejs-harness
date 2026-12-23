/**
 * Maximum number of entities the ECS world can hold.
 * This determines the size of SharedArrayBuffer-backed component arrays.
 * Set high enough to accommodate enemies, bullets, particles, etc.
 */
export const MAX_ENTITIES = 100_000

const SAB_SUPPORTED = typeof SharedArrayBuffer !== 'undefined'

/**
 * Lazy SharedArrayBuffer allocation with fallback to plain arrays.
 * This ensures component initialization doesn't crash in environments
 * where SharedArrayBuffer is unavailable (SSR, older browsers, etc.).
 * Once the COOP/COEP headers take effect, SAB is available in the browser.
 */
const createBuffer = (byteLength: number): ArrayBufferLike =>
  SAB_SUPPORTED
    ? new SharedArrayBuffer(byteLength)
    : new ArrayBuffer(byteLength)

const allocated: (Float32Array | Uint8Array | Uint16Array)[] = []

const track = <T extends (typeof allocated)[number]>(array: T): T => {
  allocated.push(array)
  return array
}

export const sab = {
  f32: (n: number) => track(new Float32Array(createBuffer(n * 4))),
  u8: (n: number) => track(new Uint8Array(createBuffer(n * 1))),
  u16: (n: number) => track(new Uint16Array(createBuffer(n * 2)))
}

/**
 * Zeroes every component array. They outlive the world, and a new world reuses
 * the same entity ids — without this an orb could still be flagged as an enemy.
 */
export function clearComponentData(): void {
  for (const array of allocated) array.fill(0)
}
