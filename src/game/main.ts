import * as THREE from 'three'

import { setupWorld } from './core/bootstrap/setup'
import { createEnemyPool } from './core/enemies/pool/enemyPool'
import { createBoidsSystem } from './core/enemies/systems/boidsSystem'
import { createEnemyDeathSystem } from './core/enemies/systems/deathSystem'
import { createPlayerDamageSystem } from './core/enemies/systems/playerDamageSystem'
import { createEnemySpawnSystem } from './core/enemies/systems/spawnSystem'
import { createOrbPool } from './core/orbs/pool/orbPool'
import { createOrbMagnetSystem } from './core/orbs/systems/magnetSystem'
import { createOrbCollectSystem } from './core/orbs/systems/collectSystem'
import { createPlayerDeathSystem } from './core/player/deathSystem'
import { createCharacterController } from './gameplay/characterController'
import { createInput } from './gameplay/input'
import { createVirtualJoystick } from './gameplay/virtualJoystick'
import { createCameraTouchController } from './gameplay/cameraTouchController'
import { createCameraMouseController } from './gameplay/cameraMouseController'
import { createWorkerPool } from './systems/createWorkerPool'
import { createRender } from './rendering/createRender'
import { createRenderSystem } from './rendering/createRenderSystem'
import { createCameraSystem } from './systems/cameraSystem'
import { createCameraSwitcher } from './ui/cameraSwitcher'
import { createFirstPersonOverlay } from './ui/FirstPersonOverlay'
import {
  createLevelUpSystem,
  runXpRequirement
} from './core/player/levelUpSystem'
import { grantRunRewards } from './core/player/meta'
import { PlayerHUD } from './ui/PlayerHUD'
import { Health } from './core/shared/components/Health'
import { DamagePopup } from './core/shared/components/DamagePopup'
import { Position } from './core/shared/components/Position'
import { GameState, STATES } from './core/shared/components/GameState'
import { XP } from './core/shared/components/XP'
import { createGameStateSystem } from './systems/gameStateSystem'
import { createVictorySystem } from './systems/victorySystem'
import {
  PHASES,
  getPhase,
  DEFAULT_PHASE,
  type PhaseDef
} from './core/phases/definitions'
import { completePhase, isUnlocked } from './core/progress/storage'
import { createScenario } from './scenarios/createScenario'
import { createSkillManager } from './core/skills/manager'
import { SKILL_ID } from './core/skills/skillIds'
import { getCollisionSystem } from './core/projectiles/systems/collisionSystem'
import { HitEffect } from './core/shared/components/HitEffect'
import './core/skills/definitions/projectile'
import './core/skills/definitions/redBolt'
import './core/skills/definitions/lightning'

// ponytail: roguelite rewards the attempt — grant run XP on win AND death
function wireRunEndings(
  world: { playerEid: number },
  gameState: ReturnType<typeof createGameStateSystem>,
  phaseIndex: number
) {
  const grant = (onEnd: () => void) => () => {
    grantRunRewards(XP.level[world.playerEid], XP.current[world.playerEid])
    onEnd()
  }
  return {
    playerDeath: createPlayerDeathSystem(
      world,
      grant(() => gameState.setGameOver())
    ),
    victory: createVictorySystem(
      world,
      grant(() => {
        completePhase(phaseIndex)
        gameState.setVictory()
      })
    )
  }
}

type GameSystems = ReturnType<typeof createGameSystems>
type RenderCtx = ReturnType<typeof createRender>

// ponytail: intercept back button → pause/resume instead of navigating away
function setupBackButton(gameState: ReturnType<typeof createGameStateSystem>) {
  history.pushState({ game: true }, '', location.href)
  const onPop = () => {
    const s = gameState.getState()
    if (s === STATES.PLAYING || s === STATES.PAUSED) {
      history.pushState({ game: true }, '', location.href)
      gameState.togglePause()
    }
  }
  window.addEventListener('popstate', onPop)
}

// ponytail: shared restart logic — reset player and resume
function makeRestartCallback(
  world: { playerEid: number },
  orbPool: ReturnType<typeof createOrbPool>
) {
  return () => {
    const pid = world.playerEid
    Health.current[pid] = Health.max[pid]
    DamagePopup.timer[pid] = 0
    Position.x[pid] = 30
    Position.y[pid] = 5
    Position.z[pid] = 0
    // ponytail: run XP is per-run — reset so rewards count this run only
    XP.current[pid] = 0
    XP.level[pid] = 1
    XP.next[pid] = runXpRequirement(1)
    orbPool.releaseAll()
  }
}

