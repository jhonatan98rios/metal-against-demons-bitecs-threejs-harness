"""Builds the giant rose and the thorny vine of the rose garden map.

Run: blender -b --factory-startup -P tools/blender/rose_garden.py -- <output folder>

It writes rose.glb and thorn-vine.glb. One unit here is one unit in the game.
Both are repeated many times on phones, so they stay near 2000 triangles, with
textures of 512 pixels.
"""

import math
import os
import random
import sys

import bpy
from mathutils import Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dead_tree as kit  # noqa: E402

kit.TEXTURE = TEXTURE = 512
PETAL_COLUMNS = 6
PETAL_ROWS = 5
FLOWER_Z = 19

# (petals, how far they open in degrees, length, half width in degrees, curl)
PETAL_LAYERS = [
    (3, 0, 11.5, 105, 4),
    (4, 3, 12.5, 82, 14),
    (5, 8, 14.0, 66, 26),
    (5, 15, 15.5, 58, 42),
    (5, 24, 17.0, 54, 62),
    (5, 50, 15.5, 42, 60),
]

DEEP = Vector((0.045, 0.0, 0.006))
BODY = Vector((0.30, 0.002, 0.012))
EDGE = Vector((0.80, 0.02, 0.04))
GLOW = Vector((1.0, 0.07, 0.03))


def petal(rng, angle, opening, length, half_width, curl, start):
    """One petal: a sheet that rises, opens and bends its tip outwards."""
    verts, faces, colors = [], [], []
    droop = rng.uniform(0.9, 1.1)
    wave = rng.uniform(0, 6)
    for row in range(PETAL_ROWS + 1):
        for col in range(PETAL_COLUMNS + 1):
            u = col / PETAL_COLUMNS * 2 - 1
            v = row / PETAL_ROWS
            # The outline is round, with a small point in the middle.
            reach = v * (1 - 0.34 * abs(u) ** 2.6 + 0.17 * (1 - abs(u)) ** 1.6)
            r, z = start, 0.0
            steps = 14
            for k in range(steps):
                t = reach * (k + 0.5) / steps
                belly = 62 * max(0, 0.5 - t) * (1 - opening / 90)
                tilt = opening * droop + belly
                tilt += curl * max(0, t - 0.55) ** 1.5 * 3.4
                r += math.sin(math.radians(tilt)) * length * reach / steps
                z += math.cos(math.radians(tilt)) * length * reach / steps
            r = max(r, 0.25)
            a = angle + math.radians(half_width) * u * (0.72 + 0.28 * math.sin(math.pi * v * 0.8))
            # Side edges roll away from the flower and the rim waves a little.
            r += abs(u) ** 3 * v * curl * 0.028
            z += math.sin(u * 4 + wave) * 0.28 * v**2
            verts.append(Vector((math.cos(a) * r, math.sin(a) * r, z)))
            rim = max(v**7, (abs(u) ** 9) * v)
            color = DEEP.lerp(BODY, min(1, v * 1.5))
            color = color.lerp(EDGE, rim * 0.75)
            outside = opening / 80
            glow = max(0, 1 - v * 1.7) ** 1.4 * (0.25 + 0.75 * outside)
            colors.append(color.lerp(GLOW, glow * 0.9))
    width = PETAL_COLUMNS + 1
    for row in range(PETAL_ROWS):
        for col in range(PETAL_COLUMNS):
            i = row * width + col
            faces.append((i, i + 1, i + width + 1, i + width))
    return verts, faces, colors


def leaf(base, direction, length, width, bend):
    """Pointed leaf with a fold along the middle, arching down at the tip."""
    n = 4
    side = direction.cross(Vector((0, 0, 1))).normalized()
    verts, faces = [], []
    point, heading = base.copy(), direction.normalized()
    for i in range(n + 1):
        t = i / n
        w = width * math.sin(math.pi * min(1, t * 0.94 + 0.06)) ** 0.8 * (1 - t * 0.35)
        fold = Vector((0, 0, w * 0.45))
        verts += [point - side * w + fold, point.copy(), point + side * w + fold]
        heading = (heading + Vector((0, 0, -bend / n))).normalized()
        point = point + heading * (length / n)
    for i in range(n):
        a = i * 3
        faces += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    return verts, faces


