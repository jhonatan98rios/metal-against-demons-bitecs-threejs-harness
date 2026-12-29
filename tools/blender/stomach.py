"""Builds the giant stomach of the Gluttony map.

Run: blender -b --factory-startup -P tools/blender/stomach.py -- <output folder> [part ...]

The parts are flesh, ribs, pool and skull. Without a name, all of them are made.
They do not need each other, so they can run at the same time. Three more parts
read the files of the folder and write images next to them: `closeup` shows each
model (`closeup:skull` shows only one), and `middle` and `corner` show two places of the map as the top-down
camera of the game sees them.

It writes rib-arch.glb, acid-pool.glb, leviathan-skull.glb, flesh.jpg and
flesh-normal.jpg. One unit here is one unit in the game. The models are repeated
many times on phones, so they stay under 2000 triangles, with textures of 512
pixels or less.
"""

import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dead_tree as kit  # noqa: E402
import store_kit  # noqa: E402
from rose_garden import add_noise, export, join, make_object, node_tools, paint  # noqa: E402

TEXTURE = 512
FLESH_TEXTURE = 1024
# World units covered by one repeat of the flesh, as in createRockGround.ts.
FLESH_SIZE = 90


def linear(color):
    """Color of a "#rrggbb" text, as Blender wants it."""
    parts = [int(color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c < 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


FLESH = linear("#6b2f28")
HOLLOW = linear("#2e1214")
FAT = linear("#b98a45")
BONE = linear("#d8c49a")
STAIN = linear("#5a3420")
ACID = linear("#c6d92e")
ACID_DEEP = linear("#6f8a12")
HAZE = linear("#5c2c1a")
BILE = linear("#b98a4e")
GAS = linear("#bcc548")
SOCKET = linear("#1c0e0a")
LIGHT = linear("#ffd9a0")


# --- flesh texture -----------------------------------------------------------


def band(rng, size, waves, spread, stretch=1.0):
    """Noise of one wave length. Made of whole waves, so it repeats without a seam."""
    freq = np.fft.fftfreq(size, 1 / size)
    fx, fy = np.meshgrid(freq, freq)
    keep = np.exp(-((np.hypot(fx * stretch, fy) - waves) ** 2) / (2 * spread**2))
    field = np.fft.ifft2(np.fft.fft2(rng.standard_normal((size, size))) * keep).real
    return field / field.std(), keep


def folds(rng, size, waves):
    """Winding folds: noise that is sharpened again and again at one wave length."""
    field, keep = band(rng, size, waves, waves * 0.22, 1.35)
    for _ in range(14):
        field = np.fft.ifft2(np.fft.fft2(np.tanh(field * 1.6)) * keep).real
        field /= field.std()
    return field


def ease(value, low, high):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (np.asarray(b) - a) * t[..., None]


def save_image(name, pixels, path, data=False):
    size = pixels.shape[0]
    image = bpy.data.images.new(name, size, size)
    if data:
        image.colorspace_settings.name = "Non-Color"
    full = np.ones((size, size, 4), np.float32)
    full[..., :3] = pixels
    image.pixels.foreach_set(full.ravel())
    image.filepath_raw = path
    image.file_format = "JPEG"
    image.save(quality=82)
    return image


def flesh_images(folder):
    rng = np.random.default_rng(4)
    size = FLESH_TEXTURE
    wide, _ = band(rng, size, 2.5, 1.0)
    fold = folds(rng, size, 13)
    small, _ = band(rng, size, 38, 12)
    pores, _ = band(rng, size, 120, 30)
    vein_path, _ = band(rng, size, 5, 2)

    round_fold = np.sqrt(ease(fold, -1.5, 1.3))
    height = round_fold * 1.0 + small * 0.035 + pores * 0.008 + wide * 0.1
    # Slope along each side, in pixels. np.roll keeps the seam closed.
    scale = size / 34
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * scale / 2
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * scale / 2
    normal = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)

    # Low contrast on purpose: the enemies must stand out from the ground.
    shape = (size, size, 3)
    base = mix(np.broadcast_to(np.array(FLESH) * 0.72, shape), np.array(FLESH) * 1.12, ease(wide + small * 0.3, -1.4, 1.4))
    dark = np.array(HOLLOW) * 0.55 + np.array(FLESH) * 0.3
    color = mix(np.broadcast_to(dark, shape), base, ease(round_fold, 0.1, 0.75))
    fat = ease(round_fold, 0.7, 1.0) * ease(wide + small * 0.4, 0.1, 2.2)
    color = mix(color, FAT, fat * 0.3)
    vein = (1 - ease(np.abs(vein_path + small * 0.06), 0.02, 0.09)) * ease(round_fold, 0.3, 0.8)
    color = mix(color, linear("#3a1020"), vein * 0.6)
    # The game has no gloss, so the wet shine is painted on one side of the folds.
    shine = np.array((0.1, 0.5, 0.86))
    gloss = np.clip(normal @ (shine / np.linalg.norm(shine)), 0, 1) ** 24
    color = mix(color, LIGHT, gloss * 0.09)
    srgb = np.where(color < 0.0031308, color * 12.92, 1.055 * np.maximum(color, 1e-6) ** (1 / 2.4) - 0.055)
    return (
        save_image("Flesh", np.clip(srgb, 0, 1), os.path.join(folder, "flesh.jpg")),
        save_image("FleshNormal", normal * 0.5 + 0.5, os.path.join(folder, "flesh-normal.jpg"), True),
    )


# --- shapes ------------------------------------------------------------------


def pipe(points, radii, sides=14, flat=1.0):
    """Closed smooth tube. `flat` squeezes its section."""
    verts, faces = [], []
    for i, point in enumerate(points):
        along = points[min(len(points) - 1, i + 1)] - points[max(0, i - 1)]
        frame = along.to_track_quat("Z", "Y")
        for s in range(sides):
            a = math.tau * s / sides
            verts.append(point + frame @ Vector((math.cos(a) * radii[i], math.sin(a) * radii[i] * flat, 0)))
    for i in range(len(points) - 1):
        for s in range(sides):
            a, b = i * sides + s, i * sides + (s + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple(range(len(verts) - sides, len(verts))))
    return verts, faces


def ball(center, size, rings=12, sides=20):
    """Closed ball with a different size on each axis."""
    center = Vector(center)
    points = [center + Vector((0, 0, -size[2] * math.cos(math.pi * (i + 0.03) / (rings + 0.06)))) for i in range(rings + 1)]
    verts, faces = [], []
    for i, point in enumerate(points):
        r = math.sin(math.pi * (i + 0.03) / (rings + 0.06))
        for s in range(sides):
            a = math.tau * s / sides
            verts.append(point + Vector((math.cos(a) * r * size[0], math.sin(a) * r * size[1], 0)))
    for i in range(rings):
        for s in range(sides):
            a, b = i * sides + s, i * sides + (s + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple(range(len(verts) - sides, len(verts))))
    return verts, faces


def skin(name, parts, voxel, material, bumps=0.0, bump_size=0.4, smooth=6):
    """Joins parts that cross each other into one soft surface."""
    obj = make_object(name, parts)
    kit.modify(obj, "REMESH", mode="VOXEL", voxel_size=voxel)
    kit.modify(obj, "SMOOTH", factor=0.5, iterations=smooth)
    if bumps:
        normals = [v.normal.copy() for v in obj.data.vertices]
        for vertex, normal in zip(obj.data.vertices, normals):
            vertex.co += normal * noise.noise(vertex.co * bump_size) * bumps
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    paint(obj, material)
    return obj


def light_copy(high, triangles, floor=-0.6):
    """Copy with few triangles and nothing far below the ground."""
    low = high.copy()
    low.data = high.data.copy()
    bpy.context.collection.objects.link(low)
    kit.activate(low)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.bisect(plane_co=(0, 0, floor), plane_no=(0, 0, 1), clear_inner=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    kit.modify(low, "TRIANGULATE")
    if triangles < len(low.data.polygons):
        kit.modify(low, "DECIMATE", ratio=triangles / len(low.data.polygons))
    return low


# --- materials ---------------------------------------------------------------


def ramp_of(nodes, links, value, stops):
    ramp = nodes.new("ShaderNodeValToRGB")
    elements = ramp.color_ramp.elements
    while len(elements) < len(stops):
        elements.new(0.5)
    for element, (position, color) in zip(elements, stops):
        element.position, element.color = position, (*color, 1)
    links.new(value, ramp.inputs["Fac"])
    return ramp.outputs["Color"]


def height_of(nodes, links, low, high):
    """0 at one height of the model and 1 at another."""
    coords = nodes.new("ShaderNodeTexCoord")
    split = nodes.new("ShaderNodeSeparateXYZ")
    links.new(coords.outputs["Object"], split.inputs["Vector"])
    span = nodes.new("ShaderNodeMapRange")
    span.inputs["From Min"].default_value, span.inputs["From Max"].default_value = low, high
    links.new(split.outputs["Z"], span.inputs["Value"])
    return span.outputs["Result"]


def blend(nodes, links, factor, a, b):
    node = nodes.new("ShaderNodeMix")
    node.data_type = "RGBA"
    first, second = [s for s in node.inputs if s.type == "RGBA"]
    links.new(factor, next(s for s in node.inputs if s.type == "VALUE"))
    for socket, value in ((first, a), (second, b)):
        if isinstance(value, tuple):
            socket.default_value = (*value, 1)
        else:
            links.new(value, socket)
    return next(s for s in node.outputs if s.type == "RGBA")


def finish(nodes, links, shader, color, height, bump, reach):
    """Dark hollows and small relief."""
    hollow = nodes.new("ShaderNodeAmbientOcclusion")
    hollow.inputs["Distance"].default_value = reach
    links.new(color, hollow.inputs["Color"])
    links.new(hollow.outputs["Color"], shader.inputs["Base Color"])
    relief = nodes.new("ShaderNodeBump")
    relief.inputs["Strength"].default_value = bump
    relief.inputs["Distance"].default_value = 0.3
    links.new(height, relief.inputs["Height"])
    links.new(relief.outputs["Normal"], shader.inputs["Normal"])


def bone_material(name, clean_from):
    """Old bone, eaten and stained by the acid close to the ground."""
    material, nodes, links, shader = node_tools(name)
    grain = add_noise(nodes, links, 0.55, (1, 1, 1)).outputs["Fac"]
    dirt = tuple(b * 0.45 + s * 0.35 for b, s in zip(BONE, STAIN))
    clean = ramp_of(nodes, links, grain, [(0.32, dirt), (0.55, BONE)])
    color = blend(nodes, links, height_of(nodes, links, 0.3, clean_from), STAIN, clean)
    finish(nodes, links, shader, color, grain, 0.7, 2.5)
    return material


def cracked_bone_material():
    """Bone with cracks, bright worn edges and dirt in the hollows."""
    material, nodes, links, shader = node_tools("CrackedBone")
    grain = add_noise(nodes, links, 0.7, (1.6, 0.5, 1.6)).outputs["Fac"]
    dirt = tuple(b * 0.3 + s * 0.5 for b, s in zip(BONE, STAIN))
    color = ramp_of(nodes, links, grain, [(0.3, dirt), (0.5, tuple(c * 0.95 for c in BONE)), (0.68, tuple(min(1, c * 1.25) for c in BONE))])
    # Cracks follow the edges of cells that are bent by noise.
    bend = add_noise(nodes, links, 0.9, (1, 1, 1))
    coords = nodes.new("ShaderNodeTexCoord")
    push = nodes.new("ShaderNodeVectorMath")
    push.operation = "MULTIPLY_ADD"
    push.inputs[1].default_value = (1.6, 1.6, 1.6)
    links.new(bend.outputs["Color"], push.inputs[0])
    links.new(coords.outputs["Object"], push.inputs[2])
    cells = nodes.new("ShaderNodeTexVoronoi")
    cells.feature = "DISTANCE_TO_EDGE"
    cells.inputs["Scale"].default_value = 0.17
    links.new(push.outputs["Vector"], cells.inputs["Vector"])
    crack = nodes.new("ShaderNodeMapRange")
    crack.inputs["From Min"].default_value, crack.inputs["From Max"].default_value = 0.002, 0.012
    links.new(cells.outputs["Distance"], crack.inputs["Value"])
    color = blend(nodes, links, crack.outputs["Result"], tuple(c * 0.8 for c in STAIN), color)
    shape = nodes.new("ShaderNodeNewGeometry")
    worn = nodes.new("ShaderNodeMapRange")
    worn.inputs["From Min"].default_value, worn.inputs["From Max"].default_value = 0.42, 0.5
    links.new(shape.outputs["Pointiness"], worn.inputs["Value"])
    color = blend(nodes, links, worn.outputs["Result"], tuple(c * 0.8 for c in STAIN), color)
    color = blend(nodes, links, height_of(nodes, links, 0.2, 2.4), STAIN, color)
    finish(nodes, links, shader, color, grain, 0.8, 2.2)
    return material


def horn_material():
    """Dark horn, lighter at the root."""
    material, nodes, links, shader = node_tools("Horn")
    grain = add_noise(nodes, links, 1.2, (1, 1, 1)).outputs["Fac"]
    root = ramp_of(nodes, links, grain, [(0.35, STAIN), (0.65, tuple(c * 0.6 for c in BONE))])
    color = blend(nodes, links, height_of(nodes, links, 7.5, 12.5), root, linear("#2a1a14"))
    finish(nodes, links, shader, color, grain, 0.6, 1)
    return material


def socket_material():
    """The holes of the skull stay dark, or the eyes get lost from above."""
    material, _, _, shader = node_tools("Socket")
    shader.inputs["Base Color"].default_value = (*SOCKET, 1)
    return material


def flesh_material():
    material, nodes, links, shader = node_tools("Flesh")
    lumps = add_noise(nodes, links, 0.6, (1, 1, 0.6)).outputs["Fac"]
    color = ramp_of(nodes, links, lumps, [(0.3, HOLLOW), (0.5, FLESH), (0.72, FAT)])
    finish(nodes, links, shader, color, lumps, 0.8, 2)
    return material


def fat_material():
    material, nodes, links, shader = node_tools("Fat")
    lumps = add_noise(nodes, links, 0.7, (1, 1, 1)).outputs["Fac"]
    top = ramp_of(nodes, links, lumps, [(0.35, FLESH), (0.6, FAT)])
    color = blend(nodes, links, height_of(nodes, links, 0.0, 1.3), HOLLOW, top)
    finish(nodes, links, shader, color, lumps, 0.7, 1.5)
    return material


def acid_material():
    material, nodes, links, shader = node_tools("Acid")
    swirl = add_noise(nodes, links, 0.28, (1, 1, 1))
    swirl.inputs["Distortion"].default_value = 1.6
    color = ramp_of(nodes, links, swirl.outputs["Fac"], [(0.36, ACID_DEEP), (0.56, ACID), (0.7, linear("#eef27a"))])
    links.new(color, shader.inputs["Base Color"])
    links.new(color, shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = 1
    return material


# --- models ------------------------------------------------------------------


def build_ribs(bone, flesh):
    """Two pairs of ribs. The way between the feet is free."""
    ribs, mounds = [], []
    # (side, depth, reach, height, how far it goes before it breaks)
    for side, y, reach, top, end in ((-1, -5, 13, 22, 1), (1, -5, 13, 21, 0.94), (-1, 5, 11.5, 18.5, 0.66), (1, 5, 12, 19.5, 1)):
        points, radii = [], []
        for i in range(25):
            t = i / 24 * end
            a = math.radians(-12 + 98 * t)
            x = side * (reach * math.cos(a) ** 0.8 if a < math.pi / 2 else 0)
            bow = math.sin(math.pi * t)
            points.append(Vector((x + side * bow * 1.2, y - bow * 2.2, top * math.sin(a))))
            radii.append((1.75 - 1.5 * t ** 1.4) * (1 + 0.18 * math.cos(t * 9)))
        ribs.append(pipe(points, radii, 14, 0.72))
        foot = Vector((side * reach, y, 0))
        mounds.append(ball(foot, (3.9, 3.6, 1.9)))
        mounds.append(ball(foot + Vector((-side * 0.3, -0.2, 1.2)), (2.5, 2.4, 2.4)))
        for k in range(3):
            a = k * 2.2 + y + side
            mounds.append(ball(foot + Vector((math.cos(a) * 3.2, math.sin(a) * 3, 0)), (1.9, 1.7, 1.2)))
    bones = skin("Ribs", ribs, 0.2, bone, 0.35)
    feet = skin("Mounds", mounds, 0.22, flesh, 0.5, 0.7)
    return [bones, feet], [light_copy(bones, 700), light_copy(feet, 420)]


def build_pool(bone, fat, acid):
    rng = random.Random(12)
    ring = []
    for i in range(72):
        a = math.tau * i / 72
        wave = noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, 4)))
        lump = 1 + 0.4 * noise.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, 9)))
        r = 9.2 + wave * 1.5
        ring.append(ball((math.cos(a) * r, math.sin(a) * r, 0.1), (1.55 * lump, 1.55 * lump, 1.35 * lump), 8, 12))
    rim = skin("Rim", ring, 0.2, fat, 0.4, 0.6, 5)

    center = [Vector((0, 0, 0.45))]
    edge = [Vector((math.cos(math.tau * i / 28) * 9.6, math.sin(math.tau * i / 28) * 9.6, 0.45)) for i in range(28)]
    surface = (center + edge, [(0, i + 1, (i + 1) % 28 + 1) for i in range(28)])
    bubbles = []
    for _ in range(9):
        a, r, size = rng.uniform(0, math.tau), rng.uniform(1, 6.8), rng.uniform(0.45, 1.25)
        bubbles.append(ball((math.cos(a) * r, math.sin(a) * r, 0.35), (size, size, size * 0.8), 6, 9))
    liquid = make_object("Acid", [surface, *bubbles])
    paint(liquid, acid)

    # A long bone that sinks, with the two knobs of its free end.
    start, stop = Vector((-1.5, 1.5, -0.8)), Vector((4.6, 3.8, 4.4))
    shaft = [start.lerp(stop, i / 10) for i in range(11)]
    radii = [0.62 + 0.3 * abs(i / 5 - 1) ** 3 for i in range(11)]
    knobs = [ball(stop + Vector((0.35 * s, -0.6 * s, 0.15)), (0.95, 0.95, 0.9), 8, 12) for s in (-1, 1)]
    limb = skin("Limb", [pipe(shaft, radii, 12), *knobs], 0.14, bone, 0.15)
    lows = [light_copy(rim, 640), light_copy(liquid, 700, 0.3), light_copy(limb, 170)]
    return [rim, liquid, limb], lows


