import { Not, query, type World } from 'bitecs'
import * as THREE from 'three'

import { Inactive } from '../core/shared/components/Inactive'
import { Position } from '../core/shared/components/Position'
import { Vinyl } from '../core/skills/components/Vinyl'

/** Label and edge of the records at each level, from ember to gold. */
const COLORS = [0xd01818, 0xff3a12, 0xff6a00, 0xff9500, 0xffb400].map(
  (hex) => new THREE.Color(hex)
)

// ponytail: the skill has 6 records at most
const CAPACITY = 8
const TEETH = 16
const THICKNESS = 0.12
/** Turns of a record per turn around the player. Whole, so the loop has no jump. */
const SPIN = 4

const VERTEX = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vColor;

  void main() {
    vLocal = position;
    vColor = instanceColor;
    mat4 model = modelMatrix * instanceMatrix;
    vNormal = mat3(model) * normal;
    vec4 world = model * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const FRAGMENT = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vColor;

  void main() {
    float r = length(vLocal.xz);
    float label = 1.0 - smoothstep(0.33, 0.35, r);
    float hole = 1.0 - smoothstep(0.05, 0.07, r);
    float edge = smoothstep(0.8, 0.86, r);

    // light on the grooves: two opposite wedges that stay still while it spins
    vec3 view = normalize(cameraPosition - vWorld);
    vec3 n = normalize(vNormal);
    vec3 radial = normalize(vWorld - dot(vWorld, n) * n + 1e-4);
    float groove = 0.5 + 0.5 * sin(r * 110.0);
    float angle = atan(vLocal.z, vLocal.x);
    float shine = pow(abs(sin(angle + radial.x)), 12.0);
    vec3 vinyl = vec3(0.025 + 0.035 * groove) + shine * (0.12 + 0.14 * groove);

    // a stripe on the label shows the spin
    float stripe = step(0.0, vLocal.x) * 0.35 + 0.65;
    vec3 color = mix(vinyl, vColor * stripe, label);
    color = mix(color, vec3(0.01), hole);
    color = mix(color, vColor * 1.3 + 0.03, edge);
    color *= 0.8 + 0.2 * abs(dot(n, view));
    gl_FragColor = vec4(color, 1.0);
  }
`

/** A saw blade of radius 1, flat on the ground plane. */
function createBladeGeometry() {
  const points = Array.from({ length: TEETH }, (_, i) => {
    const at = (turn: number, r: number) =>
      new THREE.Vector2(Math.cos(turn) * r, Math.sin(turn) * r)
    const step = (Math.PI * 2) / TEETH
    return [at(i * step, 0.84), at((i + 0.85) * step, 1)]
  }).flat()
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
    depth: THICKNESS,
    bevelEnabled: false
  })
  return geometry.translate(0, 0, -THICKNESS / 2).rotateX(-Math.PI / 2)
}

function createVinylMesh() {
  const mesh = new THREE.InstancedMesh(
    createBladeGeometry(),
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT
    }),
    CAPACITY
  )
  // also creates the color attribute the shader reads
  for (const index of Array.from({ length: CAPACITY }).keys())
    mesh.setColorAt(index, COLORS[0])
  mesh.count = 0
  // ponytail: the bounds are those of one record at the origin
  mesh.frustumCulled = false
  return mesh
}

/** Draws every record in one call. */
export function createVinylRender(world: World, scene: THREE.Scene) {
  const mesh = createVinylMesh()
  const pose = new THREE.Object3D()
  scene.add(mesh)

  return () => {
    const eids = query(world, [Vinyl, Position, Not(Inactive)])
    mesh.count = Math.min(eids.length, CAPACITY)
    for (const [index, eid] of [...eids].slice(0, CAPACITY).entries()) {
      const angle = Vinyl.angle[eid]
      pose.position.set(Position.x[eid], Position.y[eid], Position.z[eid])
      pose.rotation.y = angle * SPIN
      pose.scale.setScalar(Vinyl.radius[eid])
      pose.updateMatrix()
      mesh.setMatrixAt(index, pose.matrix)
      mesh.setColorAt(index, COLORS[Vinyl.level[eid] - 1])
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
}
