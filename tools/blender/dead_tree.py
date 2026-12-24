"""Builds the dead tree of the Limbo map.

Run: blender -b --factory-startup -P tools/blender/dead_tree.py -- public/world/dead-tree.glb [preview.png]

The tree is modelled in high detail, then a light copy gets that detail as
textures. One unit here is one unit in the game.
"""

import math
import random
import sys

import bpy
from mathutils import Quaternion, Vector, noise

ARGS = sys.argv[sys.argv.index("--") + 1 :]
OUT = ARGS[0]
PREVIEW = ARGS[1] if len(ARGS) > 1 else None

SEED = 7
TRIANGLES = 3000
VOXEL = 0.22
TEXTURE = 1024


def limb_path(rng, start, direction, length, bend, lift, steps):
    """Winding line that starts at a point and tends upwards by `lift`."""
    points = [start.copy()]
    heading = direction.normalized()
    offset = Vector([rng.uniform(0, 99) for _ in range(3)])
    for i in range(steps):
        wobble = noise.noise_vector(offset + Vector((0, 0, i * 0.33)))
        heading = (heading + wobble * bend + Vector((0, 0, lift))).normalized()
        points.append(points[-1] + heading * (length / steps))
    return points


def root_path(angle, reach, wobble):
    """Leaves the trunk high up, flares out and dives into the ground."""
    points = []
    for i in range(10):
        t = i / 9
        a = angle + math.sin(t * 3) * wobble
        out = 1.5 + (reach - 1.5) * t**1.3
        height = 17 * (1 - t) ** 2.4 + 0.6 - 2.6 * t**2
        points.append(Vector((math.cos(a) * out, math.sin(a) * out, height)))
    return points


def taper(points, first, last):
    """Limb whose radius goes from one value to the other."""
    end = len(points) - 1
    radii = [first + (last - first) * (i / end) ** 0.85 for i in range(end + 1)]
    return points, radii


def leave_trunk(limb, heading, steps=5):
    """Starts a limb in the direction of the trunk and turns it little by little."""
    points = [limb[0]]
    for i in range(1, len(limb)):
        step = limb[i] - limb[i - 1]
        turned = heading.lerp(step.normalized(), min(1, i / steps)).normalized()
        points.append(points[-1] + turned * step.length)
    return points


def grow(rng):
    """Every limb of a tree, as (points, radii)."""
    limbs = []
    lean = Vector((rng.uniform(-0.25, 0.25), rng.uniform(-0.2, 0.2), 1))
    base = Vector((0, 0, -2.5))
    trunk = limb_path(rng, base, lean, rng.uniform(17, 22), 0.25, 0.03, 10)
    # The trunk also ends as a point, inside the limbs.
    trunk_radii = taper(trunk, 5.4, 4.1)[1]
    trunk_radii[-4:] = [3.7, 2.8, 1.7, 0.5]
    limbs.append((trunk, trunk_radii))

    turn = rng.uniform(0, math.tau)
    roots = rng.randint(5, 7)
    for i in range(roots):
        angle = turn + math.tau * i / roots + rng.uniform(-0.3, 0.3)
        root = root_path(angle, rng.uniform(9, 14), rng.uniform(-0.5, 0.5))
        # Roots start as a point inside the trunk. Flat tops would form a ledge
        # around it, like the seat of a chair.
        limbs.append((root, [0.3, 1.0, 1.7, 2.2, 2.4, 2.3, 2.0, 1.6, 1.2, 0.8]))

    forks = 3
    turn = rng.uniform(0, math.tau)
    for i in range(forks):
        angle = turn + math.tau * i / forks + rng.uniform(-0.4, 0.4)
        spread = rng.uniform(0.6, 1.1)
        out = Vector((math.cos(angle) * spread, math.sin(angle) * spread, 1))
        start = trunk[-5]
        main = limb_path(rng, start, out, rng.uniform(36, 48), 0.3, 0.06, 14)
        main = leave_trunk(main, (start - trunk[-6]).normalized())
        limbs.append(taper(main, 3.9 - i * 0.3, 0.9))
        for at in rng.sample(range(5, 13), 3):
            side = (main[at] - main[at - 1]).normalized()
            push = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), 0.35))
            length = rng.uniform(13, 22)
            twig = limb_path(rng, main[at], side + push, length, 0.5, 0.05, 9)
            limbs.append(taper(twig, 1.9 - at * 0.06, 0.4))
    return limbs


