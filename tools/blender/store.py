"""Builds the infernal music store of the /store page.

Run: blender -b --factory-startup -P tools/blender/store.py -- public/store/store.glb [preview.png] [--draft]

Everything is modelled here and lit with Cycles. The light is then baked in two
images, so the page draws the store without any light or shadow of its own.

What the page expects in the file (see src/game/rendering/createStoreScene.ts):
- `room` and `shelf`: the store itself.
- `item_<id>`: one object per item of STORE_ITEMS, with its origin at the base.
- `flame_*`: empties where the page draws fire. The scale is the height.
- `glow_*`: empties where the page draws a halo. The scale is the width.

The camera looks along +Y. The front of the shelf is at Y = 0.
"""

import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import store_kit as kit  # noqa: E402
from store_kit import Part  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1 :]
DRAFT = "--draft" in ARGS
FILES = [a for a in ARGS if not a.startswith("--")]
OUT = FILES[0]
PREVIEW = FILES[1] if len(FILES) > 1 else None

# Same order as STORE_ITEMS in src/game/core/store/upgrades.ts.
ITEM_IDS = [
    "pick", "strings", "tuner",
    "distortion", "sticks", "amp",
    "headphones", "guitar", "cable",
    "metronome", "strap", "score",
]
COLUMNS, ROWS = 3, 4
COLUMN_WIDTH, ROW_HEIGHT, FIRST_ROW = 1.12, 1.1, 0.42
EYE = Vector((0, -12.5, 3.7))
EXPOSURE = 1.0
MARKS = []
RNG = random.Random(9)


def materials():
    covers = kit.printed("CoverPrint", kit.cover_sheet(), 0.3)
    return {
        "wood": kit.wood("Wood", (0.05, 0.018, 0.008), (0.27, 0.105, 0.04)),
        "dark_wood": kit.wood("DarkWood", (0.02, 0.009, 0.006), (0.08, 0.034, 0.018)),
        "back_wood": kit.planks("BackWood", (0.035, 0.013, 0.007), (0.16, 0.062, 0.027), 0.28),
        "wall_wood": kit.planks("WallWood", (0.025, 0.012, 0.009), (0.095, 0.045, 0.028), 0.5),
        "stone": kit.stone_wall("Stone"),
        "floor": kit.lava_floor("Floor"),
        "iron": kit.plain("Iron", (0.13, 0.115, 0.11), 0.42, 0.8),
        "steel": kit.plain("Steel", (0.62, 0.58, 0.54), 0.28, 0.9, 0.1),
        "gold": kit.plain("Gold", (0.85, 0.5, 0.16), 0.32, 0.9, 0.2),
        "bone": kit.plain("Bone", (0.6, 0.47, 0.32), 0.6, 0.0, 0.35),
        "horn": kit.plain("Horn", (0.16, 0.1, 0.075), 0.45, 0.0, 0.4),
        "wax": kit.plain("Wax", (0.85, 0.62, 0.34), 0.5, 0.0, 0.08),
        "black": kit.plain("Black", (0.022, 0.02, 0.022), 0.4),
        "tolex": kit.plain("Tolex", (0.035, 0.03, 0.032), 0.65, 0.0, 0.4),
        "cloth": kit.plain("Cloth", (0.075, 0.062, 0.055), 0.9, 0.0, 0.5),
        "red": kit.plain("RedLacquer", (0.5, 0.018, 0.015), 0.3, 0.0, 0.15, 0.2),
        "orange": kit.plain("Sunburst", (0.75, 0.24, 0.03), 0.22, 0.0, 0.3),
        "cream": kit.plain("Cream", (0.78, 0.66, 0.48), 0.35, 0.0, 0.08),
        "banner": kit.plain("Banner", (0.33, 0.018, 0.014), 0.9, 0.0, 0.4),
        "leather": kit.plain("Leather", (0.2, 0.05, 0.025), 0.5, 0.0, 0.4),
        "leaf": kit.plain("Leaf", (0.07, 0.13, 0.03), 0.6, 0.0, 0.5),
        "ember": kit.shining("Ember", (1, 0.22, 0.02), 9),
        "bulb": kit.shining("Bulb", (1, 0.62, 0.25), 9),
        "screen": kit.shining("Screen", (0.25, 1, 0.2), 1.6),
        "covers": covers,
        "rug": kit.printed("RugPrint", kit.rug_image(), 0.95),
        "score": kit.printed("ScorePrint", kit.score_image(), 0.8),
        "sky": kit.printed("SkyPrint", kit.hell_sky(), 1.0, 1.5),
    }


# --- Pieces used in more than one place ---------------------------------------


def smooth_loop(points, steps=4):
    """Rounds a closed outline."""
    out, n = [], len(points)
    for i in range(n):
        p0, p1, p2, p3 = (Vector(points[(i + k) % n]) for k in (-1, 0, 1, 2))
        for s in range(steps):
            t = s / steps
            out.append(tuple(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2 + (3 * p1 - p0 - 3 * p2 + p3) * t**3)))
    return out


def arc(centre, radius, start, end, steps, plane="xz"):
    """Points of an arc, in degrees."""
    points = []
    for i in range(steps + 1):
        a = math.radians(start + (end - start) * i / steps)
        u, v = math.cos(a) * radius, math.sin(a) * radius
        p = (u, 0, v) if plane == "xz" else (u, v, 0)
        points.append(Vector(centre) + Vector(p))
    return points


def skull_part(m):
    """Skull with one unit of height, looking at the camera, made of joined balls."""
    solid = [
        ((0, 0.1, 0.64), (0.38, 0.46, 0.36)),
        ((0, -0.14, 0.36), (0.27, 0.25, 0.22)),
        ((0.22, -0.18, 0.4), (0.12, 0.16, 0.09)),
        ((-0.22, -0.18, 0.4), (0.12, 0.16, 0.09)),
        ((0, -0.22, 0.2), (0.17, 0.17, 0.14)),
        ((0, -0.2, 0.07), (0.17, 0.17, 0.08)),
        ((0, -0.27, 0.63), (0.27, 0.1, 0.06)),
    ]
    holes = [
        ((0.145, -0.37, 0.5), (0.1, 0.17, 0.085)),
        ((-0.145, -0.37, 0.5), (0.1, 0.17, 0.085)),
        ((0, -0.42, 0.36), (0.05, 0.12, 0.07)),
        ((0, -0.4, 0.135), (0.15, 0.12, 0.018)),
    ]

    def balls(shapes):
        part = Part()
        for (x, y, z), size in shapes:
            rings = [(math.sin(a) * size[0], -math.cos(a) * size[2]) for a in (math.pi * (i + 0.02) / 12.04 for i in range(13))]
            part.lathe(rings, (x, y, z), m["bone"], 20, squash=(1, size[1] / size[0]))
        return part.build("Balls")

    body, cut = balls(solid), balls(holes)
    for obj in (body, cut):
        kit.activate([obj])
        remesh = obj.modifiers.new("Join", "REMESH")
        remesh.mode, remesh.voxel_size = "VOXEL", 0.022
        bpy.ops.object.modifier_apply(modifier="Join")
    kit.activate([body])
    carve = body.modifiers.new("Carve", "BOOLEAN")
    carve.operation, carve.object = "DIFFERENCE", cut
    bpy.ops.object.modifier_apply(modifier="Carve")
    bpy.data.objects.remove(cut)
    soft = body.modifiers.new("Soft", "SMOOTH")
    soft.factor, soft.iterations = 0.5, 3
    bpy.ops.object.modifier_apply(modifier="Soft")
    less = body.modifiers.new("Less", "DECIMATE")
    less.ratio = 520 / max(1, len(body.data.polygons) * 2)
    bpy.ops.object.modifier_apply(modifier="Less")
    skull = kit.from_object(body, m["bone"])
    for i in range(6):
        x = (i - 2.5) * 0.05
        skull.box((0.04, 0.04, 0.07), (x, -0.375 + abs(x) * 0.35, 0.165), m["bone"])
    return skull


