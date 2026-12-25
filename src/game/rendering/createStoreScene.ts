import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

import { createStoreEntrance } from './createStoreEntrance'
import { createStoreFire } from './createStoreFire'
import { frameStore } from './storeCamera'
import { trackVisitor, type Aim } from './storeMotion'

const STORE_MODEL = '/store/store.glb'

/** Space that belongs to an item on the shelf, around the base of its model. */
const SLOT = { width: 1.12, above: 0.84, below: 0.24, front: 0.35 }
/** The light is already in the textures, so 30 frames per second is plenty. */
const FRAME_MS = 1000 / 31
const MAX_PIXEL_RATIO = 2
/** Time the camera takes to look up from the floor to the shelf. */
const ENTRANCE_MS = 2600
/** A slow frame does not eat a piece of the entrance. */
const LONGEST_STEP_MS = 100

export interface StoreScene {
  /** Lifts one item from the shelf, or none. */
  highlight(id: string | null): void
  destroy(): void
}

interface StoreSceneOptions {
  canvas: HTMLCanvasElement
  /** Element placed over each item, by item id. */
  slots: ReadonlyMap<string, HTMLElement>
  /** The model is there and the camera starts to look up. */
  onReady: () => void
  /** The camera reached the shelf and the slots are in place. */
  onArrive: () => void
  onError: () => void
}

type Items = ReadonlyMap<string, THREE.Object3D>

/** The model has no lights: its textures already carry them. */
function applyBakedLight(model: THREE.Object3D, anisotropy: number) {
  const materials = new Map<THREE.Material, THREE.MeshBasicMaterial>()
  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    const source = child.material as THREE.MeshStandardMaterial
    const baked =
      materials.get(source) ?? new THREE.MeshBasicMaterial({ map: source.map })
    if (baked.map !== null) baked.map.anisotropy = anisotropy
    materials.set(source, baked)
    child.material = baked
  })
}

function findItems(model: THREE.Object3D, ids: Iterable<string>): Items {
  return new Map(
    [...ids].flatMap((id) => {
      const item = model.getObjectByName(`item_${id}`)
      return item === undefined ? [] : [[id, item] as const]
    })
  )
}

/** Puts the elements of the page over the items they stand for. */
function createSlotPlacer(
  items: Items,
  slots: ReadonlyMap<string, HTMLElement>,
  camera: THREE.Camera
) {
  const homes = new Map([...items].map(([id, i]) => [id, i.position.clone()]))
  const corner = new THREE.Vector3()
  return (width: number, height: number) => {
    const project = (home: THREE.Vector3, x: number, y: number) => {
      corner.set(home.x + x, home.y + y, home.z + SLOT.front).project(camera)
      return [
        ((corner.x + 1) / 2) * width,
        ((1 - corner.y) / 2) * height
      ] as const
    }
    for (const [id, home] of homes) {
      const slot = slots.get(id)
      if (slot === undefined) continue
      const [left, top] = project(home, -SLOT.width / 2, SLOT.above)
      const [right, bottom] = project(home, SLOT.width / 2, -SLOT.below)
      slot.style.transform = `translate(${left}px, ${top}px)`
      slot.style.width = `${right - left}px`
      slot.style.height = `${bottom - top}px`
    }
  }
}

function animateItems(items: Items, active: string, time: number) {
  for (const [id, item] of items) {
    const isActive = id === active
    const scale = THREE.MathUtils.lerp(item.scale.x, isActive ? 1.12 : 1, 0.25)
    item.scale.setScalar(scale)
    item.rotation.y = Math.sin(time * 2.4) * (scale - 1) * 2
  }
}

function disposeAll(root: THREE.Object3D) {
  root.traverse((child) => {
    const { geometry, material } = child as Partial<THREE.Mesh>
    geometry?.dispose()
    for (const each of [material ?? []].flat()) {
      ;(each as THREE.MeshBasicMaterial).map?.dispose()
      each.dispose()
    }
  })
}

function fitCanvas(renderer: THREE.WebGLRenderer) {
  const { clientWidth: width, clientHeight: height } = renderer.domElement
  const size = renderer.getSize(new THREE.Vector2())
  if (size.x !== width || size.y !== height) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO))
    renderer.setSize(width, height, false)
  }
  return { width, height }
}

/** Everything that happens in one frame, once the model is there. */
function createDraw(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  model: THREE.Object3D,
  slots: ReadonlyMap<string, HTMLElement>
) {
  applyBakedLight(model, renderer.capabilities.getMaxAnisotropy())
  const camera = new THREE.PerspectiveCamera()
  const items = findItems(model, slots.keys())
  const fire = createStoreFire(model)
  renderer.localClippingEnabled = true
  scene.add(model, createStoreEntrance(model), fire.object)
  const placeSlots = createSlotPlacer(items, slots, camera)
  const view = { sway: 0, tilt: 0, entered: 0 }

  return (time: number, aim: Aim, entered: number, active: string) => {
    const screen = fitCanvas(renderer)
    view.sway += (aim.x - view.sway) * 0.08
    view.tilt += (aim.y - view.tilt) * 0.08
    view.entered = entered
    frameStore(camera, screen, view)
    // Before that the items are out of the screen, some behind the camera.
    if (entered === 1) placeSlots(screen.width, screen.height)
    animateItems(items, active, time)
    fire.update(time)
    renderer.render(scene, camera)
  }
}

const loadModel = () =>
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(STORE_MODEL)

/**
 * Draws the store behind the page. Throws when the browser has no WebGL; a
 * model that fails to load calls `onError`.
 */
export function createStoreScene(options: StoreSceneOptions): StoreScene {
  const { canvas, slots, onReady, onArrive, onError } = options
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const visitor = still ? null : trackVisitor()
  const abort = new AbortController()
  const state = { active: '', last: 0, entered: still ? 1 : 0, arrived: false }

  const start = (model: THREE.Object3D) => {
    const draw = createDraw(renderer, scene, model, slots)
    renderer.setAnimationLoop((now: number) => {
      const step = now - state.last
      if (step < FRAME_MS) return
      state.last = now
      const aim = visitor?.aim ?? { x: 0, y: 0 }
      draw(still ? 0 : now / 1000, aim, state.entered, state.active)
      if (state.entered === 1 && !state.arrived) {
        state.arrived = true
        onArrive()
      }
      const progress = Math.min(step, LONGEST_STEP_MS) / ENTRANCE_MS
      state.entered = Math.min(state.entered + progress, 1)
    })
    onReady()
  }

  loadModel()
    .then(({ scene: model }) => {
      if (abort.signal.aborted) disposeAll(model)
      else start(model)
    })
    .catch(() => {
      if (!abort.signal.aborted) onError()
    })

  return {
    highlight(id) {
      state.active = id ?? ''
    },
    destroy() {
      abort.abort()
      visitor?.destroy()
      renderer.setAnimationLoop(null)
      disposeAll(scene)
      renderer.dispose()
    }
  }
}