def thorn(base, direction, length, radius, hook, sides=4):
    """Curved cone."""
    verts, faces = [], []
    rings = 3
    point, heading = base.copy(), direction.normalized()
    for i in range(rings):
        t = i / rings
        frame = heading.to_track_quat("Z", "Y")
        for s in range(sides):
            a = math.tau * s / sides
            r = radius * (1 - t) ** 0.85
            verts.append(point + frame @ Vector((math.cos(a) * r, math.sin(a) * r, 0)))
        heading = (heading + hook / rings).normalized()
        point = point + heading * (length / rings)
    verts.append(point)
    for i in range(rings - 1):
        for s in range(sides):
            a, b = i * sides + s, i * sides + (s + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    last = (rings - 1) * sides
    faces += [(last + s, last + (s + 1) % sides, len(verts) - 1) for s in range(sides)]
    return verts, faces


def make_object(name, parts, colors=None):
    verts, faces = [], []
    for part_verts, part_faces in parts:
        faces += [tuple(i + len(verts) for i in face) for face in part_faces]
        verts += part_verts
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if colors:
        paint = mesh.color_attributes.new("Paint", "FLOAT_COLOR", "POINT")
        for item, color in zip(paint.data, colors):
            item.color = (*color, 1)
    return obj


def solid(name, limbs, rng, voxel, triangles):
    """Joins limbs into one rough skin. Returns it in high and in low detail."""
    high = make_object(name, [kit.tube(limb, rng.uniform(0, 6)) for limb in limbs])
    kit.modify(high, "REMESH", mode="VOXEL", voxel_size=voxel)
    kit.modify(high, "SMOOTH", factor=0.5, iterations=5)
    high.data.polygons.foreach_set("use_smooth", [True] * len(high.data.polygons))
    low = high.copy()
    low.data = high.data.copy()
    bpy.context.collection.objects.link(low)
    kit.cut_below_ground(low)
    kit.modify(low, "DECIMATE", ratio=triangles / (len(low.data.polygons) * 2))
    return high, low


def join(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    objects[0].name = objects[0].data.name = name
    return objects[0]


def remove(obj):
    mesh = obj.data
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)


# --- rose ------------------------------------------------------------------


def build_rose_stem(rng):
    base = Vector((0, 0, -2.5))
    trunk = kit.limb_path(rng, base, Vector((0.1, 0.05, 1)), FLOWER_Z + 3.5, 0.12, 0.05, 9)
    limbs = [(trunk, [3.6, 3.1, 2.7, 2.4, 2.2, 2.2, 2.5, 3.2, 3.6, 2.2])]
    turn = rng.uniform(0, 6)
    for i in range(5):
        angle = turn + math.tau * i / 5 + rng.uniform(-0.25, 0.25)
        root = kit.root_path(angle, rng.uniform(7, 10), rng.uniform(-0.5, 0.5))
        root = [Vector((p.x, p.y, p.z * 0.75)) for p in root]
        limbs.append((root, [0.3, 0.7, 1.1, 1.4, 1.5, 1.4, 1.2, 1.0, 0.7, 0.4]))
    high, low = solid("RoseStem", limbs, rng, 0.22, 380)
    remove(high)
    top = trunk[-2]

    greens = []
    for i in range(6):  # Sepals hold the flower from below.
        a = math.tau * i / 6 + 0.3
        out = Vector((math.cos(a), math.sin(a), -0.1))
        greens.append(leaf(top + Vector((0, 0, -2)), out, 12, 2.2, -0.75))
    for i, (height, length) in enumerate([(7, 21), (9, 18), (5, 18)]):
        a = turn + i * 2.2
        out = Vector((math.cos(a), math.sin(a), 0.85))
        greens.append(leaf(Vector((out.x, out.y, height)), out, length, 2.9, 1.5))
    leaves = make_object("RoseLeaves", greens)
    return low, leaves, top


def build_rose():
    rng = random.Random(5)
    stem, leaves, top = build_rose_stem(rng)
    parts, colors = [], []
    turn = 0.0
    for index, (count, opening, length, half_width, curl) in enumerate(PETAL_LAYERS):
        turn += 0.7
        for i in range(count):
            angle = turn + math.tau * i / count + rng.uniform(-0.08, 0.08)
            verts, faces, paint = petal(
                rng,
                angle,
                opening + rng.uniform(-3, 3),
                length * rng.uniform(0.94, 1.06),
                half_width,
                curl,
                0.4 + index * 0.25,
            )
            lift = Vector((0, 0, 0.6 - index * 0.2))
            parts.append(([v + top + lift for v in verts], faces))
            colors += paint
    flower = make_object("RoseFlower", parts, colors)
    # The flower faces the camera a little, as in the concept.
    tilt = kit.Quaternion((1, 0, 0), math.radians(24))
    for vertex in flower.data.vertices:
        vertex.co = top + tilt @ (vertex.co - top)
    return stem, leaves, flower


# --- vine ------------------------------------------------------------------


def arch(rng, left, right, height, lean, steps=22):
    """Half ring between two feet that go into the ground."""
    points = []
    offset = Vector([rng.uniform(0, 99) for _ in range(3)])
    middle, half = (left + right) / 2, (right - left) / 2
    for i in range(steps + 1):
        a = math.pi * (1.08 - 1.16 * i / steps)
        point = middle + half * math.cos(a)
        point.z = height * math.sin(a)
        point += Vector((0, lean * max(0, math.sin(a)), 0))
        point += noise.noise_vector(offset + Vector((i * 0.2, 0, 0))) * 1.3
        points.append(point)
    return points


def shoot(start, facing, size, steps=16):
    """Free end that rises, and curls into a hook."""
    points = [start.copy()]
    for i in range(steps):
        a = 1.75 - 3.5 * (i / steps) ** 1.6
        step = facing * math.cos(a) + Vector((0, 0, math.sin(a)))
        points.append(points[-1] + step * size / steps * (1 - 0.35 * i / steps))
    return points


def thorns_along(rng, points, radii, center, every, size):
    """Thorns point out of the curve, with some smaller ones on the inside."""
    parts = []
    for i in range(2, len(points) - 1, every):
        along = (points[i + 1] - points[i - 1]).normalized()
        out = points[i] - center
        out = (out - along * out.dot(along)).normalized()
        side = along.cross(out)
        if points[i].z < 1.5:
            continue
        inner = (i // every) % 3 == 2
        way = -out if inner else out
        way = (way + side * rng.uniform(-0.55, 0.55) + along * 0.25).normalized()
        length = size * rng.uniform(0.8, 1.2) * (0.62 if inner else 1)
        base = points[i] + way * radii[i] * 0.55
        parts.append(thorn(base, way, length + radii[i] * 0.45, radii[i] * 0.66, along * 0.6))
    return parts


def build_vine():
    rng = random.Random(9)
    big = arch(rng, Vector((-15, 0, 0)), Vector((15, 2, 0)), 21, 2)
    small = arch(rng, Vector((3, -5, 0)), Vector((23, -7, 0)), 11, -2)
    curl = shoot(Vector((-13, 1, -2)), Vector((-0.8, -0.6, 0)).normalized(), 30)
    n = len(big) - 1
    big_radii = [2.3 - 0.8 * math.sin(math.pi * i / n) for i in range(n + 1)]
    small_radii = [1.7 - 0.5 * math.sin(math.pi * i / n) for i in range(n + 1)]
    m = len(curl) - 1
    curl_radii = [2.1 * (1 - i / m) ** 0.8 + 0.12 for i in range(m + 1)]
    limbs = [(big, big_radii), (small, small_radii), (curl, curl_radii)]
    # Two thin vines wind around the big one.
    for k in range(2):
        wound = []
        for i, point in enumerate(big):
            along = big[min(n, i + 1)] - big[max(0, i - 1)]
            frame = along.to_track_quat("Z", "Y")
            a = i * 0.62 + math.pi * k
            r = big_radii[i] * 0.86
            wound.append(point + frame @ Vector((math.cos(a) * r, math.sin(a) * r, 0)))
        limbs.append((wound, [0.75] * len(wound)))
    high, low = solid("Vine", limbs, rng, 0.2, 900)

    centre = Vector((0, 1, 4))
    spikes = thorns_along(rng, big, big_radii, centre, 2, 7)
    spikes += thorns_along(rng, small, small_radii, Vector((13, -6, 2)), 2, 5)
    spikes += thorns_along(rng, curl[:-3], curl_radii, curl[m // 2] + Vector((-6, -4, -4)), 2, 4.5)
    high = join([high, make_object("ThornsHigh", spikes)], "VineHigh")
    low = join([low, make_object("Thorns", spikes)], "ThornVine")
    return high, low


# --- paint -----------------------------------------------------------------


def node_tools(name):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = 0.75
    return material, nodes, links, shader


def add_noise(nodes, links, scale, stretch):
    coords = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = stretch
    links.new(coords.outputs["Object"], mapping.inputs["Vector"])
    texture = nodes.new("ShaderNodeTexNoise")
    texture.inputs["Scale"].default_value = scale
    texture.inputs["Detail"].default_value = 6
    links.new(mapping.outputs["Vector"], texture.inputs["Vector"])
    return texture


def green_material():
    """Dark olive, lighter where it faces the sky, dark in the hollows."""
    material, nodes, links, shader = node_tools("Green")
    fibre = add_noise(nodes, links, 0.9, (1, 1, 0.45))
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[0].color = (0.012, 0.02, 0.006, 1)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = (0.062, 0.088, 0.02, 1)
    links.new(fibre.outputs["Fac"], ramp.inputs["Fac"])

    geometry = nodes.new("ShaderNodeNewGeometry")
    split = nodes.new("ShaderNodeSeparateXYZ")
    links.new(geometry.outputs["Normal"], split.inputs["Vector"])
    sky = nodes.new("ShaderNodeMapRange")
    sky.inputs["From Min"].default_value = 0.2
    sky.inputs["To Max"].default_value = 0.6
    links.new(split.outputs["Z"], sky.inputs["Value"])
    lit = nodes.new("ShaderNodeMix")
    lit.data_type = "RGBA"
    colors = [s for s in lit.inputs if s.type == "RGBA"]
    links.new(sky.outputs["Result"], next(s for s in lit.inputs if s.type == "VALUE"))
    links.new(ramp.outputs["Color"], colors[0])
    colors[1].default_value = (0.19, 0.21, 0.055, 1)

    hollow = nodes.new("ShaderNodeAmbientOcclusion")
    hollow.inputs["Distance"].default_value = 3
    links.new(next(s for s in lit.outputs if s.type == "RGBA"), hollow.inputs["Color"])
    links.new(hollow.outputs["Color"], shader.inputs["Base Color"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.6
    bump.inputs["Distance"].default_value = 0.3
    links.new(fibre.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return material


def petal_material():
    """The painted petal colors, with soft veins and darker overlaps."""
    material, nodes, links, shader = node_tools("Petal")
    paint = nodes.new("ShaderNodeAttribute")
    paint.attribute_name = "Paint"
    veins = add_noise(nodes, links, 0.7, (1, 1, 0.35))
    shade = nodes.new("ShaderNodeMapRange")
    shade.inputs["From Min"].default_value = 0.3
    shade.inputs["From Max"].default_value = 0.7
    shade.inputs["To Min"].default_value = 0.72
    shade.inputs["To Max"].default_value = 1.15
    links.new(veins.outputs["Fac"], shade.inputs["Value"])
    scaled = nodes.new("ShaderNodeVectorMath")
    scaled.operation = "SCALE"
    links.new(paint.outputs["Color"], scaled.inputs[0])
    links.new(shade.outputs["Result"], scaled.inputs["Scale"])
    hollow = nodes.new("ShaderNodeAmbientOcclusion")
    hollow.inputs["Distance"].default_value = 2.2
    links.new(scaled.outputs["Vector"], hollow.inputs["Color"])
    links.new(hollow.outputs["Color"], shader.inputs["Base Color"])
    links.new(hollow.outputs["Color"], shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = 0.25
    shader.inputs["Roughness"].default_value = 0.6
    return material


def paint(obj, material):
    obj.data.materials.clear()
    obj.data.materials.append(material)


def unwrap_rose(rose):
    """Petals lie flat in the texture, and the green parts fill the rest."""
    kit.activate(rose)
    petals = rose.data.materials.find("Petal")
    bpy.ops.object.mode_set(mode="EDIT")
    for is_petal in (True, False):
        bpy.ops.mesh.select_all(action="DESELECT")
        bpy.ops.object.mode_set(mode="OBJECT")
        for face in rose.data.polygons:
            face.select = (face.material_index == petals) == is_petal
        bpy.ops.object.mode_set(mode="EDIT")
        if is_petal:
            bpy.ops.uv.unwrap(method="ANGLE_BASED")
        else:
            bpy.ops.uv.smart_project(angle_limit=math.radians(66))
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=0.003)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_rose(rose):
    image = bpy.data.images.new("RoseColor", TEXTURE, TEXTURE)
    for material in rose.data.materials:
        node = material.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        material.node_tree.nodes.active = node
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    settings = scene.render.bake
    settings.use_selected_to_active = False
    settings.use_pass_direct = settings.use_pass_indirect = False
    settings.use_pass_color = True
    settings.margin = 6
    kit.activate(rose)
    bpy.ops.object.bake(type="DIFFUSE")
    image.pack()

    material, nodes, links, shader = node_tools("Rose")
    color = nodes.new("ShaderNodeTexImage")
    color.image = image
    links.new(color.outputs["Color"], shader.inputs["Base Color"])
    links.new(color.outputs["Color"], shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = 0.25
    paint(rose, material)
    for face in rose.data.polygons:
        face.material_index = 0
    rose.data.color_attributes.remove(rose.data.color_attributes["Paint"])


def export(obj, path):
    kit.activate(obj)
    bpy.ops.export_scene.gltf(
        filepath=path,
        use_selection=True,
        export_format="GLB",
        export_image_format="WEBP",
        export_image_quality=75,
        export_animations=False,
    )


def main():
    folder = kit.ARGS[0]
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    green = green_material()

    stem, leaves, flower = build_rose()
    paint(stem, green)
    paint(leaves, green)
    paint(flower, petal_material())
    rose = join([stem, leaves, flower], "Rose")
    unwrap_rose(rose)
    bake_rose(rose)
    export(rose, os.path.join(folder, "rose.glb"))
    rose.hide_render = True

    high, vine = build_vine()
    high.data.materials.clear()
    kit.bake(high, vine, green_material())
    export(vine, os.path.join(folder, "thorn-vine.glb"))
    for obj in (rose, vine):
        obj.data.calc_loop_triangles()
        size = tuple(round(d) for d in obj.dimensions)
        print("MODEL", obj.name, len(obj.data.loop_triangles), size)


if __name__ == "__main__":
    main()