def curve(points, steps=12):
    """Smooth line through a few points."""
    points = [Vector(p) for p in points]
    points = [points[0] * 2 - points[1], *points, points[-1] * 2 - points[-2]]
    line = []
    for a, b, c, d in zip(points, points[1:], points[2:], points[3:]):
        for i in range(steps):
            t = i / steps
            line.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return [*line, points[-2]]


def ridge(points, first, last, sides=12):
    """Bar of bone, whose radius goes from one value to the other."""
    line = curve(points)
    end = len(line) - 1
    return pipe(line, [first + (last - first) * i / end for i in range(end + 1)], sides)


def build_skull(bone, horn, flesh):
    """Horned beast with a long snout. The back of the head sinks in the flesh."""
    shapes = [ball((0, 4.6, 4.7), (2.9, 3.7, 2.6))]
    # The snout is a wedge: high between the eyes, low and narrow at the nose.
    for i in range(12):
        t = i / 11
        shapes.append(ball((0, 2.6 - 11.0 * t, 4.4 - 1.6 * t), (2.35 - 0.95 * t, 1.6, 1.9 - 0.75 * t)))
    shapes.append(ridge([(0, 4, 7.0), (0, 0, 6.2), (0, -4, 5.0), (0, -6.4, 4.3)], 0.7, 0.35))
    holes, teeth, horns = [], [], []
    for side in (-1, 1):

        def at(*points):
            return [(x * side, y, z) for x, y, z in points]

        shapes += [
            # Temple and the walls of the eye, which the hole below digs in.
            ball((side * 2.5, 3.2, 5.6), (1.9, 2.6, 1.6)),
            ball((side * 2.8, 0.4, 4.7), (1.75, 2.5, 1.8)),
            # Fills the corner between the eye, the brow and the snout.
            ball((side * 1.9, -2.4, 4.6), (1.0, 2.0, 1.3)),
            # Brow: low and forward at the nose, high at the temple. It looks angry.
            ridge(at((0.6, -3.2, 5.2), (1.9, -1.9, 6.2), (3.5, -0.3, 7.0), (4.5, 1.9, 7.2)), 0.5, 0.7),
            # Bar behind the eye, and the cheek bone, with an open space behind.
            ridge(at((4.3, 1.8, 7.0), (4.4, 2.0, 5.2), (4.1, 1.6, 3.4)), 0.7, 0.7),
            ridge(at((1.7, -4.6, 3.0), (3.0, -2.2, 3.0), (4.0, 0.8, 3.2), (4.2, 3.8, 3.6), (2.9, 6.4, 4.0)), 0.7, 0.75),
            # Edge that holds the teeth, swollen over the fang.
            ridge(at((3.2, 0.6, 2.3), (2.5, -3.0, 2.2), (1.75, -6.0, 2.1), (1.2, -8.8, 2.1)), 0.6, 0.7),
            ball((side * 1.35, -7.3, 2.7), (0.75, 1.1, 1.2)),
            ball((side * 1.7, 7.6, 5.6), (1.3, 0.9, 1.3)),
        ]
        holes += [
            ball((side * 3.5, -0.9, 4.95), (1.6, 1.9, 1.25), 14, 22),
            ball((side * 0.62, -8.2, 3.9), (0.36, 1.15, 0.7), 14, 22),
        ]
        # Fang second. One tooth is missing on the left, and one is broken on the right.
        for i, size in enumerate((0.9, 2.0, 0.85, 1.25, 1.05, 0.85, 0.65)):
            if (side, i) == (-1, 3):
                continue
            y = (-8.7, -7.5, -6.0, -4.9, -3.6, -2.4, -1.3)[i]
            x = side * (0.75, 1.5, 1.75, 2.0, 2.3, 2.55, 2.8)[i]
            stop = 0.55 if (side, i) == (1, 4) else 1
            tooth = [Vector((x + side * 0.25 * t * size, y + 0.75 * size * t * t, 2.1 - 2.3 * size * t)) for t in (0, 0.3 * stop, 0.6 * stop, 0.85 * stop, stop)]
            wide = 0.36 + 0.13 * size
            teeth.append(pipe(tooth, [wide, wide * 0.95, wide * 0.7, wide * 0.38, wide * (0.5 if stop < 1 else 0.08)], 8))
        line = curve(at((2.2, 5.0, 6.4), (4.6, 5.8, 6.9), (6.9, 7.0, 8.6), (7.6, 7.6, 11.2), (6.8, 6.9, 13.4)), 14)
        end = len(line) - 1
        rings = [1.3 * (1 - i / end) ** 0.75 * (1 + 0.1 * abs(math.sin(i * 0.62)) * (1 - i / end)) + 0.05 for i in range(end + 1)]
        horns.append(kit.tube((line, rings), 0, 16))

    head = skin("Head", shapes, 0.12, bone, 0.12, 0.7, 9)
    normals = [v.normal.copy() for v in head.data.vertices]
    for vertex, normal in zip(head.data.vertices, normals):
        # Long shallow grooves along the snout, as in old bone.
        grain = noise.noise(Vector((vertex.co.x * 2.2, vertex.co.y * 0.5, vertex.co.z * 2.2)))
        vertex.co += normal * grain * 0.08
    cut = skin("Holes", holes, 0.1, socket_material(), smooth=1)
    kit.modify(head, "BOOLEAN", operation="DIFFERENCE", object=cut, material_mode="TRANSFER")
    bpy.data.objects.remove(cut)
    kit.modify(head, "SMOOTH", factor=0.4, iterations=1)
    fangs, tips = make_object("Teeth", teeth), make_object("Horns", horns)
    paint(fangs, bone)
    paint(tips, horn)
    tilt = Matrix.Translation((0, 0, 0.5)) @ Euler((math.radians(-7), 0, math.radians(8))).to_matrix().to_4x4()
    for obj in (head, fangs, tips):
        obj.data.transform(tilt)
        obj.data.update()

    mounds = [ball((math.cos(a) * 4.4, 5.4 + math.sin(a) * 3.4, 0), (2.4, 2.2, 1.7)) for a in (i * math.tau / 9 for i in range(9))]
    nest = skin("Nest", mounds, 0.22, flesh, 0.5, 0.7)
    lows = [light_copy(head, 620), light_copy(fangs, 210), light_copy(tips, 140), light_copy(nest, 130)]
    return [head, fangs, tips, nest], lows