def horn(part, m, side, base, size, mat="horn"):
    """Horn that leaves sideways and turns up."""
    points, radii = [], []
    for i in range(7):
        t = i / 6
        a = math.radians(-35 + 150 * t)
        points.append((base[0] + side * size * (0.55 * math.sin(a) + 0.32), base[1] - 0.12 * size * t, base[2] + size * (0.62 - 0.62 * math.cos(a) + 0.35 * t) - 0.1 * size))
        radii.append(size * 0.15 * (1 - t) ** 0.8 + 0.004)
    part.tube(points, radii, m[mat], 6)


def horned_skull(m, skull, size, at, turn=(0, 0, 0), horns=0.75):
    whole = Part().add(skull)
    for side in (-1, 1):
        horn(whole, m, side, (side * 0.2, 0.05, 0.78), horns)
        whole.lathe([(0.001, -0.05), (0.05, 0), (0.001, 0.05)], (side * 0.145, -0.24, 0.5), m["ember"], 6)
    return Part().add(whole, at, turn, size)


def chain(part, m, points, link=0.13):
    """Links along a path. Every other link is turned."""
    path = [Vector(p) for p in points]
    total = sum((b - a).length for a, b in zip(path, path[1:]))
    count = max(2, round(total / (link * 0.72)))
    for i in range(count):
        want = total * (i + 0.5) / count
        for a, b in zip(path, path[1:]):
            step = (b - a).length
            if want <= step:
                break
            want -= step
        at, along = a.lerp(b, min(1, want / step)), (b - a).normalized()
        side = along.cross(Vector((0, 1, 0)))
        side = side.normalized() if side.length > 0.01 else Vector((1, 0, 0))
        if i % 2:
            side = along.cross(side)
        ring = [at + along * math.cos(t) * link * 0.5 + side * math.sin(t) * link * 0.3 for t in (math.tau * k / 6 for k in range(6))]
        part.tube(ring, link * 0.09, m["iron"], 3, closed=True)


def sag(a, b, drop, steps=8):
    a, b = Vector(a), Vector(b)
    return [a.lerp(b, i / steps) - Vector((0, 0, drop * 4 * (i / steps) * (1 - i / steps))) for i in range(steps + 1)]


def mark(kind, at, size):
    MARKS.append((f"{kind}_{len(MARKS)}", Vector(at), size))


def light(kind, at, color, energy, size=0.1, aim=None):
    data = bpy.data.lights.new("Light", kind)
    data.color, data.energy = color, energy
    if kind == "AREA":
        data.size = size
    else:
        data.shadow_soft_size = size
    obj = bpy.data.objects.new("Light", data)
    obj.location = at
    if aim:
        obj.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)


FIRE = (1, 0.36, 0.08)
WARM = (1, 0.6, 0.3)


def candles(part, m, at, heights):
    for i, height in enumerate(heights):
        x, y = at[0] + i * 0.17, at[1] + (0.09 if i % 2 else -0.05)
        z = at[2]
        part.lathe([(0.12, 0), (0.085, 0.03), (0.07, 0.06), (0.068, height), (0.045, height - 0.0)], (x, y, z), m["wax"], 8)
        mark("flame", (x, y, z + height + 0.09), 0.24)
        light("POINT", (x, y - 0.03, z + height + 0.13), FIRE, 7, 0.05)


def torch(part, m, at):
    x, y, z = at
    part.box((0.22, 0.08, 0.5), (x, y, z - 0.45), m["iron"])
    part.lathe([(0.05, -0.75), (0.09, -0.35), (0.2, -0.1), (0.24, 0.05), (0.18, 0.06)], (x, y - 0.3, z), m["iron"], 8)
    part.box((0.07, 0.3, 0.07), (x, y - 0.15, z - 0.45), m["iron"])
    mark("flame", (x, y - 0.32, z + 0.38), 0.95)
    light("POINT", (x, y - 0.55, z + 0.4), FIRE, 160, 0.15)


GUITARS = {
    "v": [(-0.1, 0.42), (0.1, 0.42), (0.6, -0.72), (0.42, -0.86), (0, -0.2), (-0.42, -0.86), (-0.6, -0.72)],
    "strat": smooth_loop([(-0.1, 0.3), (0.1, 0.3), (0.24, 0.5), (0.32, 0.36), (0.25, 0.02), (0.4, -0.4), (0.22, -0.72), (-0.2, -0.74), (-0.42, -0.4), (-0.27, 0.02), (-0.38, 0.4), (-0.32, 0.58), (-0.2, 0.42)], 2),
    "paul": smooth_loop([(-0.1, 0.42), (0.1, 0.36), (0.3, 0.46), (0.28, 0.1), (0.27, -0.05), (0.42, -0.4), (0.24, -0.72), (-0.24, -0.72), (-0.42, -0.4), (-0.27, -0.05), (-0.32, 0.25), (-0.26, 0.42)], 2),
}


def guitar(m, shape, body, plate="black"):
    """Guitar with 2.6 units of height. The origin is the middle of the body."""
    g = Part()
    g.slab(GUITARS[shape], 0.13, (0, 0, 0), m[body])
    inner = [(x * 0.62 + 0.05, z * 0.6 - 0.02) for x, z in GUITARS[shape]]
    if shape != "v":
        g.slab(inner, 0.02, (0, -0.072, 0), m[plate])
    g.box((0.13, 0.07, 1.25), (0, -0.07, 0.86), m["dark_wood"])
    for i in range(6):
        g.box((0.13, 0.008, 0.012), (0, -0.108, 0.5 + i * 0.17), m["steel"])
    for z in (0.12, -0.08):
        g.box((0.24, 0.05, 0.085), (0, -0.09, z), m["black"])
    g.box((0.26, 0.05, 0.06), (0, -0.09, -0.34), m["steel"])
    g.box((0.05, 0.004, 1.75), (0, -0.115, 0.58), m["steel"])
    g.slab([(-0.07, 1.44), (0.07, 1.44), (0.13, 1.6), (0.09, 1.9), (0, 1.8), (-0.09, 1.9), (-0.13, 1.6)], 0.06, (0, -0.03, 0), m[body])
    for i in range(3):
        for side in (-1, 1):
            g.box((0.07, 0.04, 0.045), (side * 0.16, -0.03, 1.58 + i * 0.1), m["steel"])
    for i in range(3):
        g.lathe([(0.032, 0), (0.028, 0.04)], (0.17 + 0.05 * i, -0.075, -0.28 - 0.12 * i), m["gold"], 6, turn=(math.pi / 2, 0, 0))
    return g