// ponytail: per-frame helpers extracted to keep loop complexity low
function tickGameplay(systems: GameSystems, _eid: number, dt: number) {
  systems.spawn.update(dt)
  systems.controller.update(dt)
  systems.boids.update()
  systems.skillManager.update(dt)
  systems.collision.update()
  systems.animation.update(dt)
  systems.playerDamage.update(dt)
  systems.death.update()
  systems.orbMagnet.update(dt)
  systems.orbCollect.update()
  systems.playerDeath.update()
  systems.levelUp.update()
  systems.victory.update()
}

// ponytail: lock is gesture-gated — never request it from the render loop
function handlePointerLock(systems: GameSystems, stateEid: number) {
  if (!systems.pointerLock) return
  const isFP = systems.camera.isFirstPerson()
  const isPlaying = GameState.status[stateEid] === STATES.PLAYING
  if ((!isFP || !isPlaying) && systems.pointerLock.isLocked())
    systems.pointerLock.unlock()
}

function tickVisuals(
  systems: GameSystems,
  renderCtx: RenderCtx,
  world: ReturnType<typeof setupWorld>,
  hud: PlayerHUD | null,
  fpOverlay: ReturnType<typeof createFirstPersonOverlay>
) {
  const { composer, playerFill, damageVignette } = renderCtx
  const { stateEid, playerEid } = world

  systems.camera.update()
  handlePointerLock(systems, stateEid)
  // ponytail: hide hands unless actually playing — menus must own the screen
  fpOverlay.update(
    systems.camera.isFirstPerson() &&
      GameState.status[stateEid] === STATES.PLAYING
  )

  if (hud) {
    hud.update({
      hp: Health.current[playerEid],
      hpMax: Health.max[playerEid],
      xp: XP.current[playerEid],
      xpNext: XP.next[playerEid],
      level: XP.level[playerEid],
      state: GameState.status[stateEid] as (typeof STATES)[keyof typeof STATES]
    })
  }

  if (playerFill && playerEid) {
    playerFill.position.set(
      Position.x[playerEid],
      Position.y[playerEid] + 6,
      Position.z[playerEid]
    )
  }

  // ponytail: FPS only — no self-sprite to glow, so the damage rides the camera.
  // Reuses the same intensity curve as the top-down sprite flash.
  const damage =
    systems.camera.isFirstPerson() && playerEid != null
      ? Math.min(HitEffect.timer[playerEid] / 0.15, 1)
      : 0
  damageVignette.uniforms.uDamage.value = damage

  composer.render()
}

function createGameLoop(
  systems: GameSystems,
  world: ReturnType<typeof setupWorld>,
  renderCtx: RenderCtx,
  hud: PlayerHUD | null,
  fpOverlay: ReturnType<typeof createFirstPersonOverlay>
) {
  const delta = { last: performance.now(), current: 0 }

  window.addEventListener('resize', () =>
    renderCtx.composer.setSize(window.innerWidth, window.innerHeight)
  )

  return function loop() {
    const now = performance.now()
    delta.current = Math.min(0.1, (now - delta.last) / 1000)
    delta.last = now

    systems.gameState.update()
    if (GameState.status[world.stateEid] === STATES.PLAYING) {
      tickGameplay(systems, world.stateEid, delta.current)
    }

    systems.render(delta.current)
    tickVisuals(systems, renderCtx, world, hud, fpOverlay)
    requestAnimationFrame(loop)
  }
}