# --- bake --------------------------------------------------------------------


def bake(name, highs, lows, glows=False, reach=0.8, texture=TEXTURE, scale=1):
    """Moves the detail of the high models to the textures of one light mesh. `scale`
    changes the size of the result, and not of the detail."""
    low = join(lows, name)
    kit.activate(low)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
    bpy.ops.object.mode_set(mode="OBJECT")

    material, nodes, links, shader = node_tools(name)
    passes = [("DIFFUSE", "Color"), ("NORMAL", "Normal")] + ([("EMIT", "Glow")] if glows else [])
    images = {}
    for kind, label in passes:
        image = bpy.data.images.new(name + label, texture, texture)
        if kind == "NORMAL":
            image.colorspace_settings.name = "Non-Color"
        node = nodes.new("ShaderNodeTexImage")
        node.image = image
        images[kind] = node
    low.data.materials.clear()
    low.data.materials.append(material)
    low.data.polygons.foreach_set("material_index", [0] * len(low.data.polygons))

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    store_kit.use_gpu()
    scene.cycles.samples = 24
    settings = scene.render.bake
    settings.use_selected_to_active = True
    settings.cage_extrusion = reach
    settings.max_ray_distance = 2.6
    settings.margin = 6
    settings.use_pass_direct = settings.use_pass_indirect = False
    settings.use_pass_color = True
    for kind, _ in passes:
        nodes.active = images[kind]
        kit.activate(low)
        for high in highs:
            high.select_set(True)
        bpy.ops.object.bake(type=kind)
        images[kind].image.pack()

    # The wires come after the bake, which must not read what it writes.
    links.new(images["DIFFUSE"].outputs["Color"], shader.inputs["Base Color"])
    turn = nodes.new("ShaderNodeNormalMap")
    links.new(images["NORMAL"].outputs["Color"], turn.inputs["Color"])
    links.new(turn.outputs["Normal"], shader.inputs["Normal"])
    if glows:
        links.new(images["EMIT"].outputs["Color"], shader.inputs["Emission Color"])
        shader.inputs["Emission Strength"].default_value = 1
    for high in highs:
        bpy.data.objects.remove(high)
    low.data.transform(Matrix.Scale(scale, 4))
    low.data.update()
    low.data.calc_loop_triangles()
    print("MODEL", name, len(low.data.loop_triangles), tuple(round(d, 1) for d in (max(v.co[i] for v in low.data.vertices) - min(v.co[i] for v in low.data.vertices) for i in range(3))))
    return low