def tube(limb, twist, sides=20):
    """Closed tube whose section has lobes that twist along the limb."""
    points, radii = limb
    verts, faces = [], []
    along = Vector((0, 0, 1))
    frame = Quaternion()
    for i, point in enumerate(points):
        before, after = points[max(0, i - 1)], points[min(len(points) - 1, i + 1)]
        # The frame only turns as much as the limb does, so the lobes stay whole.
        heading = (after - before).normalized()
        frame = along.rotation_difference(heading) @ frame
        along = heading
        for s in range(sides):
            a = math.tau * s / sides
            lobes = 0.13 * math.sin(3 * a + twist + i * 0.5)
            lobes += 0.07 * math.sin(5 * a - i * 0.7)
            r = radii[i] * (1 + lobes)
            verts.append(point + frame @ Vector((math.cos(a) * r, math.sin(a) * r, 0)))
    for i in range(len(points) - 1):
        for s in range(sides):
            a, b = i * sides + s, i * sides + (s + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple(range(len(verts) - sides, len(verts))))
    return verts, faces


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def modify(obj, kind, **settings):
    activate(obj)
    modifier = obj.modifiers.new(kind, kind)
    for key, value in settings.items():
        setattr(modifier, key, value)
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def carve(obj):
    """Twisted ridges and knots, on the real surface."""
    normals = [v.normal.copy() for v in obj.data.vertices]
    for vertex, normal in zip(obj.data.vertices, normals):
        p = vertex.co
        turn = p.z * 0.045
        x = p.x * math.cos(turn) - p.y * math.sin(turn)
        y = p.x * math.sin(turn) + p.y * math.cos(turn)
        ridge = abs(noise.noise(Vector((x * 0.75, y * 0.75, p.z * 0.09))))
        knot = noise.noise(p * 0.16)
        vertex.co = p + normal * (knot * 0.8 - (0.3 - ridge) * 0.9)


def build_high(seed=SEED):
    rng = random.Random(seed)
    verts, faces = [], []
    for limb in grow(rng):
        v, f = tube(limb, rng.uniform(0, 6))
        faces += [tuple(i + len(verts) for i in face) for face in f]
        verts += v
    mesh = bpy.data.meshes.new("High")
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new("High", mesh)
    bpy.context.collection.objects.link(obj)
    modify(obj, "REMESH", mode="VOXEL", voxel_size=VOXEL)
    modify(obj, "SMOOTH", factor=0.5, iterations=8)
    carve(obj)
    modify(obj, "SMOOTH", factor=0.4, iterations=2)
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    return obj