function createHUD(
  gameState: ReturnType<typeof createGameStateSystem>,
  skillManager: ReturnType<typeof createSkillManager>,
  onResume: () => void,
  onReturnToMenu: () => void
): PlayerHUD | null {
  const container = document.querySelector('#hud-container')
  if (!container) return null

  // ponytail: store options in closure so callback uses the SAME options shown to player
  // eslint-disable-next-line functional/no-let
  let currentOptions: ReturnType<typeof skillManager.getUpgradeOptions> = []

  const togglePause = () => {
    gameState.togglePause()
    if (gameState.getState() === STATES.PLAYING) onResume()
  }

  return new PlayerHUD(container as HTMLElement, {
    onTogglePause: togglePause,
    onRestart: () => {
      gameState.restart()
      onResume()
    },
    onReturnToMenu,
    getUpgradeOptions: () => {
      currentOptions = skillManager.getUpgradeOptions()
      return currentOptions
    },
    onUpgradeSelect: (index) => {
      if (index >= 0 && index < currentOptions.length) {
        skillManager.applyUpgradeChoice(currentOptions[index])
      }
      gameState.resumeFromLevelUp()
      onResume()
    }
  })
}

// ponytail: extracted to keep start() under 50 lines
function setupHud(
  gameState: ReturnType<typeof createGameStateSystem>,
  skillManager: ReturnType<typeof createSkillManager>,
  systems: GameSystems,
  cleanup: () => void
) {
  // ponytail: Resume/upgrade clicks are user gestures — relock the pointer in
  // the same click, so resuming is one action instead of two
  const onResume = () => {
    if (systems.camera.isFirstPerson()) void systems.pointerLock?.lock()
  }
  return createHUD(gameState, skillManager, onResume, () => {
    cleanup()
    // ponytail: full page nav cleans up everything, no lingering DOM
    window.location.href = '/'
  })
}

// ponytail: locked phases (direct URL) fall back to phase 1
function resolvePhase(phaseId?: string): { phase: PhaseDef; index: number } {
  const requested = phaseId ? getPhase(phaseId) : undefined
  const phase =
    requested !== undefined && isUnlocked(PHASES.indexOf(requested))
      ? requested
      : DEFAULT_PHASE
  return { phase, index: PHASES.indexOf(phase) }
}

// ponytail: phase config → spawner entity, one per enemy pool
function setupEnemySpawning(
  world: ReturnType<typeof setupWorld>,
  pool: ReturnType<typeof createEnemyPool>,
  phase: PhaseDef
) {
  return createEnemySpawnSystem(world, [
    { pool, interval: phase.spawnInterval, total: phase.enemyCount }
  ])
}

export function start(phaseId?: string) {
  const canvas = document.querySelector('#game-canvas') as HTMLCanvasElement
  if (!canvas || typeof window === 'undefined') return

  const { phase, index: phaseIndex } = resolvePhase(phaseId)
  const world = setupWorld()
  const renderCtx = createRender(canvas)
  const input = createInput()

  createScenario(renderCtx.scene, phase.scenario)
  const enemyPool = createEnemyPool(world, phase.poolSize)
  const enemySpawn = setupEnemySpawning(world, enemyPool, phase)
  const orbPool = createOrbPool(world, phase.enemyCount)

  const gameState = createGameStateSystem(
    world,
    () => input.consumePressed('escape'),
    () => input.consumePressed('enter'),
    makeRestartCallback(world, orbPool)
  )

  const skillManager = createSkillManager(world)
  skillManager.activate(SKILL_ID.PROJECTILE, 1)

  const systems = createGameSystems(
    world,
    renderCtx.scene,
    renderCtx.camera,
    enemyPool,
    { input, gameState, skillManager, phaseIndex, enemySpawn, orbPool }
  )

  const fpOverlay = createFirstPersonOverlay()

  const cleanup = () => {
    systems.destroyables.forEach((fn) => fn())
    fpOverlay.destroy()
    hud?.destroy?.()
  }

  const hud = setupHud(gameState, skillManager, systems, cleanup)
  const loop = createGameLoop(systems, world, renderCtx, hud, fpOverlay)
  loop()

  setupBackButton(gameState)
}