# --- preview -----------------------------------------------------------------


def far_haze(nodes, links):
    """The haze of the game, which grows with the distance."""
    eye = nodes.new("ShaderNodeCameraData")
    far = nodes.new("ShaderNodeMapRange")
    far.inputs["From Min"].default_value, far.inputs["From Max"].default_value = 80, 360
    links.new(eye.outputs["View Distance"], far.inputs["Value"])
    return far.outputs["Result"]


def flat_look(material, haze):
    """No gloss, as in the game."""
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Specular IOR Level"].default_value = 0
    if not haze:
        return
    out = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")
    gas = nodes.new("ShaderNodeEmission")
    gas.inputs["Color"].default_value = (*HAZE, 1)
    both = nodes.new("ShaderNodeMixShader")
    links.new(far_haze(nodes, links), both.inputs[0])
    links.new(shader.outputs[0], both.inputs[1])
    links.new(gas.outputs[0], both.inputs[2])
    links.new(both.outputs[0], out.inputs["Surface"])


def grid(name, columns, rows, point):
    """Sheet of `columns` by `rows` points, with its texture position."""
    verts, uvs = zip(*(point(c, r) for r in range(rows) for c in range(columns)))
    faces = [(r * columns + c, r * columns + c + 1, (r + 1) * columns + c + 1, (r + 1) * columns + c) for r in range(rows - 1) for c in range(columns - 1)]
    obj = make_object(name, [(list(verts), faces)])
    layer = obj.data.uv_layers.new(name="UVMap")
    for loop in obj.data.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    return obj