def speaker(part, m, at, radius):
    part.lathe([(radius, 0), (radius * 0.93, 0.035), (radius * 0.84, 0.03)], at, m["steel"], 14, turn=(math.pi / 2, 0, 0))
    part.disc(radius * 0.84, (at[0], at[1] - 0.036, at[2]), m["black"], sides=14)
    part.lathe([(radius * 0.34, 0), (radius * 0.2, 0.05)], (at[0], at[1] - 0.034, at[2]), m["cloth"], 10, turn=(math.pi / 2, 0, 0))


def amp_stack(m, width, height, grid):
    """Speaker box with the origin at the base."""
    a = Part()
    a.box((width, 0.55, height), (0, 0, height / 2), m["tolex"])
    a.box((width * 0.9, 0.02, height * 0.88), (0, -0.28, height / 2), m["cloth"])
    for x in (-1, 1):
        for z in (0, 1):
            a.box((0.09, 0.6, 0.09), (x * (width / 2 - 0.03), 0, 0.05 + z * (height - 0.1)), m["iron"])
    cols, rows = grid
    radius = min(width / cols, height / rows) * 0.41
    for c in range(cols):
        for r in range(rows):
            speaker(a, m, ((c - (cols - 1) / 2) * width / cols * 0.92, -0.29, height * (r + 0.5) / rows * 0.94 + height * 0.03), radius)
    a.box((width * 0.3, 0.02, 0.07), (-width * 0.24, -0.3, height * 0.9), m["gold"])
    return a


def amp_head(m, width, height):
    a = Part()
    a.box((width, 0.5, height), (0, 0, height / 2), m["tolex"])
    a.box((width * 0.9, 0.02, height * 0.3), (0, -0.255, height * 0.32), m["gold"])
    a.box((width * 0.9, 0.02, height * 0.36), (0, -0.255, height * 0.7), m["cloth"])
    for i in range(6):
        a.lathe([(0.03 * width, 0), (0.024 * width, 0.05)], ((i - 2.5) * width * 0.13, -0.26, height * 0.32), m["black"], 6, turn=(math.pi / 2, 0, 0))
    a.box((0.05, 0.03, 0.05), (width * 0.41, -0.265, height * 0.32), m["ember"])
    a.tube([(-width * 0.2, 0, height), (-width * 0.12, 0, height + 0.07), (width * 0.12, 0, height + 0.07), (width * 0.2, 0, height)], 0.025, m["black"], 4)
    return a


# --- Items for sale -----------------------------------------------------------


def item_pick(m, skull):
    p = Part()
    outline = smooth_loop([(0, 0.02), (0.2, 0.32), (0.31, 0.58), (0.17, 0.7), (-0.17, 0.7), (-0.31, 0.58), (-0.2, 0.32)], 3)
    p.slab(outline, 0.07, (0, 0, 0.06), m["red"], m["gold"], turn=(-0.12, 0, 0))
    p.add(skull, (0, -0.02, 0.33), (-0.1, 0, 0), 0.28)
    for side in (-1, 1):
        horn(p, m, side, (side * 0.13, 0.02, 0.68), 0.2, "horn")
    p.box((0.4, 0.26, 0.08), (0, 0, 0.04), m["dark_wood"])
    return p


def item_strings(m, _):
    p = Part()
    p.box((0.62, 0.08, 0.66), (0, 0.08, 0.34), m["black"], turn=(-0.12, 0, 0))
    p.picture(0.6, 0.64, (0, 0.034, 0.345), m["strings_label"], turn=(-0.12, 0, 0))
    for i, radius in enumerate((0.21, 0.18, 0.15)):
        ring = arc((0.16, -0.13 - i * 0.02, 0.23), radius, 0, 330, 11)
        p.tube(ring, 0.014, m["gold" if i % 2 else "steel"], 4, closed=True)
    return p


def item_tuner(m, _):
    p = Part()
    p.box((0.66, 0.26, 0.5), (0, 0, 0.27), m["black"], top=(0.94, 0.8))
    p.box((0.7, 0.3, 0.05), (0, 0, 0.025), m["iron"])
    p.box((0.5, 0.02, 0.23), (0, -0.125, 0.35), m["screen"], turn=(-0.05, 0, 0))
    for i in range(7):
        a = math.radians(-54 + i * 18)
        p.box((0.012, 0.01, 0.045), (math.sin(a) * 0.19, -0.14, 0.27 + math.cos(a) * 0.17), m["black"], turn=(0, a, 0))
    p.box((0.016, 0.012, 0.18), (0.03, -0.145, 0.345), m["red"], turn=(0, 0.35, 0))
    for x in (-0.18, 0, 0.18):
        p.lathe([(0.045, 0), (0.038, 0.05)], (x, -0.13, 0.13), m["gold"], 8, turn=(math.pi / 2, 0, 0))
    for side in (-1, 1):
        horn(p, m, side, (side * 0.17, 0, 0.5), 0.23, "bone")
    return p


def item_distortion(m, _):
    p = Part()
    lean = Part()
    lean.box((0.52, 0.14, 0.68), (0, 0, 0.34), m["red"])
    lean.box((0.46, 0.02, 0.2), (0, -0.075, 0.53), m["black"])
    for x in (-0.15, 0, 0.15):
        lean.lathe([(0.055, 0), (0.045, 0.07)], (x, -0.08, 0.54), m["gold"], 8, turn=(math.pi / 2, 0, 0))
    for side in (-1, 1):
        lean.slab([(side * 0.05, 0.31), (side * 0.18, 0.4), (side * 0.17, 0.32)], 0.02, (0, -0.08, 0), m["ember"])
    lean.lathe([(0.09, 0), (0.08, 0.03), (0.05, 0.035), (0.045, 0.08)], (0, -0.07, 0.15), m["steel"], 10, turn=(math.pi / 2, 0, 0))
    p.add(lean, (0, -0.1, 0.02), (-0.32, 0, 0))
    for side in (-1, 1):
        horn(p, m, side, (side * 0.16, 0.12, 0.64), 0.22)
        p.lathe([(0.04, 0), (0.035, 0.09)], (side * 0.26, 0.02, 0.35), m["steel"], 6, turn=(0, side * math.pi / 2, 0))
    return p


