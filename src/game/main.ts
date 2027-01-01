import * as THREE from 'three'

import { setupWorld } from './core/bootstrap/setup'
import { createEnemyPool } from './core/enemies/pool/enemyPool'
import { createBoidsSystem } from './core/enemies/systems/boidsSystem'
import { createEnemyDeathSystem } from './core/enemies/systems/deathSystem'
import { createPlayerDamageSystem } from './core/enemies/systems/playerDamageSystem'
import { createPhaseSpawnSystem } from './core/enemies/systems/spawnSystem'
import { createEnemyProjectiles } from './core/enemyProjectiles'
import { ORB } from './core/orbs/definitions/orb'
import { createOrbPool } from './core/orbs/pool/orbPool'
import { createOrbMagnetSystem } from './core/orbs/systems/magnetSystem'
import { createOrbCollectSystem } from './core/orbs/systems/collectSystem'
import { createCharacterController } from './gameplay/characterController'
import { createInput } from './gameplay/input'
import { createVirtualJoystick } from './gameplay/virtualJoystick'
import { createCameraTouchController } from './gameplay/cameraTouchController'
import { createCameraMouseController } from './gameplay/cameraMouseController'
import { createAudio, type GameAudio } from './audio/createAudio'
import { createWorkerPool } from './systems/createWorkerPool'
import { createRender } from './rendering/createRender'
import { createRenderSystem } from './rendering/createRenderSystem'
import { createCameraSystem } from './systems/cameraSystem'
import { createCameraSwitcher } from './ui/cameraSwitcher'
import { createFirstPersonOverlay } from './ui/FirstPersonOverlay'
import { PLAYER_SPEED } from './core/player/runStats'
import { isSlowed } from './core/player/slow'
import { createLevelUpSystem } from './core/player/levelUpSystem'
import { enterFullscreen, onFullscreenExit } from './ui/fullscreen'
import { PlayerHUD } from './ui/PlayerHUD'
import { setupProfiler } from './ui/createProfiler'
import { Health } from './core/shared/components/Health'
import { Position } from './core/shared/components/Position'
import { GameState, STATES } from './core/shared/components/GameState'
import { XP } from './core/shared/components/XP'
import { createGameStateSystem } from './systems/gameStateSystem'
import { giveStartingSkills, restartRun, wireRunEndings } from './runLifecycle'
import {
  PHASES,
  getPhase,
  DEFAULT_PHASE,
  type PhaseDef
} from './core/phases/definitions'
import type { Obstacle } from './core/scenarios/atmosphere'
import { isUnlocked } from './core/progress/storage'
import { createScenario, getAtmosphere } from './scenarios/createScenario'
import { createSkillManager } from './core/skills/manager'
import { getCollisionSystem } from './core/projectiles/systems/collisionSystem'
import { HitEffect } from './core/shared/components/HitEffect'
import './core/skills/definitions/projectile'
import './core/skills/definitions/redBolt'
import './core/skills/definitions/lightning'
import './core/skills/definitions/hellfireTrail'
import './core/skills/definitions/forceField'
import './core/skills/definitions/spinningVinyls'

type GameSystems = ReturnType<typeof createGameSystems>
type RenderCtx = ReturnType<typeof createRender>

// ponytail: intercept back button → pause/resume instead of navigating away
function setupBackButton(gameState: ReturnType<typeof createGameStateSystem>) {
  // ponytail: a remount or reload already has the entry — a second one would
  // need an extra back press to leave
  if (!(history.state as { game?: boolean } | null)?.game)
    history.pushState({ game: true }, '', location.href)
  const onPop = () => {
    const s = gameState.getState()
    if (s === STATES.PLAYING || s === STATES.PAUSED) {
      history.pushState({ game: true }, '', location.href)
      gameState.togglePause()
    }
  }
  window.addEventListener('popstate', onPop)
  return () => window.removeEventListener('popstate', onPop)
}

// ponytail: in fullscreen, Esc and the Android back gesture only leave
// fullscreen, so leaving it is the pause
function pauseOnFullscreenExit(
  gameState: ReturnType<typeof createGameStateSystem>
) {
  return onFullscreenExit(() => {
    if (gameState.getState() === STATES.PLAYING) gameState.togglePause()
  })
}

