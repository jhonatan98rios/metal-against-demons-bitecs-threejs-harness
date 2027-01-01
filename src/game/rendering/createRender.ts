import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { createDamageVignette } from './createDamageVignette'
import type { Atmosphere } from '../core/scenarios/atmosphere'
import { ARENA } from '../core/scenarios/definitions'
import { Position } from '../core/shared/components/Position'

// ponytail: the composer draws the scene into its own targets, so antialias on
// the canvas only smooths a full-screen quad — memory and GPU time for nothing
function createWebGLRenderer(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false })
  // ponytail: false = leave the CSS size to the page. A fixed pixel size would
  // overflow when the window shrinks and inflate innerWidth on phones
  renderer.setSize(window.innerWidth, window.innerHeight, false)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.9

  return renderer
}

function createCamera() {
  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    2000
  )

  // ponytail: initial position ≈25% higher & farther than before
  camera.position.set(30, 28, 65)
  camera.lookAt(new THREE.Vector3(30, 0, 10))

  return camera
}

/** Shadow camera that holds the whole arena, whatever the angle of the sun. */
function setupShadow(light: THREE.DirectionalLight) {
  const reach = Math.hypot(ARENA.HALF_X, ARENA.HALF_Z)
  const { camera, mapSize } = light.shadow
  camera.left = camera.bottom = -reach
  camera.right = camera.top = reach
  camera.near = 1
  camera.far = 1100
  mapSize.set(2048, 2048)
  light.shadow.bias = -0.002
  light.castShadow = true
}

function addLights(scene: THREE.Scene, atmosphere: Atmosphere) {
  const { sky, sun, ambient, playerFill, shadows } = atmosphere
  const hemi = new THREE.HemisphereLight(sky.color, sky.ground, sky.intensity)
  hemi.position.set(0, 200, 0)

  const sunLight = new THREE.DirectionalLight(sun.color, sun.intensity)
  sunLight.position.set(...sun.position)
  sunLight.target.position.set(...sun.target)
  if (shadows) setupShadow(sunLight)

  // ponytail: small light that follows the player, so the silhouette never
  // disappears
  const fill = new THREE.PointLight(
    playerFill.color,
    playerFill.intensity,
    40,
    1.5
  )
  fill.position.set(30, 8, 0)

  scene.add(
    hemi,
    sunLight,
    sunLight.target,
    new THREE.AmbientLight(ambient.color, ambient.intensity),
    fill
  )
  return fill
}

/**
 * Blurs the glow at half of the usual size.
 * ponytail: the glow is soft, so the missing detail cannot be seen, and the
 * pixels saved here let weak phones keep a sharper scene
 */
function halveBloom(bloom: UnrealBloomPass) {
  const setSize = bloom.setSize.bind(bloom)
  bloom.setSize = (width, height) => setSize(width / 2, height / 2)
}

function createPostProcessing(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera
) {
  const vignette = createDamageVignette()
  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))

  // ponytail: bloom barely perceptible — only softens emissive / bright highlights
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.15,
    0.4,
    0.85
  )
  halveBloom(bloomPass)
  composer.addPass(bloomPass)
  // ponytail: vignette after bloom, before output — only darkens edges on damage
  composer.addPass(vignette)
  composer.addPass(new OutputPass())

  return { composer, damageVignette: vignette }
}

export const createFollowCamera = (
  camera: THREE.PerspectiveCamera,
  getPlayerEid: () => number,
  offset = new THREE.Vector3(0, 20, 50),
  smooth = 0.05
) => {
  const targetPos = new THREE.Vector3()
  return () => {
    const eid = getPlayerEid()
    if (!eid) return
    targetPos.set(Position.x[eid], Position.y[eid], Position.z[eid]).add(offset)
    camera.position.lerp(targetPos, smooth)
    camera.lookAt(Position.x[eid], Position.y[eid], Position.z[eid])
  }
}

// ponytail: the camera aspect and the canvas must change together with the
// composer, otherwise the picture is stretched
function createResizer(
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  composer: EffectComposer
) {
  return () => {
    const { innerWidth, innerHeight } = window
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth, innerHeight, false)
    composer.setSize(innerWidth, innerHeight)
  }
}

const disposeMaterial = (material: THREE.Material) => {
  for (const value of Object.values(material))
    if (value instanceof THREE.Texture) value.dispose()
  material.dispose()
}

/** Frees the GPU memory. The canvas stays usable for the next game. */
function destroyRender(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  composer: EffectComposer
) {
  scene.traverse((object) => {
    if (object instanceof THREE.InstancedMesh) object.dispose()
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite))
      return
    const { geometry, material } = object as THREE.Mesh
    geometry.dispose()
    ;[material].flat().forEach(disposeMaterial)
  })
  composer.passes.forEach((pass) => pass.dispose())
  composer.dispose()
  renderer.dispose()
}

export const createRender = (
  canvas: HTMLCanvasElement,
  atmosphere: Atmosphere
) => {
  const renderer = createWebGLRenderer(canvas)
  // ponytail: nothing that casts a shadow moves, so the shadow map is drawn only
  // when `refreshShadows` asks for it
  renderer.shadowMap.enabled = atmosphere.shadows
  renderer.shadowMap.autoUpdate = false

  const scene = new THREE.Scene()

  scene.background = new THREE.Color(atmosphere.haze)
  scene.fog = new THREE.Fog(atmosphere.haze, ...atmosphere.hazeRange)

  const camera = createCamera()

  const playerFill = addLights(scene, atmosphere)

  const { composer, damageVignette } = createPostProcessing(
    renderer,
    scene,
    camera
  )

  return {
    renderer,
    scene,
    camera,
    composer,
    playerFill,
    playerFillForward: atmosphere.playerFill.forward,
    damageVignette,
    getPixelRatio: () => renderer.getPixelRatio(),
    setPixelRatio: (ratio: number) => {
      renderer.setPixelRatio(ratio)
      composer.setPixelRatio(ratio)
    },
    resize: createResizer(renderer, camera, composer),
    refreshShadows: () => {
      renderer.shadowMap.needsUpdate = true
    },
    destroy: () => destroyRender(renderer, scene, composer)
  }
}
