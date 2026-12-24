"""Shapes, painted images, materials and light baking used by store.py."""

import math
import os
import random
import sys
import tempfile
import time

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

RNG = random.Random(666)
SERIF = "/usr/share/fonts/truetype/freefont/FreeSerifBold.ttf"
# The gothic letters of the main sign are the "Fraktur" block of this font.
GOTHIC = "/usr/share/fonts/truetype/freefont/FreeSerif.ttf"


# --- Shapes -----------------------------------------------------------------


class Part:
    """Mesh under construction. Every face has a material and a paint UV.

    The paint UV is in units of the scene, with U along the grain, except on
    picture faces, where it goes from 0 to 1.
    """

    def __init__(self):
        self.verts, self.faces, self.uvs, self.mats = [], [], [], []

    def face(self, points, mat, uv=None):
        start = len(self.verts)
        self.verts += [Vector(p) for p in points]
        self.faces.append(tuple(range(start, start + len(points))))
        self.uvs.append(uv or [(p[0], p[2]) for p in points])
        self.mats.append(mat)

    def box(self, size, at, mat, turn=(0, 0, 0), top=(1, 1), front=None):
        """Box centred at a point. `top` shrinks the upper face."""
        half = Vector(size) / 2
        spin = Euler(turn).to_matrix()
        grain = max(range(3), key=lambda i: size[i])
        shift = (RNG.uniform(0, 50), RNG.uniform(0, 50))
        for axis in range(3):
            for sign in (-1, 1):
                a, b = (axis + 1) % 3, (axis + 2) % 3
                corners, uv = [], []
                for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = Vector((0, 0, 0))
                    p[axis], p[a], p[b] = sign * half[axis], sa * half[a], sb * half[b]
                    u, v = (p[a], p[b]) if a == grain else (p[b], p[a])
                    uv.append((u + shift[0], v + shift[1]))
                    if p.z > 0:
                        p.x, p.y = p.x * top[0], p.y * top[1]
                    corners.append(spin @ p + Vector(at))
                if sign < 0:
                    corners.reverse()
                    uv.reverse()
                self.face(corners, front if front and axis == 1 and sign < 0 else mat, uv)
        return self

    def picture(self, width, height, at, mat, turn=(0, 0, 0), cell=(0, 0, 1, 1)):
        """Upright image that faces the camera. `cell` is a part of the image."""
        spin = Euler(turn).to_matrix()
        w, h = width / 2, height / 2
        corners = [(-w, 0, -h), (w, 0, -h), (w, 0, h), (-w, 0, h)]
        u0, v0, u1, v1 = cell
        uv = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        self.face([spin @ Vector(c) + Vector(at) for c in corners], mat, uv)
        return self

    def grid(self, rings, mat, closed=True, cap=False):
        """Skin over rings of points that have the same length."""
        start, n = len(self.verts), len(rings[0])
        for ring in rings:
            self.verts += [Vector(p) for p in ring]
        for i in range(len(rings) - 1):
            for s in range(n if closed else n - 1):
                a, b = start + i * n + s, start + i * n + (s + 1) % n
                self.faces.append((a, b, b + n, a + n))
                u0, u1 = i * 0.2, (i + 1) * 0.2
                v0, v1 = s / n, (s + 1) / n
                self.uvs.append([(u0, v0), (u0, v1), (u1, v1), (u1, v0)])
                self.mats.append(mat)
        if cap:
            self.face(list(reversed(rings[0])), mat)
            self.face(rings[-1], mat)
        return self

    def lathe(self, profile, at, mat, sides=12, turn=(0, 0, 0), squash=(1, 1)):
        """Turns a list of (radius, height) around the vertical axis."""
        spin = Euler(turn).to_matrix()
        rings = []
        for r, z in profile:
            ring = []
            for s in range(sides):
                a = math.tau * (s + 0.5) / sides
                p = Vector((math.cos(a) * r * squash[0], math.sin(a) * r * squash[1], z))
                ring.append(spin @ p + Vector(at))
            rings.append(ring)
        return self.grid(rings, mat, cap=True)

    def disc(self, radius, at, mat, turn=(0, 0, 0), sides=16):
        """Round image that faces the camera."""
        spin = Euler(turn).to_matrix()
        points, uv = [], []
        for s in range(sides):
            c, d = math.cos(math.tau * s / sides), math.sin(math.tau * s / sides)
            points.append(spin @ Vector((c * radius, 0, d * radius)) + Vector(at))
            uv.append((0.5 + c / 2, 0.5 + d / 2))
        self.face(points, mat, uv)
        return self

    def tube(self, points, radius, mat, sides=5, closed=False, cap=True):
        """Pipe along a path. The radius is a number or one number per point."""
        points = [Vector(p) for p in points]
        radii = radius if isinstance(radius, list) else [radius] * len(points)
        rings, side = [], None
        count = len(points)
        for i, p in enumerate(points):
            if closed:
                along = points[(i + 1) % count] - points[i - 1]
            else:
                along = points[min(i + 1, count - 1)] - points[max(i - 1, 0)]
            along.normalize()
            if side is None:
                side = along.orthogonal()
            side = (side - along * side.dot(along)).normalized()
            other = along.cross(side)
            ring = []
            for s in range(sides):
                a = math.tau * s / sides
                ring.append(p + (side * math.cos(a) + other * math.sin(a)) * radii[i])
            rings.append(ring)
        if closed:
            rings.append(rings[0])
        return self.grid(rings, mat, cap=cap and not closed)

    def slab(self, outline, depth, at, mat, edge=None, turn=(0, 0, 0)):
        """Cut-out board: a front outline of (x, z) points with thickness."""
        spin = Euler(turn).to_matrix()
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1])) < 0:
            outline = outline[::-1]
        front = [spin @ Vector((x, -depth / 2, z)) + Vector(at) for x, z in outline]
        back = [spin @ Vector((x, depth / 2, z)) + Vector(at) for x, z in outline]
        self.face(front, mat, [(x, z) for x, z in outline])
        n = len(outline)
        for i in range(n):
            j = (i + 1) % n
            self.face([front[j], front[i], back[i], back[j]], edge or mat)
        return self

    def add(self, other, at=(0, 0, 0), turn=(0, 0, 0), scale=1):
        """Copies another part into this one."""
        place = Matrix.LocRotScale(Vector(at), Euler(turn), Vector((scale,) * 3))
        start = len(self.verts)
        self.verts += [place @ v for v in other.verts]
        self.faces += [tuple(i + start for i in f) for f in other.faces]
        self.uvs += other.uvs
        self.mats += other.mats
        return self

    def build(self, name, density=1.0):
        """Creates the object. `density` is how much texture it deserves."""
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        slots = list(dict.fromkeys(self.mats))
        for mat in slots:
            mesh.materials.append(mat)
        mesh.polygons.foreach_set("material_index", [slots.index(m) for m in self.mats])
        paint = mesh.uv_layers.new(name="Paint")
        paint.data.foreach_set("uv", [c for uv in self.uvs for p in uv for c in p])
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.set_sharp_from_angle(angle=math.radians(38))
        obj = bpy.data.objects.new(name, mesh)
        obj["density"] = density
        bpy.context.collection.objects.link(obj)
        return obj


