import * as THREE from 'three'

const TEXTURE_SIZE = 64
const EMBERS = 36
const EMBER_CEILING = 8

function paint(draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = TEXTURE_SIZE
  const context = canvas.getContext('2d')
  if (context !== null) draw(context)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const haloTexture = () =>
  paint((context) => {
    const half = TEXTURE_SIZE / 2
    const fade = context.createRadialGradient(half, half, 0, half, half, half)
    fade.addColorStop(0, 'rgba(255, 150, 60, 0.75)')
    fade.addColorStop(0.35, 'rgba(255, 90, 20, 0.25)')
    fade.addColorStop(1, 'rgba(255, 60, 0, 0)')
    context.fillStyle = fade
    context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE)
  })

const flameTexture = () =>
  paint((context) => {
    // Three drops, one inside the other: red, orange and almost white.
    const drops = [
      { color: 'rgba(255, 70, 10, 0.75)', size: 1 },
      { color: 'rgba(255, 150, 30, 0.9)', size: 0.72 },
      { color: 'rgba(255, 240, 170, 1)', size: 0.42 }
    ]
    context.filter = 'blur(1.5px)'
    for (const { color, size } of drops) {
      const wide = 15 * size
      const top = 60 - 56 * size
      context.fillStyle = color
      context.beginPath()
      context.moveTo(32, top)
      context.bezierCurveTo(34, 60 - 30 * size, 32 + wide * 1.5, 48, 32, 60)
      context.bezierCurveTo(32 - wide * 1.5, 48, 30, 60 - 30 * size, 32, top)
      context.fill()
    }
  })

function createSprite(map: THREE.Texture, at: THREE.Vector3) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  )
  sprite.position.copy(at)
  return sprite
}

function createEmbers() {
  const places = Float32Array.from({ length: EMBERS * 3 }, (_, i) => {
    if (i % 3 === 1) return Math.random() * EMBER_CEILING
    return i % 3 === 0 ? Math.random() * 14 - 7 : Math.random() * 4 - 1
  })
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(places, 3)
  geometry.setAttribute('position', position)
  const material = new THREE.PointsMaterial({
    color: 0xff7a22,
    size: 0.05,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  const starts = places.slice()
  return {
    points,
    update(time: number) {
      for (const i of Array(EMBERS).keys()) {
        const speed = 0.25 + (i % 5) * 0.09
        const height = (starts[i * 3 + 1] + time * speed) % EMBER_CEILING
        const x = starts[i * 3] + Math.sin(time * 0.7 + i) * 0.25
        position.setXYZ(i, x, height, starts[i * 3 + 2])
      }
      position.needsUpdate = true
    }
  }
}

/** Fire, halos and embers, at the `flame_*` and `glow_*` marks of the model. */
export function createStoreFire(model: THREE.Object3D) {
  const object = new THREE.Group()
  const halo = haloTexture()
  const flame = flameTexture()
  const embers = createEmbers()
  object.add(embers.points)

  const flickers = model.children
    .filter(({ name }) => /^(flame|glow)_/.test(name))
    .map((mark, index) => {
      const size = mark.scale.x
      const isFlame = mark.name.startsWith('flame')
      const glow = createSprite(halo, mark.position)
      object.add(glow)
      const fire = isFlame ? createSprite(flame, mark.position) : null
      if (fire !== null) object.add(fire)
      const haloSize = isFlame ? size * 3.2 : size
      return (time: number) => {
        const wave =
          Math.sin(time * 9 + index * 2.1) * 0.6 +
          Math.sin(time * 23 + index) * 0.4
        glow.scale.setScalar(haloSize * (1 + wave * 0.05))
        fire?.scale.set(size * (1 - wave * 0.05), size * (1 + wave * 0.1), 1)
      }
    })

  return {
    object,
    update(time: number) {
      for (const flicker of flickers) flicker(time)
      embers.update(time)
    }
  }
}