def item_sticks(m, _):
    p = Part()
    for side in (-1, 1):
        s = Part()
        s.lathe([(0.02, 0), (0.05, 0.03), (0.04, 0.09), (0.032, 0.16), (0.03, 0.66), (0.022, 0.8), (0.04, 0.84), (0.034, 0.9), (0.01, 0.92)], (0, 0, 0), m["bone"], 7)
        for x in (-0.035, 0.035):
            s.lathe([(0.015, -0.05), (0.05, -0.02), (0.05, 0.03), (0.015, 0.06)], (x, 0, 0), m["bone"], 6)
        p.add(s, (side * 0.27, -0.04 * side, 0.06), (0, -side * 0.62, 0))
    p.lathe([(0.055, -0.03), (0.075, 0), (0.055, 0.03)], (0, -0.02, 0.43), m["leather"], 8, squash=(1.2, 1.4))
    p.box((0.72, 0.22, 0.05), (0, 0, 0.025), m["dark_wood"])
    return p


def item_amp(m, _):
    p = Part()
    p.add(amp_stack(m, 0.92, 0.72, (2, 1)), scale=0.72)
    p.add(amp_head(m, 0.92, 0.36), (0, 0, 0.52), scale=0.72)
    return p


def item_headphones(m, _):
    p = Part()
    p.tube(arc((0, 0, 0.36), 0.29, 0, 180, 10), 0.035, m["black"], 5)
    p.tube(arc((0, 0, 0.36), 0.325, 35, 145, 6), 0.022, m["red"], 4)
    for side in (-1, 1):
        cup = (side * 0.28, 0, 0.27)
        p.lathe([(0.13, -0.05), (0.165, -0.02), (0.165, 0.03), (0.1, 0.07)], cup, m["black"], 10, turn=(math.pi / 2, 0, side * 0.75))
        p.lathe([(0.1, 0.07), (0.05, 0.1)], cup, m["red"], 10, turn=(math.pi / 2, 0, side * 0.75))
        horn(p, m, side, (side * 0.13, 0, 0.64), 0.19, "bone")
    p.lathe([(0.17, 0), (0.17, 0.04), (0.04, 0.07), (0.035, 0.3), (0.06, 0.64)], (0, 0.05, 0), m["dark_wood"], 8)
    return p


def item_guitar(m, _):
    p = Part()
    p.add(guitar(m, "v", "red"), (0.12, 0, 0.32), (-0.08, 0.42, 0), 0.31)
    p.box((0.56, 0.2, 0.05), (0.1, 0.02, 0.025), m["dark_wood"])
    p.box((0.05, 0.05, 0.4), (0.12, 0.1, 0.22), m["iron"])
    return p


def item_cable(m, _):
    p = Part()
    for i, (radius, tilt) in enumerate(((0.33, 0.0), (0.31, 0.12), (0.335, -0.1), (0.3, 0.2))):
        ring = [Vector((v.x, v.y + i * 0.05 - 0.1 + v.z * tilt * 0.4, v.z)) for v in arc((0, 0, 0.37), radius, 0, 336, 14)]
        p.tube(ring, 0.032, m["black"], 5, closed=True)
    p.box((0.13, 0.3, 0.1), (0, 0, 0.68), m["leather"])
    for side in (-1, 1):
        p.tube([(side * 0.05, -0.14, 0.62), (side * 0.1, -0.19, 0.48), (side * 0.11, -0.2, 0.38)], 0.026, m["black"], 5)
        p.lathe([(0.012, 0), (0.026, 0.03), (0.026, 0.1), (0.055, 0.11), (0.05, 0.24)], (side * 0.115, -0.2, 0.16), m["gold"], 7)
    return p


def item_metronome(m, _):
    p = Part()
    p.box((0.56, 0.36, 0.07), (0, 0, 0.035), m["dark_wood"])
    p.box((0.5, 0.32, 0.66), (0, 0, 0.4), m["wood"], top=(0.42, 0.5))
    p.slab([(-0.15, 0.14), (0.15, 0.14), (0.075, 0.66), (-0.075, 0.66)], 0.02, (0, -0.135, 0), m["black"], turn=(-0.12, 0, 0))
    p.box((0.022, 0.02, 0.6), (0.075, -0.17, 0.42), m["steel"], turn=(-0.12, 0.28, 0))
    p.box((0.1, 0.05, 0.08), (0.12, -0.14, 0.58), m["gold"], turn=(-0.12, 0.28, 0))
    p.lathe([(0.05, 0), (0.05, 0.03)], (0, -0.17, 0.16), m["ember"], 8, turn=(math.pi / 2, 0, 0))
    p.lathe([(0.055, 0), (0.09, 0.03), (0.005, 0.1)], (0, 0, 0.72), m["gold"], 4)
    return p


def item_strap(m, _):
    """Wide strap that hangs from a peg, with studs and a buckle."""
    p = Part()
    lean = [(0.3, 0.12), (0.24, 0.45)]
    outer = lean + [(v.x, v.z) for v in arc((0, 0, 0.55), 0.23, 0, 180, 8)] + [(-x, z) for x, z in reversed(lean)]
    inner = [(x * 0.42, z if z < 0.5 else 0.5 + (z - 0.5) * 0.42) for x, z in outer]
    for i in range(len(outer) - 1):
        a, b, c, d = outer[i], outer[i + 1], inner[i + 1], inner[i]
        p.slab([a, b, c, d], 0.05, (0, -0.04, 0), m["leather"])
        middle = [(a[k] + b[k] + c[k] + d[k]) / 4 for k in (0, 1)]
        p.lathe([(0.028, 0), (0.005, 0.03)], (middle[0], -0.065, middle[1]), m["steel"], 6, turn=(math.pi / 2, 0, 0))
    for side in (-1, 1):
        p.box((0.24, 0.07, 0.05), (side * 0.215, -0.04, 0.13), m["gold"])
        p.box((0.24, 0.07, 0.04), (side * 0.18, -0.04, 0.36), m["gold"])
    p.box((0.07, 0.07, 0.6), (0, 0.06, 0.3), m["dark_wood"])
    p.lathe([(0.06, 0), (0.06, 0.2)], (0, 0.1, 0.57), m["dark_wood"], 8, turn=(math.pi / 2, 0, 0))
    p.box((0.6, 0.26, 0.05), (0, 0, 0.025), m["dark_wood"])
    return p


