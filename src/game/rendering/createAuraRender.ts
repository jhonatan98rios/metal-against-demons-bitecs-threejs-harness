import { Not, query, type World } from 'bitecs'
import * as THREE from 'three'

import { Inactive } from '../core/shared/components/Inactive'
import { Position } from '../core/shared/components/Position'
import { Aura } from '../core/skills/components/Aura'

/** Body and rim of the field at each level, from calm blue to violet. */
const COLORS = [
  [0x1e6bff, 0x8fd4ff],
  [0x1283ff, 0x7df0ff],
  [0x00a0e8, 0x8affee],
  [0x4a50ff, 0xa8c4ff],
  [0x8a2bff, 0xffa6ff]
].map((pair) => pair.map((hex) => new THREE.Color(hex)))

/** How much of the field is left when the camera is inside it. */
const INSIDE_OPACITY = 0.8

const VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;

  void main() {
    vNormal = normal;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const FRAGMENT = /* glsl */ `
  uniform float time;
  uniform float sinceHit;
  uniform float opacity;
  uniform vec3 body;
  uniform vec3 rimColor;
  varying vec3 vNormal;
  varying vec3 vWorld;

  // thin lines where a warped wave crosses zero. Made from the direction on the
  // sphere, so there is no seam and no texture
  float veins(vec3 p) {
    p += 0.55 * sin(p.yzx * 3.1 + time * 0.7);
    p += 0.35 * sin(p.zxy * 5.3 - time * 0.9);
    float wave = sin(p.x * 4.0) + sin(p.y * 4.0) + sin(p.z * 4.0);
    return pow(1.0 - min(abs(wave), 1.0), 5.0);
  }

  void main() {
    vec3 n = normalize(vNormal);
    float facing = abs(dot(n, normalize(cameraPosition - vWorld)));
    // zero in the middle, so the player and the enemies stay readable
    float rim = pow(1.0 - facing, 2.5);

    // a ring runs from the top to the bottom at each hit
    float ring = 1.0 - abs(n.y - (1.0 - sinceHit * 4.5)) * 5.0;
    float flash = exp(-sinceHit * 7.0);
    float energy = veins(n) * (0.12 + 0.88 * rim);
    // brighter where the field cuts the ground
    float ground = exp(-abs(vWorld.y + 1.0) * 2.0);

    float glow = energy + max(ring, 0.0) * (0.15 + 0.6 * rim) + ground * 0.5;
    float alpha = 0.04 + rim * 0.75 + glow * 0.5 + flash * 0.05;
    vec3 color = mix(body, rimColor, clamp(rim * 0.6 + glow, 0.0, 1.0));
    gl_FragColor = vec4(color * (1.0 + glow + flash * 0.5), min(alpha, 0.9) * opacity);
  }
`

function createAuraMesh() {
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      time: { value: 0 },
      sinceHit: { value: 0 },
      opacity: { value: 1 },
      body: { value: new THREE.Color() },
      rimColor: { value: new THREE.Color() }
    },
    transparent: true,
    depthWrite: false,
    // the far side gives it volume, and is all the first-person camera sees
    side: THREE.DoubleSide
  })
  // radius 1, so the scale of the mesh is the radius of the field
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material)
  // ponytail: after the sprites, which write depth — one in front still hides it
  mesh.renderOrder = 1
  mesh.visible = false
  // ponytail: in first person the field covers the whole screen, so it fades
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    const inside = camera.position.distanceTo(mesh.position) < mesh.scale.x
    material.uniforms.opacity.value = inside ? INSIDE_OPACITY : 1
  }
  return mesh
}

/** Draws the aura as a sphere. Only the player has one, so one mesh. */
export function createAuraRender(world: World, scene: THREE.Scene) {
  const mesh = createAuraMesh()
  const { time, sinceHit, body, rimColor } = mesh.material.uniforms
  scene.add(mesh)

  return (delta: number) => {
    const [eid] = query(world, [Aura, Position, Not(Inactive)])
    mesh.visible = eid !== undefined
    if (eid === undefined) return
    ;[body.value, rimColor.value] = COLORS[Aura.level[eid] - 1]
    time.value += delta
    sinceHit.value = Aura.sinceHit[eid]
    mesh.position.set(Position.x[eid], Position.y[eid], Position.z[eid])
    mesh.scale.setScalar(Aura.radius[eid])
  }
}