def from_object(obj, mat):
    """Turns an object into a part and removes it."""
    part = Part()
    part.verts = [v.co.copy() for v in obj.data.vertices]
    for polygon in obj.data.polygons:
        part.faces.append(tuple(polygon.vertices))
        part.uvs.append([(part.verts[i].x, part.verts[i].z) for i in polygon.vertices])
        part.mats.append(mat)
    bpy.data.objects.remove(obj)
    return part


# --- Pictures ---------------------------------------------------------------


def image_from(name, pixels):
    """Image from an array of rows (top first) with values from 0 to 1."""
    height, width = pixels.shape[:2]
    rgba = np.ones((height, width, 4), np.float32)
    rgba[..., :3] = pixels
    image = bpy.data.images.new(name, width, height)
    image.pixels.foreach_set(rgba[::-1].ravel())
    image.pack()
    return image


def letters(lines, width, height):
    """Mask of centred text. Each line is (text, font, size, height from 0 to 1)."""
    scene = bpy.data.scenes.new("Letters")
    ratio = width / height
    camera = bpy.data.objects.new("LettersEye", bpy.data.cameras.new("LettersEye"))
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = max(1, ratio)
    camera.location = (0, 0, 5)
    scene.collection.objects.link(camera)
    white = bpy.data.materials.new("White")
    white.use_nodes = True
    nodes = white.node_tree.nodes
    glow = nodes.new("ShaderNodeEmission")
    out = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")
    white.node_tree.links.new(glow.outputs[0], out.inputs[0])
    for text, font, size, y in lines:
        curve = bpy.data.curves.new("Line", "FONT")
        curve.body, curve.size = text, size
        curve.font = bpy.data.fonts.load(font, check_existing=True)
        curve.align_x, curve.align_y = "CENTER", "CENTER"
        curve.offset = 0.004
        curve.materials.append(white)
        obj = bpy.data.objects.new("Line", curve)
        obj.location = (0, y - 0.5, 0)
        scene.collection.objects.link(obj)
    scene.camera = camera
    scene.world = bpy.data.worlds.new("Black")
    scene.world.color = (0, 0, 0)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = "Standard"
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = width, height
    path = os.path.join(tempfile.mkdtemp(), "letters.png")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=scene.name)
    image = bpy.data.images.load(path)
    pixels = np.empty(width * height * 4, np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.scenes.remove(scene)
    return pixels.reshape(height, width, 4)[::-1, :, 3]


def sign_image(name, lines, width, height, seed=0, frame=True):
    """Dark board with bone coloured letters and a thin metal frame."""
    rng = np.random.default_rng(seed)
    mask = letters(lines, width, height)[..., None]
    streaks = np.repeat(rng.random((height, 1, 1)), width, 1)
    streaks = streaks * 0.6 + rng.random((height, width, 1)) * 0.4
    board = np.array([0.075, 0.045, 0.032]) * (0.7 + streaks * 0.6)
    y, x = np.mgrid[0:height, 0:width]
    if frame:
        edge = np.minimum(np.minimum(x, width - 1 - x), np.minimum(y, height - 1 - y))
        line = ((edge > height * 0.05) & (edge < height * 0.075))[..., None]
        board = np.where(line, np.array([0.42, 0.27, 0.15]), board)
    shade = (1.0 - 0.35 * (y / height))[..., None]
    # A dark copy below the letters makes them look raised.
    drop = np.roll(mask, (height // 60, height // 90), (0, 1))
    board = board * (1 - 0.8 * drop)
    return image_from(name, board * (1 - mask) + np.array([0.98, 0.8, 0.58]) * shade * mask)


def cover_sheet():
    """Eight album covers, in four columns and two rows."""
    rng = np.random.default_rng(13)
    size = 128
    y, x = np.mgrid[0:size, 0:size] / size
    skies = [
        ((0.05, 0.02, 0.05), (0.95, 0.3, 0.05)),
        ((0.25, 0.02, 0.02), (1.0, 0.62, 0.2)),
        ((0.78, 0.6, 0.42), (0.95, 0.82, 0.6)),
        ((0.03, 0.03, 0.05), (0.7, 0.08, 0.05)),
        ((0.35, 0.05, 0.02), (0.95, 0.42, 0.1)),
        ((0.06, 0.03, 0.09), (0.55, 0.2, 0.5)),
        ((0.6, 0.35, 0.2), (0.98, 0.75, 0.4)),
        ((0.02, 0.05, 0.04), (0.45, 0.6, 0.15)),
    ]
    tiles = []
    for i, (dark, light) in enumerate(skies):
        dark, light = np.array(dark), np.array(light)
        cx, cy, radius = 0.5, 0.4 + 0.04 * (i % 3), 0.24 + 0.03 * (i % 2)
        away = np.hypot(x - cx, y - cy)
        glow = np.exp(-np.maximum(0, away - radius) * 6)[..., None] * 0.55
        art = dark * (1 - glow) + light * glow
        art = np.where((away < radius)[..., None], light, art)
        # Horned figure in front of the moon.
        dx = np.abs(x - 0.5)
        body = (y > 0.47) & (dx < 0.06 + (y - 0.47) * (0.22 + 0.05 * (i % 4)))
        head = np.hypot(dx * 1.15, y - 0.42) < 0.055
        horns = (np.abs(np.hypot(dx - 0.02, y - 0.31) - 0.075) < 0.014) & (dx > 0.03) & (y > 0.27)
        arms = (np.abs(y - 0.54 - dx * (0.5 - 0.35 * (i % 3))) < 0.022) & (dx < 0.24)
        hill = y > 0.86 - 0.08 * np.sin(x * 9 + i * 2) * np.sin(x * 23 + i)
        art = np.where((body | head | horns | arms | hill)[..., None], dark * 0.25, art)
        # Scribble where the name of the band would be.
        name = (np.abs(y - 0.075) < 0.03 + 0.02 * np.sin(x * 60 + i * 5)) & (dx < 0.3)
        name &= np.sin(x * 130 + i) > -0.3
        art = np.where(name[..., None], light * 0.85 + 0.1, art)
        rim = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)) < 0.025
        art = np.where(rim[..., None], art * 0.4, art)
        tiles.append(np.clip(art + rng.normal(0, 0.02, (size, size, 1)), 0, 1))
    rows = [np.concatenate(tiles[:4], 1), np.concatenate(tiles[4:], 1)]
    return image_from("Covers", np.concatenate(rows, 0))


def cover_cell(index):
    col, row = index % 4, (index // 4) % 2
    return (col / 4, 0.5 - row / 2, (col + 1) / 4, 1 - row / 2)


def hell_sky():
    """Burning sky with towers, seen through the window."""
    height, width = 256, 256
    y, x = np.mgrid[0:height, 0:width] / height
    low, high = np.array([1.0, 0.42, 0.1]), np.array([0.5, 0.05, 0.03])
    cloud = np.sin(x * 9 + np.sin(y * 21) * 1.4) * np.sin(y * 34 + x * 6) * 0.13
    mix = np.clip(y * 1.25 + cloud, 0, 1)[..., None]
    sky = high * (1 - mix) + low * mix
    for shade, base, tall, step in ((0.45, 0.66, 0.34, 3), (0.12, 0.86, 0.42, 2)):
        ridge = np.full(width, base)
        for i in range(step * 2):
            peak = (i + 0.5) / (step * 2) + 0.03 * math.sin(i * 7)
            rise = tall * (0.45 + 0.55 * abs(math.sin(i * 2.3 + step)))
            ridge = np.minimum(ridge, base - rise + np.abs(x[0] - peak) * 3.2)
        sky = np.where((y > ridge)[..., None], sky * shade, sky)
    return image_from("HellSky", sky)


def rug_image():
    """Dark red carpet with borders and diamonds."""
    height, width = 256, 384
    y, x = np.mgrid[0:height, 0:width]
    edge = np.minimum(np.minimum(x, width - 1 - x), np.minimum(y, height - 1 - y))
    red, dark, gold = (np.array(c) for c in ([0.42, 0.03, 0.03], [0.1, 0.015, 0.02], [0.62, 0.32, 0.12]))
    u, v = np.abs(x % 32 - 16) + np.abs(y % 32 - 16), np.abs(x - width / 2) / 1.45 + np.abs(y - height / 2)
    art = np.where((np.abs(u - 11) < 2.5)[..., None], dark, red)
    art = np.where((u < 4)[..., None], gold, art)
    centre = (v < 92)[..., None]
    art = np.where(centre, np.where((v % 23 < 5)[..., None], gold, dark), art)
    border = (edge < 34)[..., None]
    teeth = np.abs((x + y) % 24 - 12) + np.abs((x - y) % 24 - 12)
    art = np.where(border, np.where((teeth < 9)[..., None], gold, dark), art)
    lines = (np.abs(edge - 34) < 3) | (np.abs(edge - 6) < 2)
    art = np.where(lines[..., None], gold, art)
    return image_from("Rug", art * (0.8 + 0.2 * np.random.default_rng(1).random((height, width, 1))))


def score_image():
    """Old paper with staves and notes written in blood."""
    height, width = 256, 192
    y, x = np.mgrid[0:height, 0:width]
    rng = np.random.default_rng(4)
    paper = np.array([0.86, 0.68, 0.42]) * (0.85 + 0.15 * rng.random((height, width, 1)))
    edge = np.minimum(np.minimum(x, width - x), np.minimum(y, height - y))
    paper = paper * np.clip(0.45 + edge / 26, 0, 1)[..., None]
    ink = np.zeros((height, width), bool)
    for staff in range(5):
        top = 34 + staff * 42
        for line in range(5):
            ink |= (np.abs(y - top - line * 5) < 0.8) & (edge > 14)
        for i in range(7):
            cx, cy = 28 + i * 22, top + rng.integers(0, 20)
            ink |= np.hypot((x - cx) / 1.35, y - cy) < 4.2
            ink |= (np.abs(x - cx - 5) < 1.1) & (y < cy) & (y > cy - 18)
    drip = (np.abs(x - 140) < 5) & (y > 190) & (y < 236)
    return image_from("Score", np.where((ink | drip)[..., None], np.array([0.4, 0.0, 0.01]), paper))


# --- Materials --------------------------------------------------------------


class Nodes:
    """Short way to write a material."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.tree = self.mat.node_tree
        self.shader = next(n for n in self.tree.nodes if n.type == "BSDF_PRINCIPLED")

    def new(self, kind, **inputs):
        node = self.tree.nodes.new("ShaderNode" + kind)
        for key, value in inputs.items():
            self.put(node, key.replace("_", " "), value)
        return node

    def put(self, node, key, value):
        if hasattr(value, "is_output"):
            self.tree.links.new(value, node.inputs[key])
        else:
            node.inputs[key].default_value = value

    def paint_uv(self, scale=(1, 1, 1)):
        uv = self.new("UVMap")
        uv.uv_map = "Paint"
        return self.new("Mapping", Vector=uv.outputs[0], Scale=scale).outputs[0]

    def ramp(self, fac, stops):
        node = self.new("ValToRGB", Fac=fac)
        elements = node.color_ramp.elements
        while len(elements) < len(stops):
            elements.new(0.5)
        for element, (position, color) in zip(elements, stops):
            element.position, element.color = position, (*color, 1)
        return node.outputs["Color"]

    def bump(self, height, strength=0.5, distance=0.03):
        node = self.new("Bump", Height=height, Strength=strength, Distance=distance)
        self.put(self.shader, "Normal", node.outputs[0])

    def set(self, **inputs):
        for key, value in inputs.items():
            self.put(self.shader, key.replace("_", " "), value)
        return self.mat


def wood(name, dark, light, scale=1.0):
    n = Nodes(name)
    grain = n.new("TexNoise", Vector=n.paint_uv((0.9 * scale, 9 * scale, 1)), Scale=2.2, Detail=8.0, Distortion=0.7)
    fac = grain.outputs[0]
    n.bump(fac, 0.55, 0.03)
    return n.set(Base_Color=n.ramp(fac, [(0.32, dark), (0.52, light), (0.72, [c * 1.5 for c in light])]), Roughness=0.5)


def planks(name, dark, light, width=0.42):
    """Wood split in boards that run along V."""
    n = Nodes(name)
    uv = n.paint_uv((1, 1, 1))
    turned = n.new("Mapping", Vector=uv, Rotation=(0, 0, math.pi / 2)).outputs[0]
    boards = n.new("TexBrick", Vector=turned, Scale=1.0, Mortar_Size=0.014, Brick_Width=60.0, Row_Height=width)
    boards.inputs["Color1"].default_value = (0.55, 0.55, 0.55, 1)
    boards.inputs["Color2"].default_value = (1.25, 1.25, 1.25, 1)
    boards.inputs["Mortar"].default_value = (0.04, 0.04, 0.04, 1)
    grain = n.new("TexNoise", Vector=n.paint_uv((9, 0.9, 1)), Scale=2.0, Detail=8.0, Distortion=0.6).outputs[0]
    color = n.ramp(grain, [(0.32, dark), (0.68, light)])
    mix = n.new("MixRGB", Fac=1.0, Color1=color, Color2=boards.outputs[0])
    mix.blend_type = "MULTIPLY"
    n.bump(grain, 0.4)
    return n.set(Base_Color=mix.outputs[0], Roughness=0.6)


def stone_wall(name):
    n = Nodes(name)
    uv = n.paint_uv()
    bricks = n.new("TexBrick", Vector=uv, Scale=1.0, Mortar_Size=0.035, Mortar_Smooth=0.6, Brick_Width=1.05, Row_Height=0.5)
    bricks.inputs["Color1"].default_value = (0.10, 0.075, 0.07, 1)
    bricks.inputs["Color2"].default_value = (0.21, 0.155, 0.135, 1)
    bricks.inputs["Mortar"].default_value = (0.02, 0.015, 0.015, 1)
    rough = n.new("TexNoise", Vector=uv, Scale=4.0, Detail=8.0).outputs[0]
    mix = n.new("MixRGB", Fac=0.7, Color1=bricks.outputs[0], Color2=rough)
    mix.blend_type = "OVERLAY"
    n.bump(mix.outputs[0], 0.9, 0.06)
    return n.set(Base_Color=mix.outputs[0], Roughness=0.8)


def lava_floor(name):
    """Broken slabs. Lava shows in some of the cracks."""
    n = Nodes(name)
    uv = n.paint_uv()
    wobble = n.new("TexNoise", Vector=uv, Scale=2.5, Detail=4.0)
    bent = n.new("MixRGB", Fac=0.09, Color1=uv, Color2=wobble.outputs[1]).outputs[0]
    cracks = n.new("TexVoronoi", Vector=bent, Scale=0.85)
    cracks.feature = "DISTANCE_TO_EDGE"
    cells = n.new("TexVoronoi", Vector=bent, Scale=0.85)
    edge = cracks.outputs[0]
    slab = n.ramp(cells.outputs["Color"], [(0.1, (0.05, 0.04, 0.042)), (0.9, (0.135, 0.105, 0.1))])
    rough = n.new("TexNoise", Vector=uv, Scale=5.0, Detail=9.0).outputs[0]
    stone = n.new("MixRGB", Fac=0.8, Color1=slab, Color2=rough)
    stone.blend_type = "OVERLAY"
    seam = n.ramp(edge, [(0.0, (0, 0, 0)), (0.04, (1, 1, 1))])
    color = n.new("MixRGB", Fac=1.0, Color1=stone.outputs[0], Color2=seam)
    color.blend_type = "MULTIPLY"
    n.bump(color.outputs[0], 0.7, 0.06)
    heat = n.ramp(edge, [(0.0, (1, 1, 1)), (0.035, (0, 0, 0))])
    where = n.new("TexNoise", Vector=uv, Scale=0.42, Detail=1.0).outputs[0]
    where = n.ramp(where, [(0.5, (0, 0, 0)), (0.6, (1, 1, 1))])
    lava = n.new("MixRGB", Fac=1.0, Color1=heat, Color2=where)
    lava.blend_type = "MULTIPLY"
    strength = n.new("Math")
    strength.operation = "MULTIPLY"
    n.put(strength, 0, lava.outputs[0])
    strength.inputs[1].default_value = 7
    return n.set(
        Base_Color=color.outputs[0], Roughness=0.42,
        Emission_Color=(1, 0.16, 0.015, 1), Emission_Strength=strength.outputs[0],
    )


def plain(name, color, rough=0.5, metal=0.0, wear=0.25, gloss=0.5):
    """One color with some dirt."""
    n = Nodes(name)
    coords = n.new("TexCoord").outputs["Object"]
    dirt = n.new("TexNoise", Vector=coords, Scale=9.0, Detail=6.0).outputs[0]
    low, high = [c * (1 - wear * 1.6) for c in color], [min(1, c * (1 + wear)) for c in color]
    return n.set(Base_Color=n.ramp(dirt, [(0.3, low), (0.65, high)]), Roughness=rough, Metallic=metal, Specular_IOR_Level=gloss)


def shining(name, color, strength):
    n = Nodes(name)
    return n.set(Base_Color=(0, 0, 0, 1), Emission_Color=(*color, 1), Emission_Strength=strength)


def printed(name, image, rough=0.5, light=0.0):
    n = Nodes(name)
    uv = n.new("UVMap")
    uv.uv_map = "Paint"
    texture = n.new("TexImage", Vector=uv.outputs[0])
    texture.image = image
    n.set(Base_Color=texture.outputs[0], Roughness=rough, Specular_IOR_Level=0.1)
    if light:
        n.set(Emission_Color=texture.outputs[0], Emission_Strength=light)
    return n.mat


# --- Baking -----------------------------------------------------------------


def snap(objs):
    """Rounds positions and UVs, which makes the file compress much better."""
    for obj in objs:
        mesh = obj.data
        for data, key, count, steps in ((mesh.vertices, "co", 3, 1024), (mesh.uv_layers[0].data, "uv", 2, 8192)):
            values = np.empty(len(data) * count, np.float32)
            data.foreach_get(key, values)
            data.foreach_set(key, np.round(values * steps) / steps)


STARTED = time.time()


def step(name):
    print(f"{time.time() - STARTED:6.1f}s {name}", flush=True)


def activate(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def drop_hidden_faces(obj, eyes):
    """Removes the faces that no camera position can see from the front."""
    world = obj.matrix_world
    turn = world.to_3x3()
    shape = bmesh.new()
    shape.from_mesh(obj.data)
    hidden = []
    for face in shape.faces:
        centre, normal = world @ face.calc_center_median(), turn @ face.normal
        if all(normal.dot(eye - centre) <= 0 for eye in eyes):
            hidden.append(face)
    bmesh.ops.delete(shape, geom=hidden, context="FACES")
    shape.to_mesh(obj.data)
    shape.free()


def drop_covered_faces(objs, eyes):
    """Removes small faces that always have something in front of them."""
    solid = bmesh.new()
    for obj in objs:
        mesh = obj.data.copy()
        mesh.transform(obj.matrix_world)
        solid.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)
    tree = BVHTree.FromBMesh(solid)
    solid.free()

    def seen(point):
        for eye in eyes:
            ray = eye - point
            if tree.ray_cast(point + ray.normalized() * 0.004, ray, ray.length)[0] is None:
                return True
        return False

    for obj in objs:
        shape = bmesh.new()
        shape.from_mesh(obj.data)
        covered = []
        for face in shape.faces:
            # A few points could miss the visible part of a big face.
            if face.calc_area() > 1.5:
                continue
            centre = face.calc_center_median()
            points = [centre]
            for a, b in zip(face.verts, [*face.verts[1:], face.verts[0]]):
                points += [centre.lerp(a.co, 0.9), centre.lerp((a.co + b.co) / 2, 0.9), centre.lerp(a.co, 0.45)]
            if not any(seen(obj.matrix_world @ p) for p in points):
                covered.append(face)
        bmesh.ops.delete(shape, geom=covered, context="FACES")
        shape.to_mesh(obj.data)
        shape.free()


def unwrap(obj):
    """Second UV, whose size follows the real size times the density."""
    mesh = obj.data
    mesh.uv_layers.active = mesh.uv_layers.new(name="Bake")
    activate([obj])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0)
    bpy.ops.object.mode_set(mode="OBJECT")
    layer = mesh.uv_layers["Bake"].data
    uv = np.empty(len(layer) * 2, np.float32)
    layer.foreach_get("uv", uv)
    points = uv.reshape(-1, 2)
    flat = 0.0
    for polygon in mesh.polygons:
        p = points[list(polygon.loop_indices)]
        q = np.roll(p, -1, 0)
        flat += abs(float((p[:, 0] * q[:, 1] - q[:, 0] * p[:, 1]).sum())) / 2
    real = sum(p.area for p in mesh.polygons)
    layer.foreach_set("uv", uv * math.sqrt(real / max(flat, 1e-9)) * obj["density"] * 0.05)


def join(objs, name):
    activate(objs)
    if len(objs) > 1:
        bpy.ops.object.join()
    objs[0].name = objs[0].data.name = name
    return objs[0]


def pack(objs):
    # Exact outlines take over a minute and only gain 3% of the image.
    activate(objs)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=0.0015, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")
    used = 0.0
    for obj in objs:
        for polygon in obj.data.polygons:
            p = [obj.data.uv_layers["Bake"].data[i].uv for i in polygon.loop_indices]
            used += abs(sum(a.x * b.y - b.x * a.y for a, b in zip(p, p[1:] + p[:1]))) / 2
    step(f"packed {objs[0].name}: {used:.0%} of the image in use")


def use_gpu():
    preferences = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
        try:
            preferences.compute_device_type = kind
        except TypeError:
            continue
        preferences.get_devices()
        if any(d.type == kind for d in preferences.devices):
            for device in preferences.devices:
                device.use = device.type == kind
            bpy.context.scene.cycles.device = "GPU"
            return


def film(pixels, exposure):
    """Same idea as a camera film: bright light fades to white, not to a flat color."""
    light = np.maximum(pixels, 0) * exposure
    peak = light.max(-1, keepdims=True)
    light = light + np.maximum(0, peak - 1.2) * 0.08
    curve = light * (2.51 * light + 0.03) / (light * (2.43 * light + 0.59) + 0.14)
    return np.clip(curve, 0, 1) ** (1 / 2.2)


def bake(objs, name, size, samples, exposure):
    """Paints the light that falls on the objects in one image, as the camera sees it."""
    raw = bpy.data.images.new(name + "Raw", size, size, float_buffer=True)
    raw.colorspace_settings.name = "Linear Rec.709"
    for mat in {m for o in objs for m in o.data.materials}:
        nodes = mat.node_tree.nodes
        target = nodes.get("BakeTarget") or nodes.new("ShaderNodeTexImage")
        target.name, target.image = "BakeTarget", raw
        nodes.active = target
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    use_gpu()
    scene.cycles.samples = samples
    scene.cycles.use_denoising = "--noisy" not in sys.argv
    scene.cycles.denoising_use_gpu = True
    scene.cycles.sample_clamp_indirect = 4
    scene.render.bake.margin = 6
    scene.render.bake.view_from = "ACTIVE_CAMERA"
    # Blender cleans the noise once per object, so one joined copy is much faster.
    activate(objs)
    bpy.ops.object.duplicate()
    copies = list(bpy.context.selected_objects)
    whole = join(copies, name + "Whole")
    for obj in objs:
        obj.hide_render = True
    bpy.ops.object.bake(type="COMBINED")
    bpy.data.objects.remove(whole)
    for obj in objs:
        obj.hide_render = False
    step("light on " + name)
    pixels = np.empty(size * size * 4, np.float32)
    raw.pixels.foreach_get(pixels)
    pixels = pixels.reshape(size, size, 4)
    pixels[..., :3], pixels[..., 3] = film(pixels[..., :3], exposure), 1
    image = bpy.data.images.new(name, size, size)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()

    n = Nodes(name)
    texture = n.new("TexImage")
    texture.image = image
    n.set(Base_Color=texture.outputs[0], Roughness=1.0)
    for obj in objs:
        obj.data.materials.clear()
        obj.data.materials.append(n.mat)
        obj.data.polygons.foreach_set("material_index", [0] * len(obj.data.polygons))
        obj.data.uv_layers.remove(obj.data.uv_layers["Paint"])