def item_score(m, _):
    p = Part()
    p.picture(0.5, 0.62, (0, -0.02, 0.42), m["score"], turn=(-0.2, 0, 0))
    for z, y in ((0.73, 0.045), (0.12, -0.085)):
        p.lathe([(0.03, -0.31), (0.045, -0.29), (0.045, -0.27)], (0, y, z), m["gold"], 7, turn=(0, math.pi / 2, 0))
        p.lathe([(0.04, -0.27), (0.04, 0.27)], (0, y, z), m["wax"], 7, turn=(0, math.pi / 2, 0))
        p.lathe([(0.045, 0.27), (0.045, 0.29), (0.03, 0.31)], (0, y, z), m["gold"], 7, turn=(0, math.pi / 2, 0))
    p.box((0.4, 0.26, 0.05), (0, 0.02, 0.025), m["dark_wood"])
    p.box((0.06, 0.05, 0.6), (0, 0.09, 0.32), m["dark_wood"], turn=(-0.2, 0, 0))
    return p


# --- Front: the shelf, the sign and what sits next to them ----------------------


def main_shelf(m, skull):
    s = Part()
    top = FIRST_ROW + ROWS * ROW_HEIGHT
    for side in (-1, 1):
        s.box((0.17, 0.78, top), (side * 1.785, 0.38, top / 2), m["wood"])
        s.box((0.24, 0.1, top), (side * 1.785, -0.03, top / 2), m["wood"])
        for z in (0.12, 2.4, top - 0.14):
            s.box((0.28, 0.14, 0.22), (side * 1.785, -0.04, z), m["iron"])
            s.lathe([(0.035, 0), (0.02, 0.03)], (side * 1.785, -0.11, z), m["steel"], 6, turn=(math.pi / 2, 0, 0))
        s.add(skull, (side * 1.76, 0.02, top + 0.2), (0, 0, side * 0.25), 0.44)
    s.box((3.85, 0.9, 0.2), (0, 0.36, top + 0.1), m["wood"])
    s.box((3.6, 0.03, 0.07), (0, -0.1, top + 0.1), m["iron"])
    s.box((3.6, 0.1, 0.22), (0, 0.0, 0.11), m["dark_wood"])
    s.picture(3.42, ROWS * ROW_HEIGHT, (0, 0.72, FIRST_ROW + ROWS * ROW_HEIGHT / 2), m["back_wood"], cell=(0, 0, 3.42, 4.4))
    for row in range(ROWS):
        z = FIRST_ROW + row * ROW_HEIGHT
        s.box((3.4, 0.74, 0.06), (0, 0.36, z - 0.03), m["wood"])
        # The page writes the name of each item over this board.
        s.box((3.4, 0.06, 0.24), (0, -0.02, z - 0.12), m["dark_wood"])
    chain(s, m, sag((-1.95, -0.1, 4.7), (-1.72, -0.12, 3.3), 0.05), 0.15)
    chain(s, m, sag((1.95, -0.1, 4.7), (1.72, -0.12, 3.6), 0.05), 0.15)
    return s


def main_sign(m, skull):
    s = Part()
    half = [(0, 0.72), (0.5, 0.6), (1.15, 0.66), (1.62, 0.52), (1.5, 0.1), (1.62, -0.34), (1.1, -0.56), (0.5, -0.58), (0, -0.74)]
    outline = half + [(-x, z) for x, z in reversed(half[1:-1])]
    at = Vector((0, -0.25, 6.0))
    s.slab(outline, 0.16, at, m["dark_wood"])
    s.tube([at + Vector((x, -0.09, z)) for x, z in outline], 0.045, m["iron"], 5, closed=True)
    s.picture(2.9, 1.09, at + Vector((0, -0.085, 0.01)), m["title"])
    for side in (-1, 1):
        # Bat wing behind each side.
        wing = [(1.35, 0.5), (1.72, 0.62), (2.02, 0.34), (1.9, 0.12), (1.86, -0.12), (1.74, -0.2), (1.66, -0.42), (1.4, -0.4)]
        s.slab([(side * x, z) for x, z in wing], 0.05, at + Vector((0, 0.1, 0)), m["banner"])
        for x, z in ((1.72, 0.62), (2.02, 0.34), (1.86, -0.12)):
            s.tube([at + Vector((side * 1.4, 0.06, 0.0)), at + Vector((side * x, 0.06, z))], [0.04, 0.012], m["horn"], 4)
        chain(s, m, [at + Vector((side * 1.2, 0, 0.62)), at + Vector((side * 1.3, 0, 2.9))], 0.17)
    s.add(horned_skull(m, skull, 0.62, (0, 0, 0), horns=0.8), at + Vector((0, -0.12, 0.5)))
    mark("glow", at + Vector((-0.09, -0.45, 0.81)), 0.28)
    mark("glow", at + Vector((0.09, -0.45, 0.81)), 0.28)
    return s


def beside_shelf(m, skull):
    s = Part()
    # Low and close to the camera, so nothing covers the names of the last row.
    s.add(skull, (-1.4, -1.35, 0), (0, 0.06, 0.3), 0.5)
    candles(s, m, (-1.02, -1.35, 0), [0.12, 0.2])
    candles(s, m, (1.1, -1.3, 0), [0.17, 0.1, 0.23])
    return s


# --- Room -----------------------------------------------------------------------


def shell(m):
    r = Part()

    def wall(a, b, z0, z1, mat):
        a, b = Vector((*a, 0)), Vector((*b, 0))
        long = (b - a).length
        up = Vector((0, 0, 1))
        r.face([a + up * z0, b + up * z0, b + up * z1, a + up * z1], mat, [(0, z0), (long, z0), (long, z1), (0, z1)])

    wall((-9, 4.2), (-2.4, 4.2), 0, 9.2, m["stone"])
    wall((-2.4, 4.2), (9, 4.2), 0, 9.2, m["wall_wood"])
    wall((-9, -6), (-9, 4.2), 0, 9.2, m["stone"])
    wall((9, 4.2), (9, -6), 0, 9.2, m["stone"])
    r.face([(-9, -7, 0), (9, -7, 0), (9, 4.2, 0), (-9, 4.2, 0)], m["floor"], [(0, 0), (18, 0), (18, 11.2), (0, 11.2)])
    r.face([(-9, 4.2, 9.2), (9, 4.2, 9.2), (9, -6, 9.2), (-9, -6, 9.2)], m["wall_wood"], [(0, 0), (0, 18), (10, 18), (10, 0)])
    for y in (3.4, 0.6, -2.2):
        r.box((18, 0.35, 0.4), (0, y, 8.95), m["wood"])
    for x in (-2.4, 2.45, 7.2):
        r.box((0.34, 0.3, 9.2), (x, 4.05, 4.6), m["wood"])
    return r


def window(m):
    w = Part()
    outline = [(-1.05, -1.3), (1.05, -1.3), (1.05, 0.5)] + [(math.cos(a) * 1.05, 0.5 + math.sin(a) * 1.05) for a in (math.pi * i / 8 for i in range(1, 8))] + [(-1.05, 0.5)]
    w.face([(x, 0, z) for x, z in outline], m["sky"], [((x + 1.05) / 2.1, (z + 1.3) / 2.85) for x, z in outline])
    w.tube([(x, -0.06, z) for x, z in outline], 0.12, m["iron"], 5, closed=True)
    for x in (-0.35, 0.35):
        w.box((0.07, 0.1, 2.75), (x, -0.05, 0.08), m["iron"])
    for z in (-0.4, 0.5):
        w.box((2.1, 0.1, 0.07), (0, -0.05, z), m["iron"])
    w.box((2.6, 0.4, 0.16), (0, -0.1, -1.42), m["stone"])
    return w