// ponytail: extracted to keep createGameSystems under 50 lines
function setupCameraAndInput(
  world: ReturnType<typeof setupWorld>,
  camera: THREE.PerspectiveCamera,
  input: ReturnType<typeof createInput>,
  destroyables: (() => void)[]
) {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0

  if (isTouch) {
    const joystick = createVirtualJoystick(input)
    destroyables.push(() => joystick.destroy())
  }

  const gameCanvas = document.querySelector('#game-canvas') as HTMLCanvasElement
  const cameraCtrl = isTouch
    ? createCameraTouchController()
    : (() => {
        const ctrl = createCameraMouseController(gameCanvas)
        destroyables.push(() => ctrl.destroy())
        return ctrl
      })()

  const cameraSystem = createCameraSystem(world, camera, () =>
    cameraCtrl.consumeLook()
  )
  const controller = createCharacterController(world, input, 20, () =>
    cameraSystem.isFirstPerson() ? cameraSystem.getYaw() : 0
  )

  const pointerLock = isTouch
    ? undefined
    : (() => {
        const m = cameraCtrl as ReturnType<typeof createCameraMouseController>
        return {
          lock: () => m.lock(),
          unlock: () => m.unlock(),
          isLocked: () => m.isLocked()
        }
      })()

  // ponytail: keep the FP switch inside the click gesture so lock is allowed
  const cameraSwitcher = createCameraSwitcher(() => {
    cameraSystem.toggle()
    if (cameraSystem.isFirstPerson()) void pointerLock?.lock()
  })
  destroyables.push(() => cameraSwitcher.destroy())

  return { cameraSystem, controller, pointerLock }
}

// ponytail: pointer lock cannot be requested outside a user gesture
function wirePointerLock(
  gameState: ReturnType<typeof createGameStateSystem>,
  cameraSystem: ReturnType<typeof createCameraSystem>,
  pointerLock: GameSystems['pointerLock'],
  destroyables: (() => void)[]
) {
  if (!pointerLock) return
  const isLooking = () =>
    cameraSystem.isFirstPerson() && gameState.getState() === STATES.PLAYING

  const onClick = () => {
    if (isLooking()) void pointerLock.lock()
  }
  // ponytail: Esc exits pointer lock without a keydown reaching the page —
  // losing the lock IS the pause, so one Esc pauses instead of two
  const onLockChange = () => {
    if (!pointerLock.isLocked() && isLooking()) gameState.togglePause()
  }

  const canvas = document.querySelector('#game-canvas')
  if (canvas) {
    canvas.addEventListener('click', onClick)
    destroyables.push(() => canvas.removeEventListener('click', onClick))
  }
  document.addEventListener('pointerlockchange', onLockChange)
  destroyables.push(() =>
    document.removeEventListener('pointerlockchange', onLockChange)
  )
}

// ponytail: extracted to keep createGameSystems under 50 lines
function createCombatSystems(
  world: ReturnType<typeof setupWorld>,
  enemyPool: ReturnType<typeof createEnemyPool>,
  orbPool: ReturnType<typeof createOrbPool>
) {
  return {
    death: createEnemyDeathSystem(
      world,
      (eid) => enemyPool.release(eid),
      (x, z, xpValue) => orbPool.acquire(x, z, xpValue)
    ),
    orbMagnet: createOrbMagnetSystem(world),
    orbCollect: createOrbCollectSystem(world, (eid) => orbPool.release(eid))
  }
}

function createGameSystems(
  world: ReturnType<typeof setupWorld>,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  enemyPool: ReturnType<typeof createEnemyPool>,
  ctx: {
    input: ReturnType<typeof createInput>
    gameState: ReturnType<typeof createGameStateSystem>
    skillManager: ReturnType<typeof createSkillManager>
    phaseIndex: number
    enemySpawn: ReturnType<typeof createEnemySpawnSystem>
    orbPool: ReturnType<typeof createOrbPool>
  }
) {
  const { input, gameState, skillManager, phaseIndex, enemySpawn, orbPool } =
    ctx
  const destroyables: (() => void)[] = []

  const { cameraSystem, controller, pointerLock } = setupCameraAndInput(
    world,
    camera,
    input,
    destroyables
  )

  wirePointerLock(gameState, cameraSystem, pointerLock, destroyables)

  return {
    gameState,
    skillManager,
    destroyables,
    pointerLock,
    collision: getCollisionSystem(world),
    boids: createBoidsSystem(world),
    render: createRenderSystem(world, scene, camera),
    animation: createWorkerPool(world),
    levelUp: createLevelUpSystem(world, () => gameState.setLevelUp()),
    ...createCombatSystems(world, enemyPool, orbPool),
    spawn: enemySpawn,
    playerDamage: createPlayerDamageSystem(world),
    ...wireRunEndings(world, gameState, phaseIndex),
    camera: cameraSystem,
    controller
  }
}