def flesh_look(name, images, shaded=False):
    material, nodes, links, shader = node_tools(name)
    color, relief = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeTexImage")
    color.image, relief.image = images
    turn = nodes.new("ShaderNodeNormalMap")
    links.new(color.outputs["Color"], shader.inputs["Base Color"])
    if shaded:
        light, dim = nodes.new("ShaderNodeAttribute"), nodes.new("ShaderNodeVectorMath")
        light.attribute_name, dim.operation = "Paint", "MULTIPLY"
        links.new(color.outputs["Color"], dim.inputs[0])
        links.new(light.outputs["Color"], dim.inputs[1])
        links.new(dim.outputs["Vector"], shader.inputs["Base Color"])
    links.new(relief.outputs["Color"], turn.inputs["Color"])
    links.new(turn.outputs["Normal"], shader.inputs["Normal"])
    return material


def ground(images):
    def point(c, r):
        x, y = c * 1000 - 500, r * 1000 - 500
        return Vector((x, y, 0)), (x / FLESH_SIZE, y / FLESH_SIZE)

    obj = grid("Ground", 2, 2, point)
    paint(obj, flesh_look("Ground", images))
    return obj


def wall(images, start, along, outwards, length):
    """Stomach wall: thick upright folds that wind a little. Straight at the foot."""
    lights = []

    def point(c, r):
        a, z = c * 1.5, r * 2.5 - 3
        winding = a / 30 + 0.9 * noise.noise(Vector((a / 70, z / 60, start.x))) + 0.18 * math.sin(z / 17)
        fold = abs(math.sin(winding * math.pi)) ** 0.55
        # Rings of muscle cross the folds and pinch them.
        ring = 0.12 * math.sin(z / 5.5 + 2 * noise.noise(Vector((a / 40, 3, 1))))
        relief = 1 + 21 * min(1, max(0, z / 28))
        depth = max(0, z) * 0.22 + (1 - fold + ring * fold + 0.12) * relief
        light = 0.12 + 1.25 * fold**1.6 * (1 - 0.9 * max(0, ring))
        lights.append((light, light * 0.95, light * 0.9))
        return start + along * a + outwards * depth + Vector((0, 0, z)), (a / 75, z / 190)

    obj = grid("Wall", int(length / 1.5) + 1, 44, point)
    layer = obj.data.color_attributes.new("Paint", "FLOAT_COLOR", "POINT")
    for item, light in zip(layer.data, lights):
        item.color = (*light, 1)
    paint(obj, flesh_look("Wall", images, True))
    return obj