def banner(m, width, height):
    outline = [(-width / 2, 0), (width / 2, 0), (width / 2, -height * 0.88), (width * 0.28, -height * 0.8), (width * 0.1, -height), (-width * 0.12, -height * 0.84), (-width * 0.3, -height * 0.96), (-width / 2, -height * 0.8)]
    b = Part().slab(outline, 0.04, (0, 0, 0), m["banner"])
    b.tube([(-width * 0.62, -0.02, 0.02), (width * 0.62, -0.02, 0.02)], 0.045, m["iron"], 5)
    return b


def rack(m, width, height, label, rows, per_row, size):
    """Wall shelf full of albums, with a sign on top. Origin at the base."""
    r = Part()
    base, top = 0.55, height - 0.15
    pitch = (top - base) / rows
    r.box((width, 0.5, base), (0, 0, base / 2), m["wood"])
    r.picture(width, height - base, (0, 0.15, (height + base) / 2), m["dark_wood"], cell=(0, 0, width, height))
    for side in (-1, 1):
        r.box((0.12, 0.55, height), (side * width / 2, 0, height / 2), m["wood"])
    r.box((width + 0.3, 0.7, 0.15), (0, 0, height), m["wood"])
    for row in range(rows):
        z = base + row * pitch
        r.box((width, 0.5, 0.05), (0, 0, z), m["wood"])
        for i in range(per_row):
            x = (i - (per_row - 1) / 2) * (width - 0.2) / per_row
            if size > 0.4 and RNG.random() < 0.25:
                r.disc(size * 0.47, (x, -0.1, z + size / 2 + 0.03), m["black"], (-0.14, 0, 0), 14)
                r.disc(size * 0.17, (x, -0.115, z + size / 2 + 0.03), m["red"], (-0.14, 0, 0), 8)
                continue
            r.picture(size, size, (x, -0.1, z + size / 2 + 0.03), m["covers"], (-0.14, RNG.uniform(-0.03, 0.03), 0), kit.cover_cell(RNG.randrange(8)))
    r.box((1.15, 0.08, 0.46), (0, -0.36, height + 0.22), m["dark_wood"])
    r.picture(1.1, 0.42, (0, -0.405, height + 0.22), m[label])
    return r


def ivy(part, m, points, leaves):
    path = [Vector(p) for p in points]
    for _ in range(leaves):
        i = RNG.randrange(len(path) - 1)
        p = path[i].lerp(path[i + 1], RNG.random()) + Vector((RNG.uniform(-0.16, 0.16), RNG.uniform(-0.1, 0.02), RNG.uniform(-0.12, 0.12)))
        s = RNG.uniform(0.07, 0.13)
        part.slab([(0, -s), (s * 0.8, 0.1 * s), (0, s), (-s * 0.8, 0.1 * s)], 0.004, p, m["leaf"], turn=(RNG.uniform(-0.6, 0.6), RNG.uniform(0, 6), RNG.uniform(-0.6, 0.6)))


def crate(m):
    """Box of records in the foreground."""
    c = Part()
    c.box((1.7, 0.09, 0.85), (0, -0.7, 0.5), m["wood"])
    c.box((1.7, 0.09, 1.0), (0, 0.7, 0.57), m["wood"])
    for side in (-1, 1):
        c.box((0.09, 1.4, 0.85), (side * 0.82, 0, 0.5), m["wood"])
        c.box((0.16, 0.05, 0.9), (side * 0.72, -0.76, 0.5), m["iron"])
    for i in range(9):
        y = -0.52 + i * 0.13
        c.box((1.2, 0.03, 1.2), (RNG.uniform(-0.12, 0.12), y + 0.02, 0.78 + RNG.uniform(-0.05, 0.05)), m["cream" if i % 3 == 1 else "black"], turn=(-0.16, 0, 0))
    c.picture(1.2, 1.2, (0.03, -0.62, 0.84), m["covers"], (-0.16, 0, 0), kit.cover_cell(0))
    c.box((1.2, 0.02, 1.2), (0.03, -0.6, 0.84), m["black"], turn=(-0.16, 0, 0))
    return c


def drum(part, m, at, radius, depth, turn):
    part.lathe([(radius, -depth / 2), (radius, depth / 2)], at, m["red"], 16, turn=turn)
    for z in (-depth / 2, depth / 2 - 0.06):
        part.lathe([(radius * 1.05, z), (radius * 1.05, z + 0.06), (radius * 0.94, z + 0.062)], at, m["steel"], 16, turn=turn)


def drum_kit(m, skull):
    d = Part()
    d.box((4.4, 2.2, 0.6), (0.3, 0.1, 0.3), m["dark_wood"])
    d.box((4.5, 0.12, 0.12), (0.3, -1.0, 0.6), m["iron"])
    flat = (math.pi / 2, 0, 0)
    drum(d, m, (0, -0.1, 1.35), 0.72, 0.6, flat)
    d.disc(0.67, (0, -0.47, 1.35), m["black"], sides=16)
    d.add(horned_skull(m, skull, 0.62, (0, -0.42, 1.0)))
    drum(d, m, (-0.42, 0, 2.3), 0.33, 0.36, (0.45, 0, 0.1))
    drum(d, m, (0.42, 0, 2.3), 0.33, 0.36, (0.45, 0, -0.1))
    drum(d, m, (1.1, -0.1, 1.25), 0.42, 0.6, (0.15, 0, 0))
    drum(d, m, (-1.1, -0.1, 1.45), 0.38, 0.26, (0.2, 0, 0))
    for x, z, r, lean in ((-1.35, 2.55, 0.48, 0.28), (1.35, 2.85, 0.55, -0.24), (-0.95, 3.15, 0.42, 0.2)):
        d.lathe([(r, 0), (r * 0.3, 0.05), (r * 0.2, 0.1), (0.02, 0.12)], (x, 0.1, z), m["gold"], 14, turn=(0.35, lean, 0))
        d.tube([(x, 0.15, 0.6), (x, 0.15, z)], 0.025, m["steel"], 4)
        for side in (-1, 1):
            d.tube([(x, 0.15, 0.95), (x + side * 0.3, 0.0, 0.62)], 0.02, m["steel"], 4)
    return d