// ponytail: per-frame helpers extracted to keep loop complexity low
function tickGameplay(systems: GameSystems, stateEid: number, dt: number) {
  systems.spawn.update(dt)
  systems.controller.update(dt)
  systems.boids.update()
  systems.skillManager.update(dt)
  systems.collision.update()
  systems.animation.update(dt)
  systems.enemyProjectiles.update(dt)
  systems.playerDamage.update(dt)
  systems.death.update()
  systems.orbMagnet.update(dt)
  systems.orbCollect.update()
  systems.playerDeath.update()
  // ponytail: dying ends the run — a win or level-up on the same frame must not
  // replace the game over screen or pay the rewards twice
  if (GameState.status[stateEid] !== STATES.PLAYING) return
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
  const { composer, playerFill, playerFillForward, damageVignette } = renderCtx
  const { stateEid, playerEid } = world

  systems.camera.update()
  handlePointerLock(systems, stateEid)
  // ponytail: hide hands unless actually playing — menus must own the screen
  fpOverlay.update(
    systems.camera.isFirstPerson() &&
      GameState.status[stateEid] === STATES.PLAYING,
    isSlowed(playerEid)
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
      Position.z[playerEid] + playerFillForward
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

/** Starts the loop and returns the function that stops it. */
function startGameLoop(
  systems: GameSystems,
  world: ReturnType<typeof setupWorld>,
  renderCtx: RenderCtx,
  hud: PlayerHUD | null,
  fpOverlay: ReturnType<typeof createFirstPersonOverlay>
) {
  const delta = { last: performance.now(), current: 0 }
  const frame = { id: 0 }
  const profiler = setupProfiler(renderCtx.renderer.getContext())

  window.addEventListener('resize', renderCtx.resize)

  function loop() {
    const now = performance.now()
    delta.current = Math.min(0.1, (now - delta.last) / 1000)
    delta.last = now
    profiler?.frameStart()

    systems.gameState.update()
    if (GameState.status[world.stateEid] === STATES.PLAYING)
      tickGameplay(systems, world.stateEid, delta.current)

    profiler?.logicDone()
    systems.render(delta.current)
    tickVisuals(systems, renderCtx, world, hud, fpOverlay)
    profiler?.frameDone()
    systems.audio.update(GameState.status[world.stateEid])
    frame.id = requestAnimationFrame(loop)
  }

  loop()
  return () => {
    cancelAnimationFrame(frame.id)
    profiler?.destroy()
    window.removeEventListener('resize', renderCtx.resize)
  }
}

function createHUD(
  gameState: ReturnType<typeof createGameStateSystem>,
  skillManager: ReturnType<typeof createSkillManager>,
  audio: GameAudio,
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
    onToggleMute: () => audio.toggleMute(),
    isMuted: () => audio.isMuted(),
    getVolume: () => audio.getVolume(),
    onVolumeChange: (volume) => audio.setVolume(volume),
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
  stop: () => void
) {
  // ponytail: Resume/upgrade clicks are user gestures — relock the pointer in
  // the same click, so resuming is one action instead of two
  const onResume = () => {
    enterFullscreen()
    if (systems.camera.isFirstPerson()) void systems.pointerLock?.lock()
  }
  return createHUD(gameState, skillManager, systems.audio, onResume, () => {
    stop()
    // ponytail: full page nav cleans up everything, no lingering DOM
    window.location.href = '/'
  })
}

// ponytail: locked phases (direct URL) fall back to phase 1
export function resolvePhase(phaseId?: string): {
  phase: PhaseDef
  index: number
} {
  const requested = phaseId ? getPhase(phaseId) : undefined
  const phase =
    requested !== undefined && isUnlocked(PHASES.indexOf(requested))
      ? requested
      : DEFAULT_PHASE
  return { phase, index: PHASES.indexOf(phase) }
}

/** The renderer with the scenario of the phase in it. */
function createStage(canvas: HTMLCanvasElement, { scenario }: PhaseDef) {
  const renderCtx = createRender(canvas, getAtmosphere(scenario))
  const { scene, refreshShadows } = renderCtx
  return {
    renderCtx,
    obstacles: createScenario(scene, scenario, refreshShadows)
  }
}

/** Everything a phase needs that a restart takes back to zero. */
function createRun(world: ReturnType<typeof setupWorld>, phase: PhaseDef) {
  // ponytail: one more slot, so the boss appears even with a full horde
  const enemyPool = createEnemyPool(world, phase.maxActive + 1)
  const skillManager = createSkillManager(world)
  giveStartingSkills(skillManager)
  return {
    enemyPool,
    enemyProjectiles: createEnemyProjectiles(world, phase.enemies),
    enemySpawn: createPhaseSpawnSystem(world, enemyPool, phase),
    orbPool: createOrbPool(world, phase.enemyCount ?? ORB.ENDLESS_POOL_SIZE),
    skillManager
  }
}

/** Starts the game and returns the function that shuts it down. */
export function start(phaseId?: string): () => void {
  const canvas = document.querySelector('#game-canvas') as HTMLCanvasElement
  if (!canvas || typeof window === 'undefined') return () => {}

  const { phase, index: phaseIndex } = resolvePhase(phaseId)
  const world = setupWorld()
  const { renderCtx, obstacles } = createStage(canvas, phase)
  const input = createInput()
  const run = createRun(world, phase)

  const gameState = createGameStateSystem(
    world,
    () => input.consumePressed('escape'),
    () => input.consumePressed('enter'),
    () => restartRun(world, run)
  )

  const controls = setupCameraAndInput(
    world,
    renderCtx.camera,
    input,
    obstacles
  )
  const systems = createGameSystems(world, renderCtx.scene, renderCtx.camera, {
    ...run,
    gameState,
    phaseIndex,
    controls
  })

  const fpOverlay = createFirstPersonOverlay()

  // ponytail: runs once — Return to Menu stops the game before the page unmounts
  const teardown = systems.destroyables
  const stop = () => teardown.splice(0).forEach((fn) => fn())

  const hud = setupHud(gameState, run.skillManager, systems, stop)
  teardown.push(
    startGameLoop(systems, world, renderCtx, hud, fpOverlay),
    setupBackButton(gameState),
    pauseOnFullscreenExit(gameState),
    ...[fpOverlay, hud, input, systems.animation, systems.audio, renderCtx].map(
      (part) => () => part?.destroy()
    )
  )
  return stop
}

const wrapPointerLock = (
  mouse: ReturnType<typeof createCameraMouseController>
) => ({
  lock: () => mouse.lock(),
  unlock: () => mouse.unlock(),
  isLocked: () => mouse.isLocked()
})

// ponytail: extracted to keep createGameSystems under 50 lines
function setupCameraAndInput(
  world: ReturnType<typeof setupWorld>,
  camera: THREE.PerspectiveCamera,
  input: ReturnType<typeof createInput>,
  obstacles: Obstacle[]
) {
  const destroyables: (() => void)[] = []
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0

  if (isTouch) {
    const joystick = createVirtualJoystick(input)
    destroyables.push(() => joystick.destroy())
  }

  const gameCanvas = document.querySelector('#game-canvas') as HTMLCanvasElement
  const mouse = isTouch ? undefined : createCameraMouseController(gameCanvas)
  const cameraCtrl = mouse ?? createCameraTouchController()
  destroyables.push(() => cameraCtrl.destroy())

  const cameraSystem = createCameraSystem(world, camera, () =>
    cameraCtrl.consumeLook()
  )
  const controller = createCharacterController(
    world,
    input,
    PLAYER_SPEED,
    () => (cameraSystem.isFirstPerson() ? cameraSystem.getYaw() : 0),
    obstacles
  )

  const pointerLock = mouse && wrapPointerLock(mouse)

  // ponytail: keep the FP switch inside the click gesture so lock is allowed
  const cameraSwitcher = createCameraSwitcher(() => {
    cameraSystem.toggle()
    if (cameraSystem.isFirstPerson()) void pointerLock?.lock()
  })
  destroyables.push(() => cameraSwitcher.destroy())

  return { cameraSystem, controller, pointerLock, destroyables }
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
  ctx: ReturnType<typeof createRun> & {
    gameState: ReturnType<typeof createGameStateSystem>
    phaseIndex: number
    controls: ReturnType<typeof setupCameraAndInput>
  }
) {
  const { gameState, skillManager, phaseIndex, enemySpawn } = ctx
  const phase = PHASES[phaseIndex]
  const { cameraSystem, controller, pointerLock, destroyables } = ctx.controls

  wirePointerLock(gameState, cameraSystem, pointerLock, destroyables)
  const combat = createCombatSystems(world, ctx.enemyPool, ctx.orbPool)

  return {
    gameState,
    skillManager,
    destroyables,
    audio: createAudio(phase.music),
    pointerLock,
    collision: getCollisionSystem(world),
    boids: createBoidsSystem(world),
    render: createRenderSystem(
      world,
      scene,
      camera,
      getAtmosphere(phase.scenario).spriteTint,
      phase.boss ? [...phase.enemies, phase.boss.def] : phase.enemies
    ),
    animation: createWorkerPool(world),
    levelUp: createLevelUpSystem(world, () => gameState.setLevelUp()),
    ...combat,
    spawn: enemySpawn,
    enemyProjectiles: ctx.enemyProjectiles,
    playerDamage: createPlayerDamageSystem(world),
    ...wireRunEndings(world, gameState, phaseIndex, () =>
      combat.orbCollect.collectAll()
    ),
    camera: cameraSystem,
    controller
  }
}