def gas_look(name, strength, waves, low, high):
    """Cloudy gas. The `Paint` of the mesh says how much of it each place has. Thick
    gas is green like the acid, and thin gas is the color of bile."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    out = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")
    cloud = add_noise(nodes, links, waves, (1, 1, 0.5))
    cloud.inputs["Detail"].default_value = 3
    cloud.inputs["Distortion"].default_value = 0.7
    soft = nodes.new("ShaderNodeMapRange")
    soft.interpolation_type = "SMOOTHSTEP"
    soft.inputs["From Min"].default_value, soft.inputs["From Max"].default_value = low, high
    links.new(cloud.outputs["Fac"], soft.inputs["Value"])
    place = nodes.new("ShaderNodeAttribute")
    place.attribute_name = "Paint"
    amount = nodes.new("ShaderNodeMath")
    amount.operation, amount.use_clamp = "MULTIPLY", True
    links.new(soft.outputs["Result"], amount.inputs[0])
    links.new(place.outputs["Fac"], amount.inputs[1])
    thin = nodes.new("ShaderNodeMath")
    thin.operation = "MULTIPLY"
    thin.inputs[1].default_value = strength
    links.new(amount.outputs[0], thin.inputs[0])
    tint = ramp_of(nodes, links, place.outputs["Fac"], [(0.25, tuple(c * 0.55 for c in BILE)), (0.8, tuple(c * 0.7 for c in GAS))])
    glow, clear, both = nodes.new("ShaderNodeEmission"), nodes.new("ShaderNodeBsdfTransparent"), nodes.new("ShaderNodeMixShader")
    links.new(blend(nodes, links, far_haze(nodes, links), tint, HAZE), glow.inputs["Color"])
    links.new(thin.outputs[0], both.inputs[0])
    links.new(clear.outputs[0], both.inputs[1])
    links.new(glow.outputs[0], both.inputs[2])
    links.new(both.outputs[0], out.inputs["Surface"])
    return material


def fill(obj, amounts):
    layer = obj.data.color_attributes.new("Paint", "FLOAT_COLOR", "POINT")
    for item, amount in zip(layer.data, amounts):
        item.color = (min(1, amount),) * 3 + (1,)
    obj.visible_shadow = False


def gas(pools):
    """Gas that leaves the acid: three layers over the ground, thicker around the
    pools, and a plume over each pool that leans to one side."""
    for i, (z, thin, thick, reach) in enumerate(((0.9, 0.26, 0.85, 25), (3.0, 0.17, 0.75, 22), (5.5, 0.07, 0.7, 18))):
        layer = grid("Gas", 121, 101, lambda c, r: (Vector((c * 5 - 300, r * 5 - 110, z)), (0, 0)))
        amounts = []
        for vertex in layer.data.vertices:
            near = max(math.exp(-(((vertex.co.x - x - i * 4) ** 2 + (vertex.co.y - y) ** 2) / (reach * size) ** 2)) for x, y, size in pools)
            amounts.append(thin + thick * near)
        fill(layer, amounts)
        paint(layer, gas_look("Gas", 0.8, 0.05 + i * 0.014, 0.4, 0.68))
    plume_look = gas_look("Plume", 0.75, 0.13, 0.3, 0.68)
    for x, y, size in pools:
        for k, (side, tall) in enumerate(((-3, 25), (3.5, 18))):
            wide = 8.5 * size

            def point(c, r):
                t = r / 14
                lean = t * t * 9
                return Vector((x + side + lean + (c / 10 - 0.5) * 2 * wide * (0.75 + 0.6 * t), y - k * 3 + t * 4, 0.6 + t * tall * size)), (0, 0)

            plume = grid("Plume", 11, 15, point)
            fill(plume, [1.15 * math.sin(math.pi * c / 10) ** 1.5 * (1 - r / 14) ** 1.2 * min(1, r / 2) for r in range(15) for c in range(11)])
            paint(plume, plume_look)


def shoot(path, target, distance, size, lens_angle=60):
    scene = bpy.context.scene
    camera = scene.camera
    camera.location = Vector(target) + Vector((0, -84.5, 36.4)).normalized() * distance
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.sensor_fit = "VERTICAL"
    camera.data.angle = math.radians(lens_angle)
    camera.data.clip_end = 2000
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def load_model(folder, file):
    bpy.ops.import_scene.gltf(filepath=os.path.join(folder, file + ".glb"))
    model = next(o for o in bpy.context.selected_objects if o.type == "MESH")
    model.rotation_mode = "XYZ"
    return model


def stage(folder):
    """The exported files on the ground, with the light of the map."""
    models = [load_model(folder, file) for file in MODELS.values()]
    images = [bpy.data.images.load(os.path.join(folder, file)) for file in ("flesh.jpg", "flesh-normal.jpg")]
    images[1].colorspace_settings.name = "Non-Color"
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    store_kit.use_gpu()
    camera = bpy.data.objects.new("Eye", bpy.data.cameras.new("Eye"))
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy, sun.data.color, sun.data.angle = 3.2, LIGHT, 0.12
    sun.rotation_euler = Vector((-190, -330, -300)).to_track_quat("-Z", "Y").to_euler()
    for obj in (camera, sun):
        scene.collection.objects.link(obj)
    scene.camera = camera
    scene.world = scene.world or bpy.data.worlds.new("World")
    scene.world.use_nodes = True
    nodes, links = scene.world.node_tree.nodes, scene.world.node_tree.links
    back = next(n for n in nodes if n.type == "BACKGROUND")
    # The camera sees the haze where nothing stands, and the light comes from the sky.
    eye = nodes.new("ShaderNodeLightPath")
    seen = blend(nodes, links, eye.outputs["Is Camera Ray"], tuple(c * 0.75 for c in linear("#c9a070")), HAZE)
    links.new(seen, back.inputs["Color"])
    scene.view_settings.view_transform = "Standard"
    scene.cycles.samples = 32
    # Light in the game does not bounce, and the acid does not light the ground.
    scene.cycles.max_bounces = 0
    scene.cycles.transparent_max_bounces = 32
    return models, images


def closeup(folder, only):
    """Every model from two sides, or `only` one of them."""
    models, images = stage(folder)
    for obj in (ground(images), *models):
        flat_look(obj.data.materials[0], False)
    for obj, (part, name) in zip(models, MODELS.items()):
        if only and part != only:
            continue
        for other in models:
            other.hide_render = other is not obj
        shoot(os.path.join(folder, name + ".png"), (0, 0, 5), 42, (800, 700), 45)
        obj.rotation_euler.z = 0.6
        shoot(os.path.join(folder, name + "-side.png"), (0, 0, 5), 34, (800, 700), 45)


# (model, x, y, size, turn)
PLACES = [
    (0, -34, 22, 1.1, 0.25), (1, 27, 12, 1.1, 0.6), (2, 0, 34, 1.15, 0.3),
    (1, -30, -28, 0.9, 2.0), (0, 62, 62, 1.0, -0.5), (2, 84, 20, 1.0, -0.5),
    (1, -12, 86, 1.2, 1.0), (0, -84, 78, 1.2, 0.9), (1, -92, 14, 1.0, 3.0),
    (0, 20, 140, 1.1, 0.1), (2, -60, 140, 1.2, 0.6), (1, 96, 120, 1.1, 2.5),
    (2, 30, -20, 0.26, 0.4), (2, 35, -23, 0.2, -0.9), (2, 28, -25, 0.18, 1.5),
    (0, -20, 210, 1.2, 0.4), (1, 50, 200, 1.2, 0.0), (0, 130, 190, 1.0, -0.3),
]


def preview(folder, corner):
    """The middle of the arena, or a place close to a corner of it."""
    models, images = stage(folder)
    floor = ground(images)
    walls = [
        wall(images, Vector((-185, 165, 0)), Vector((1, 0, 0)), Vector((0, 1, 0)), 470),
        wall(images, Vector((-125, -150, 0)), Vector((0, 1, 0)), Vector((-1, 0, 0)), 375),
    ] if corner else []
    for obj in (floor, *models):
        flat_look(obj.data.materials[0], True)
        obj.hide_render = obj is not floor
    for source, x, y, size, turn in PLACES:
        copy = models[source].copy()
        copy.location, copy.rotation_euler, copy.scale = (x, y, 0), (0, 0, turn), (size,) * 3
        copy.hide_render = False
        bpy.context.scene.collection.objects.link(copy)
    gas([(x, y, size) for source, x, y, size, _ in PLACES if source == 1])
    for obj in walls:
        flat_look(obj.data.materials[0], True)
    name, target = ("corner.png", (-20, 60, 6)) if corner else ("middle.png", (0, 0, 6))
    shoot(os.path.join(folder, name), target, 92, (1600, 900))


MODELS = {"ribs": "rib-arch", "pool": "acid-pool", "skull": "leviathan-skull"}


def build(part):
    if part == "ribs":
        return bake("RibArch", *build_ribs(cracked_bone_material(), flesh_material()), texture=256)
    if part == "pool":
        parts = build_pool(bone_material("SunkBone", 2.5), fat_material(), acid_material())
        return bake("AcidPool", *parts, glows=True, reach=0.3)
    parts = build_skull(cracked_bone_material(), horn_material(), flesh_material())
    return bake("LeviathanSkull", *parts, texture=256, scale=0.75)


def main():
    folder, *parts = kit.ARGS
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for part in parts or ["flesh", *MODELS]:
        if part == "flesh":
            flesh_images(folder)
        elif part.startswith("closeup"):
            closeup(folder, part.partition(":")[2])
        elif part in ("middle", "corner"):
            preview(folder, part == "corner")
        else:
            export(build(part), os.path.join(folder, MODELS[part] + ".glb"))


if __name__ == "__main__":
    main()