def accessories(m):
    a = Part()
    a.box((2.3, 0.6, 0.6), (0, 0, 0.3), m["wood"])
    a.picture(2.3, 2.3, (0, 0.25, 1.6), m["dark_wood"], cell=(0, 0, 2.3, 2.3))
    for side in (-1, 1):
        a.box((0.12, 0.65, 2.7), (side * 1.15, 0, 1.35), m["wood"])
    for z in (0.62, 1.4, 2.7):
        a.box((2.4, 0.65, 0.09), (0, 0, z), m["wood"])
    a.box((1.7, 0.08, 0.5), (0, -0.36, 2.98), m["dark_wood"])
    a.picture(1.65, 0.46, (0, -0.405, 2.98), m["accessories_label"])
    # Sticks in a jar, packs of picks, cables and pedals.
    a.lathe([(0.17, 0), (0.2, 0.4)], (-0.8, -0.05, 1.45), m["iron"], 8)
    for i in range(8):
        a.tube([(-0.8 + math.cos(i) * 0.08, -0.05 + math.sin(i) * 0.08, 1.6), (-0.8 + math.cos(i) * 0.17, -0.05 + math.sin(i) * 0.12, 2.25 + 0.03 * (i % 3))], 0.022, m["cream"], 4)
    for row in range(2):
        for i in range(5):
            x, z = -0.32 + i * 0.29, 1.7 + row * 0.47
            a.box((0.24, 0.04, 0.36), (x, 0.1, z), m["black"])
            a.slab([(0, -0.09), (0.075, 0.05), (0, 0.08), (-0.075, 0.05)], 0.02, (x, 0.07, z - 0.02), m[("red", "orange", "cream")[(i + row) % 3]])
    for i in range(2):
        for radius in (0.24, 0.18):
            a.tube(arc((-0.78 + i * 0.52, -0.05 - radius * 0.3, 0.94), radius, 0, 324, 9), 0.035, m["black"], 4, closed=True)
    for i in range(3):
        x = 0.32 + i * 0.32
        a.box((0.25, 0.4, 0.2), (x, -0.08, 0.77), m[("red", "orange", "cream")[i]], turn=(0.2, 0, 0))
        a.lathe([(0.04, 0), (0.035, 0.05)], (x, -0.16, 0.86), m["steel"], 6)
    return a


def counter(m, skull):
    c = Part()
    c.box((2.0, 1.3, 1.1), (0, 0, 0.55), m["dark_wood"])
    c.box((2.2, 1.5, 0.14), (0, 0, 1.15), m["wood"])
    for side in (-1, 1):
        c.box((0.2, 0.06, 1.1), (side * 0.92, -0.66, 0.55), m["iron"])
    chain(c, m, sag((-0.95, -0.78, 1.05), (0.95, -0.78, 1.0), 0.45, 10), 0.19)
    c.add(horned_skull(m, skull, 0.66, (-0.42, -0.1, 1.2), (0, 0, -0.35), horns=0.55))
    # Lantern on two books.
    c.box((0.62, 0.45, 0.1), (0.55, 0, 1.27), m["leather"], turn=(0, 0, 0.1))
    c.box((0.56, 0.42, 0.09), (0.55, 0, 1.36), m["cream"], turn=(0, 0, -0.08))
    c.lathe([(0.22, 0), (0.22, 0.08), (0.17, 0.1)], (0.55, 0, 1.41), m["iron"], 6)
    c.lathe([(0.21, 0), (0.05, 0.2), (0.03, 0.3)], (0.55, 0, 1.98), m["iron"], 6)
    c.lathe([(0.07, 0), (0.06, 0.18)], (0.55, 0, 1.5), m["wax"], 6)
    for i in range(6):
        t = math.tau * (i + 0.5) / 6
        c.box((0.025, 0.025, 0.5), (0.55 + math.cos(t) * 0.19, math.sin(t) * 0.19, 1.74), m["iron"])
    return c


def lamp(part, m, at):
    x, y, z = at
    part.lathe([(0.5, 0), (0.42, 0.14), (0.16, 0.3), (0.08, 0.42)], at, m["iron"], 14)
    part.lathe([(0.02, -0.1), (0.12, -0.04), (0.12, 0.06), (0.05, 0.1)], at, m["bulb"], 8)
    part.tube([(x, y, z + 0.4), (x, y, 9.1)], 0.02, m["black"], 3)
    mark("glow", (x, y, z - 0.02), 1.7)
    light("SPOT", (x, y, z - 0.12), WARM, 420, 0.12, (x * 0.9, y, 0))
    bpy.context.collection.objects[-1].data.spot_size = 2.4


def guitar_wall(m):
    g = Part()
    g.box((4.4, 0.12, 2.9), (0, 0.08, 0), m["wall_wood"])
    for z in (-1.45, 1.45):
        g.box((4.6, 0.2, 0.14), (0, 0.04, z), m["wood"])
    looks = [("v", "red", "black"), ("strat", "black", "cream"), ("paul", "orange", "dark_wood"), ("strat", "cream", "black"), ("paul", "red", "cream")]
    for i, (shape, body, plate) in enumerate(looks):
        x = (i - 2) * 0.86
        g.add(guitar(m, shape, body, plate), (x, -0.12, -0.52), (0, 0.03 * (-1) ** i, 0), 0.92)
        g.box((0.2, 0.2, 0.08), (x, -0.05, 0.82), m["iron"])
    g.box((1.9, 0.08, 0.56), (0, -0.06, 1.9), m["dark_wood"])
    g.picture(1.85, 0.52, (0, -0.105, 1.9), m["instruments_label"])
    return g


def room(m, skull):
    r = Part()
    r.add(window(m), (-5.6, 4.1, 6.4))
    r.add(banner(m, 0.8, 2.5), (-3.55, 4.05, 7.8))
    r.add(banner(m, 0.8, 2.5), (-7.6, 4.05, 7.8))
    torch(r, m, (-3.0, 3.9, 5.0))
    torch(r, m, (3.0, 3.9, 5.0))
    r.add(rack(m, 2.6, 4.2, "cds_label", 6, 7, 0.34), (-5.6, 1.7, 0), (0, 0, 0.42))
    r.add(rack(m, 2.0, 3.7, "vinyls_label", 4, 3, 0.58), (-3.15, 2.7, 0), (0, 0, 0.16))
    ivy(r, m, [(-4.5, 1.9, 4.4), (-4.2, 2.1, 4.2), (-4.15, 2.0, 3.0)], 34)
    r.add(drum_kit(m, skull), (3.7, 3.0, 0))
    r.box((3.6, 0.1, 1.5), (4.9, 4.0, 6.9), m["dark_wood"])
    r.picture(3.5, 1.4, (4.9, 3.94, 6.9), m["slogan"])
    r.add(guitar_wall(m), (6.7, 2.2, 4.9), (0, 0, -0.75))
    r.add(amp_stack(m, 1.25, 1.35, (1, 1)), (5.65, 1.6, 0), (0, 0, -0.35))
    r.add(amp_stack(m, 1.25, 1.2, (2, 2)), (5.65, 1.6, 1.35), (0, 0, -0.35))
    r.add(amp_head(m, 1.2, 0.5), (5.65, 1.6, 2.55), (0, 0, -0.35))
    r.add(accessories(m), (5.7, -0.5, 0), (0, 0, -0.5))
    r.add(crate(m), (-3.7, -2.9, 0), (0, 0, 0.32))
    r.add(counter(m, skull), (4.2, -3.5, 0), (0, 0, -0.25), 0.85)
    r.face([(-1.9, -4.6, 0.02), (2.5, -4.6, 0.02), (2.5, -1.5, 0.02), (-1.9, -1.5, 0.02)], m["rug"], [(0, 0), (1, 0), (1, 1), (0, 1)])
    candles(r, m, (-4.2, 0.9, 0), [0.45, 0.3])
    for side in (-1, 1):
        lamp(r, m, (side * 2.85, -0.4, 6.7))
        chain(r, m, sag((side * 3.2, 0.4, 8.7), (side * 7.6, 0.4, 8.7), 0.9, 10), 0.3)
    # Same place as the lantern of the counter.
    mark("flame", (4.65, -3.62, 1.5), 0.24)
    light("POINT", (4.65, -3.62, 1.55), FIRE, 22, 0.05)
    return r