def cut_below_ground(obj):
    activate(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.bisect(
        plane_co=(0, 0, -2), plane_no=(0, 0, 1), clear_inner=True
    )
    bpy.ops.object.mode_set(mode="OBJECT")


def build_low(high):
    low = high.copy()
    low.data = high.data.copy()
    low.name = low.data.name = "DeadTree"
    bpy.context.collection.objects.link(low)
    cut_below_ground(low)
    modify(low, "DECIMATE", ratio=TRIANGLES / (len(low.data.polygons) * 2))
    modify(low, "TRIANGULATE")
    return low


def bark_material():
    material = bpy.data.materials.new("BarkSource")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    coords = nodes.new("ShaderNodeTexCoord")
    stretch = nodes.new("ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (1, 1, 0.16)
    links.new(coords.outputs["Object"], stretch.inputs["Vector"])

    fibre = nodes.new("ShaderNodeTexNoise")
    fibre.inputs["Scale"].default_value = 1.7
    fibre.inputs["Detail"].default_value = 9
    fibre.inputs["Distortion"].default_value = 0.8
    links.new(stretch.outputs["Vector"], fibre.inputs["Vector"])
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.36
    ramp.color_ramp.elements[0].color = (0.05, 0.042, 0.034, 1)
    ramp.color_ramp.elements[1].position = 0.66
    ramp.color_ramp.elements[1].color = (0.42, 0.37, 0.29, 1)
    links.new(fibre.outputs["Fac"], ramp.inputs["Fac"])

    # Hollows go dark, which holds the shape in a dim scene.
    hollow = nodes.new("ShaderNodeAmbientOcclusion")
    hollow.inputs["Distance"].default_value = 3.5
    links.new(ramp.outputs["Color"], hollow.inputs["Color"])
    links.new(hollow.outputs["Color"], shader.inputs["Base Color"])

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.9
    bump.inputs["Distance"].default_value = 0.35
    links.new(fibre.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return material


def baked_material(color, normal):
    material = bpy.data.materials.new("Bark")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = 0.9
    color_node = nodes.new("ShaderNodeTexImage")
    color_node.image = color
    normal_node = nodes.new("ShaderNodeTexImage")
    normal_node.image = normal
    normal_map = nodes.new("ShaderNodeNormalMap")
    links.new(color_node.outputs["Color"], shader.inputs["Base Color"])
    links.new(normal_node.outputs["Color"], normal_map.inputs["Color"])
    links.new(normal_map.outputs["Normal"], shader.inputs["Normal"])
    return material, color_node, normal_node


def bake(high, low):
    source = bark_material()
    high.data.materials.append(source)

    color = bpy.data.images.new("BarkColor", TEXTURE, TEXTURE)
    normal = bpy.data.images.new("BarkNormal", TEXTURE, TEXTURE)
    normal.colorspace_settings.name = "Non-Color"
    material, color_node, normal_node = baked_material(color, normal)
    low.data.materials.clear()
    low.data.materials.append(material)

    activate(low)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.002)
    bpy.ops.object.mode_set(mode="OBJECT")

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    settings = scene.render.bake
    settings.use_selected_to_active = True
    settings.cage_extrusion = 1.2
    settings.max_ray_distance = 3
    settings.margin = 6
    settings.use_pass_direct = settings.use_pass_indirect = False
    settings.use_pass_color = True
    for kind, node in (("DIFFUSE", color_node), ("NORMAL", normal_node)):
        material.node_tree.nodes.active = node
        activate(low)
        high.select_set(True)
        bpy.ops.object.bake(type=kind)
    color.pack()
    normal.pack()


def export(low):
    activate(low)
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        use_selection=True,
        export_format="GLB",
        export_image_format="WEBP",
        export_image_quality=72,
        export_animations=False,
    )


def preview(high):
    high.hide_render = True
    scene = bpy.context.scene
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 4
    sun.rotation_euler = (0.9, 0.2, 0.7)
    camera = bpy.data.objects.new("Eye", bpy.data.cameras.new("Eye"))
    camera.location = (0, -100, 34)
    camera.rotation_euler = (math.radians(88), 0, 0)
    camera.data.clip_end = 2000
    camera.data.lens = 32
    for obj in (sun, camera):
        scene.collection.objects.link(obj)
    scene.camera = camera
    scene.world = scene.world or bpy.data.worlds.new("World")
    scene.render.resolution_x, scene.render.resolution_y = 800, 900
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    high = build_high()
    low = build_low(high)
    print("HIGH", len(high.data.polygons), "LOW", len(low.data.polygons))
    print("SIZE", tuple(round(d) for d in low.dimensions))
    bake(high, low)
    if PREVIEW:
        preview(high)
    export(low)


if __name__ == "__main__":
    main()