def signs(m):
    gothic = lambda text: "".join(chr(0x1D56C + ord(c) - 65) if c.isupper() else chr(0x1D586 + ord(c) - 97) if c.islower() else c for c in text)  # noqa: E731
    title = [(gothic("Infernal"), kit.GOTHIC, 0.74, 0.64), (gothic("Music Store"), kit.GOTHIC, 0.42, 0.2)]
    m["title"] = kit.printed("Title", kit.sign_image("Title", title, 1024, 384, 1, frame=False), 0.6, 0.12)
    slogan = [("Onde o seu sofrimento", kit.SERIF, 0.25, 0.68), ("é a nossa alegria", kit.SERIF, 0.25, 0.36)]
    m["slogan"] = kit.printed("Slogan", kit.sign_image("Slogan", slogan, 640, 256, 2), 0.7)
    for name, text, size, width in (
        ("cds_label", "CDs", 0.72, 256),
        ("vinyls_label", "Vinis", 0.68, 256),
        ("instruments_label", "Instrumentos", 0.6, 352),
        ("accessories_label", "Acessórios", 0.68, 352),
    ):
        m[name] = kit.printed(name, kit.sign_image(name, [(text, kit.SERIF, size, 0.52)], width, 98, len(text)), 0.7)
    lament = [(gothic("Cordas"), kit.GOTHIC, 0.32, 0.74), ("do Lamento", kit.SERIF, 0.15, 0.5)]
    m["strings_label"] = kit.printed("Strings", kit.sign_image("Strings", lament, 192, 204, 5), 0.4)


# --- Light, bake and export -------------------------------------------------------


def set_lights():
    light("AREA", (0, -6.5, 7.6), (1, 0.72, 0.48), 620, 3.0, (0, 0.3, 2.4))
    light("AREA", (-5.6, 3.6, 6.4), (1, 0.2, 0.06), 260, 2.0, (-3, -3, 0))
    light("AREA", (4.6, -4.5, 7.5), WARM, 330, 2.0, (5.6, 2.2, 3))
    light("AREA", (-4.6, -4.5, 7.5), WARM, 330, 2.0, (-5, 2.2, 2))
    light("POINT", (0, 2.6, 7.6), (1, 0.25, 0.08), 160, 0.5)
    world = bpy.context.scene.world or bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    background = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    background.inputs[0].default_value = (0.5, 0.2, 0.15, 1)
    background.inputs[1].default_value = 0.12


def set_camera():
    camera = bpy.data.objects.new("Eye", bpy.data.cameras.new("Eye"))
    camera.location = EYE
    camera.rotation_euler = (Vector((0, 0, 3.55)) - EYE).to_track_quat("-Z", "Y").to_euler()
    camera.data.sensor_fit = "VERTICAL"
    camera.data.angle = math.radians(35)
    bpy.context.collection.objects.link(camera)
    bpy.context.scene.camera = camera


def preview():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    kit.use_gpu()
    scene.cycles.samples = 64
    scene.render.resolution_x, scene.render.resolution_y = 1600, 900
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)


def export(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for name, at, size in MARKS:
        empty = bpy.data.objects.new(name, None)
        empty.location, empty.scale = at, (size,) * 3
        bpy.context.collection.objects.link(empty)
        objs.append(empty)
    kit.activate(objs)
    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        use_selection=True,
        export_format="GLB",
        export_image_format="WEBP",
        export_image_quality=80,
        export_animations=False,
        export_normals=False,
        export_meshopt_compression_enable=True,
    )


def main():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    m = materials()
    signs(m)
    skull = skull_part(m)
    set_lights()
    set_camera()

    walls = shell(m).build("walls", 0.33)
    back = room(m, skull).build("room", 0.6)
    shelf = main_shelf(m, skull).build("shelf", 1.5)
    sign = main_sign(m, skull).build("sign", 2.3)
    beside = beside_shelf(m, skull).build("beside", 1.3)
    items = []
    for index, name in enumerate(ITEM_IDS):
        col, row = index % COLUMNS, index // COLUMNS
        item = globals()[f"item_{name}"](m, skull).build(f"item_{name}", 2.4)
        item.location = ((col - 1) * COLUMN_WIDTH, 0.3, FIRST_ROW + (ROWS - 1 - row) * ROW_HEIGHT)
        items.append(item)
        print("ITEM", name, tuple(round(d, 2) for d in item.dimensions), len(item.data.polygons))
    bpy.context.view_layer.update()
    if PREVIEW:
        preview()

    # Phones look from further away, and the camera moves a little with the mouse.
    eyes = [Vector((x, y, z)) for x in (-0.7, 0, 0.7) for y in (-8, -13, -18) for z in (3.2, 4.0)]
    wide = [Vector((x, y, 3.7)) for x in (-4, 0, 4) for y in (-8, -14)]
    kit.step("modelled")
    everything = [walls, back, shelf, sign, beside, *items]
    for obj in everything:
        kit.drop_hidden_faces(obj, wide if obj in items else eyes)
    kit.step("hidden faces")
    kit.drop_covered_faces(everything, eyes[::3])
    kit.step("covered faces")
    for obj in everything:
        kit.unwrap(obj)
    kit.step("unwrapped")
    back = kit.join([back, walls], "room")
    shelf = kit.join([shelf, sign, beside], "shelf")
    front = [shelf, *items]
    kit.pack(front)
    kit.pack([back])
    size, samples = (1024, 32) if DRAFT else (2048, 256)
    kit.bake([back], "StoreRoom", size, samples, EXPOSURE)
    kit.bake(front, "StoreFront", size, samples, EXPOSURE)
    kit.step("baked")
    kit.snap([back, *front])
    triangles = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in [back, *front]}
    print("TRIANGLES", sum(triangles.values()), triangles)
    export([back, *front])
    print("SIZE", os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main()
