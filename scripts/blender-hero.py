# Builds the parts of the explorer's own character (head, hair, clothes, hats ...).
#   blender -b --factory-startup --python scripts/blender-hero.py -- hero-big.glb
#   node scripts/pack-hero.mjs hero-big.glb public/models/hero.glb
# Everything is modelled in the T-pose of the residents' skeleton (see src/island/hero.js, which puts the
# chosen parts together, gives them their colours and ties them to the bones). A part is one object; its
# materials are only names of colours ("skin", "hair", "top" ...). Vertex colours hold the soft shadows.
# Points are written as in the game: x to the character's left, y up, z to the front.
import math
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

OUT = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(3)
TAU = math.tau

HEAD = (0, 1.63, 0)
SIZE = (0.47, 0.44, 0.43)
ROUND = 2.35  # 2 is an egg, more is more like a box


def swap(p):
    return Vector((p[0], -p[2], p[1]))


def power(v, n):
    k = (abs(v[0]) ** n + abs(v[1]) ** n + abs(v[2]) ** n) ** (-1 / n)
    return Vector((v[0] * k, v[1] * k, v[2] * k))


def material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


class Part:
    def __init__(self, name):
        self.name, self.bm, self.slots = name, bmesh.new(), []

    def slot(self, name):
        if name not in self.slots:
            self.slots.append(name)
        return self.slots.index(name)

    def faces(self, rings, slot, closed=True, caps=True):
        vs = [[self.bm.verts.new(swap(p)) for p in r] for r in rings]
        n = len(rings[0])
        for i in range(len(vs) - 1):
            s = self.slot(slot(i) if callable(slot) else slot)
            for k in range(n if closed else n - 1):
                f = self.bm.faces.new((vs[i][k], vs[i][(k + 1) % n], vs[i + 1][(k + 1) % n], vs[i + 1][k]))
                f.material_index, f.smooth = s, True
        if caps:
            for r, i in ((vs[0], 0), (vs[-1], len(vs) - 2)):
                f = self.bm.faces.new(r)
                f.material_index, f.smooth = self.slot(slot(i) if callable(slot) else slot), True

    # Rings around the up axis: (y, rx, rz[, x, z])
    def up(self, rows, slot, sides=20, n=2.4, x=0, z=0, caps=True):
        out = []
        for row in rows:
            y, rx, rz = row[:3]
            cx, cz = (row[3], row[4]) if len(row) > 3 else (x, z)
            ring = []
            for k in range(sides):
                p = power((math.cos(k / sides * TAU), 0, math.sin(k / sides * TAU)), n)
                ring.append((cx + p.x * rx, y, cz + p.z * rz))
            out.append(ring)
        self.faces(out, slot, caps=caps)

    # Both arms: rings along x: (x, ry, rz)
    def arms(self, rows, slot, sides=12, y=1.107):
        for s in (1, -1):
            self.faces([[(s * x, y + math.cos(k / sides * TAU) * ry, math.sin(k / sides * TAU) * rz) for k in range(sides)] for x, ry, rz in rows], slot)

    def ball(self, at, r, slot, n=2, seg=(16, 10), turn=None):
        if not isinstance(r, tuple):
            r = (r, r, r)
        rings = []
        for i in range(1, seg[1]):
            a = i / seg[1] * math.pi
            ring = []
            for k in range(seg[0]):
                b = k / seg[0] * TAU
                p = power((math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b)), n)
                p = Vector((p.x * r[0], p.y * r[1], p.z * r[2]))
                ring.append(tuple((turn @ p if turn else p) + Vector(at)))
            rings.append(ring)
        self.faces(rings, slot)

    # A round bar through points, with a radius for each; `flat` presses it.
    def tube(self, points, radii, slot, sides=8, loop=False):
        pts = [Vector(p) for p in points]
        rings = []
        m = len(pts)
        for i, p in enumerate(pts):
            a = pts[(i + 1) % m] if loop else pts[min(i + 1, m - 1)]
            b = pts[i - 1] if loop else pts[max(i - 1, 0)]
            q = Vector((0, 0, 1)).rotation_difference((a - b).normalized())
            r = radii[i] if isinstance(radii, (list, tuple)) else radii
            rings.append([tuple(p + q @ Vector((math.cos(k / sides * TAU) * r, math.sin(k / sides * TAU) * r, 0))) for k in range(sides)])
        if loop:
            rings.append(rings[0])
        self.faces(rings, slot, caps=not loop)

    def box(self, at, size, slot, bevel=0.03, turn=None):
        b = bmesh.new()
        bmesh.ops.create_cube(b, size=1)
        for v in b.verts:
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        bmesh.ops.bevel(b, geom=b.edges[:] + b.verts[:], offset=bevel, segments=2, affect='EDGES', profile=0.6)
        made = {v: self.bm.verts.new(swap((turn @ v.co if turn else v.co) + Vector(at))) for v in b.verts}
        for f in b.faces:
            g = self.bm.faces.new([made[v] for v in f.verts])
            g.material_index, g.smooth = self.slot(slot), True
        b.free()

    def object(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.collection.objects.link(ob)
        for s in self.slots:
            me.materials.append(material(s))
        return ob


def modify(ob, kind, **settings):
    m = ob.modifiers.new('m', kind)
    for k, v in settings.items():
        setattr(m, k, v)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=m.name)


# Melts overlapping shapes into one soft shape, then cuts others away.
def melt(part, cuts=(), voxel=0.02, faces=1500, smooth=5):
    ob = part.object()
    modify(ob, 'REMESH', mode='VOXEL', voxel_size=voxel)
    modify(ob, 'SMOOTH', factor=0.6, iterations=smooth)
    for c in cuts:
        k = c.object()
        modify(ob, 'BOOLEAN', operation='DIFFERENCE', object=k, solver='EXACT')
        bpy.data.objects.remove(k)
    n = len(ob.data.polygons) * 2
    if n > faces:
        modify(ob, 'DECIMATE', ratio=faces / n)
    ob.data.materials.clear()
    ob.data.materials.append(material(part.slots[0]))
    for p in ob.data.polygons:
        p.use_smooth, p.material_index = True, 0
    ob.data.validate()
    return ob


def jaw(p):
    """The round cheeks and the smaller chin; p is a point from the middle of the head."""
    t = max(0, -p.y / SIZE[1] - 0.15) / 0.85
    cheek = 0.025 * math.exp(-((p.y + 0.14) / 0.12) ** 2)
    return Vector((p.x * (1 - 0.15 * t * t + cheek), p.y, p.z * (1 - 0.05 * t * t + cheek * 0.5)))


def on_head(x, y, out=1.0):
    """The point of the face at x, y (from the middle of the head)."""
    k = max(0, 1 - abs(x / SIZE[0]) ** ROUND - abs(y / SIZE[1]) ** ROUND) ** (1 / ROUND)
    q = jaw(Vector((x, y, SIZE[2] * k)))
    return Vector((HEAD[0] + q.x * out, HEAD[1] + q.y * out, HEAD[2] + q.z * out))


def facing(x, y):
    e = 0.01
    n = (on_head(x + e, y) - on_head(x - e, y)).cross(on_head(x, y + e) - on_head(x, y - e)).normalized()
    return Vector((0, 0, 1)).rotation_difference(n)


def scaled(k):
    return tuple(s * k for s in SIZE)


# ---- The person ----
def head():
    p = Part('head')
    p.ball(HEAD, SIZE, 'skin', ROUND, (32, 22))
    for v in p.bm.verts:
        q = jaw(Vector((v.co.x, v.co.z - HEAD[1], -v.co.y)))
        v.co = swap((q.x, q.y + HEAD[1], q.z))
    p.up([(1.1, 0.12, 0.11), (1.3, 0.12, 0.11)], 'skin', 12)
    for s in (1, -1):
        p.ball((s * 0.475, 1.58, -0.01), (0.055, 0.085, 0.06), 'skin', seg=(12, 8))
        p.ball((s * 0.505, 1.58, 0.022), (0.022, 0.048, 0.034), 'blush', seg=(10, 6))
        p.ball(fade('blush', on_head(s * 0.285, -0.155), facing(s * 0.285, -0.155), 0.075, 0.052), (0.075, 0.052, 0.004), 'blush', turn=facing(s * 0.285, -0.155), seg=(18, 12))
    p.ball(on_head(0, -0.105), (0.029, 0.022, 0.024), 'skin', seg=(12, 8))
    return p.object()


# Where a colour changes inside a shape: the middle of the shape, its direction and its size.
FADES = {}


def fade(slot, at, q, rx, ry):
    FADES.setdefault(slot, []).append((swap(at), q.copy(), rx, ry))
    return at


EYE = (0.17, -0.04)


# The slots that begin with "eye" are pressed flat when the character blinks (src/island/hero.js).
def open_eye(p, s, k=1.0):
    x, y = s * EYE[0], EYE[1]
    at, q = on_head(x, y), facing(x, y)
    def put(px, py, pz, r, slot, seg):
        p.ball(at + q @ Vector((px, py, pz)), r, slot, turn=q, seg=seg)
    put(0, 0, 0, (0.076 * k, 0.105 * k, 0.02), 'eyeInk', (20, 12))
    iris = fade('eye', at + q @ Vector((0, -0.012, 0.009)), q, 0.06 * k, 0.083 * k)
    p.ball(iris, (0.06 * k, 0.083 * k, 0.016), 'eye', turn=q, seg=(18, 12))
    put(0, -0.004, 0.017, (0.031, 0.043, 0.012), 'eyeInk', (14, 8))
    put(0.021, 0.042, 0.023, (0.024, 0.029, 0.009), 'eyeWhite', (12, 8))
    put(-0.024, -0.044, 0.021, (0.012, 0.014, 0.007), 'eyeWhite', (8, 6))
    # the lid with its lashes
    lid = [math.radians(a) for a in (158, 135, 110, 85, 60, 35, 14)]
    p.tube([at + q @ Vector((s * math.cos(a) * 0.08 * k, math.sin(a) * 0.109 * k, 0.012)) for a in lid], [0.005, 0.009, 0.0115, 0.013, 0.014, 0.013, 0.006], 'eyeInk', 6)
    for a, l in ((38, 0.034), (17, 0.03)):
        a = math.radians(a)
        d = Vector((s * math.cos(a), math.sin(a), 0))
        b = Vector((d.x * 0.08 * k, d.y * 0.109 * k, 0.012))
        p.tube([at + q @ b, at + q @ (b + d * l * 0.6 + Vector((0, 0.003, 0))), at + q @ (b + d * l + Vector((0, 0.011, 0)))], [0.0095, 0.007, 0.002], 'eyeInk', 6)


def closed_eye(p, s, up=1, w=0.074, h=0.05):
    pts = []
    for i in range(9):
        a = i / 8 * math.pi
        pts.append(on_head(s * EYE[0] + math.cos(a) * w, EYE[1] - 0.015 * up + up * math.sin(a) * h, 1.012))
    p.tube(pts, [0.006, 0.012, 0.014, 0.015, 0.015, 0.015, 0.014, 0.012, 0.006], 'ink', 6)
    if up < 0:
        for x in (0.045, 0.072):
            p.tube([on_head(s * (EYE[0] + x), EYE[1] - 0.02 - 0.4 * (0.074 - x), 1.012), on_head(s * (EYE[0] + x + 0.018), EYE[1] - 0.045 - 0.4 * (0.074 - x), 1.014)], [0.009, 0.003], 'ink', 6)


def brow(p, s, up=0.0, tilt=0.0):
    p.tube([on_head(s * (0.105 + 0.04 * i), 0.112 + up + tilt * (i / 4 - 0.5) + 0.02 * math.sin((i + 0.6) / 4.6 * math.pi), 1.014) for i in range(5)], [0.009, 0.016, 0.017, 0.014, 0.006], 'brow', 6)


# A flat shape that lies on the face; `line` is its edge.
def patch(p, line, slot, out):
    cx, cy = sum(x for x, _ in line) / len(line), sum(y for _, y in line) / len(line)
    p.faces([[on_head(cx + (x - cx) * k, cy + (y - cy) * k, o) for x, y in line] for k, o in ((1, out - 0.02), (1, out), (0.6, out), (0.2, out))], slot)


def smile(p, w=0.078, deep=0.036, y=-0.19, lift=0.0):
    p.tube([on_head(w * (i / 5 - 1), y - deep * math.sin(i / 10 * math.pi) + lift * (i / 10 - 0.3), 1.006) for i in range(11)], [0.0065] + [0.0115] * 9 + [0.0065], 'mouth', 6)


def laugh(p, w=0.088, h=0.095, y=-0.165):
    line = [(math.cos(a) * w, y - (0.012 * math.sin(a / 1) if a < math.pi else 0) - (abs(math.sin(a)) ** 0.8 * h if a > math.pi else 0)) for a in [i / 24 * TAU for i in range(24)]]
    patch(p, line, 'mouthIn', 1.006)
    patch(p, [(math.cos(i / 14 * TAU) * w * 0.52, y - h * 0.78 + math.sin(i / 14 * TAU) * h * 0.2) for i in range(14)], 'tongue', 1.012)
    teeth = [(w * 0.8 * (i / 5 - 1), y - 0.011) for i in range(11)]
    patch(p, teeth + [(x * 0.93, y - 0.03) for x, _ in teeth[::-1]], 'white', 1.014)
    p.tube([on_head(x, yy, 1.008) for x, yy in line], 0.0075, 'mouth', 6, loop=True)


def moods():
    def one(name, eyes, mouth, brows=((0, 0), (0, 0))):
        p = Part('mood_' + name)
        for s, eye, (up, tilt) in zip((1, -1), eyes, brows):
            eye(p, s)
            brow(p, s, up, tilt)
        mouth(p)
        return p.object()
    def happy(p, s): closed_eye(p, s, 1)
    def asleep(p, s): closed_eye(p, s, -1, 0.07, 0.04)
    def wide(p, s): open_eye(p, s, 1.09)
    def oh(p):
        ring = [(math.cos(i / 16 * TAU) * 0.036, -0.215 + math.sin(i / 16 * TAU) * 0.046) for i in range(16)]
        patch(p, ring, 'mouthIn', 1.006)
        patch(p, [(x * 0.66, -0.235 + (y + 0.215) * 0.42) for x, y in ring], 'tongue', 1.012)
        p.tube([on_head(x, y, 1.008) for x, y in ring], 0.0105, 'mouth', 6, loop=True)
    def cheeky(p):
        smile(p, 0.082, 0.03, -0.185)
        at, q = on_head(0.022, -0.238), facing(0.022, -0.238)
        p.ball(at, (0.034, 0.038, 0.02), 'tongue', 2.4, (14, 8), q)
        p.tube([at + q @ Vector((0, 0.024, 0.0195)), at + q @ Vector((0, -0.012, 0.021))], [0.003, 0.002], 'mouth', 5)
    def smirk(p): smile(p, 0.066, 0.024, -0.2, 0.05)
    def yawn(p):
        ring = [(math.cos(i / 14 * TAU) * 0.022, -0.21 + math.sin(i / 14 * TAU) * 0.018) for i in range(14)]
        patch(p, ring, 'mouthIn', 1.006)
        p.tube([on_head(x, y, 1.008) for x, y in ring], 0.009, 'mouth', 6, loop=True)
    both = (open_eye, open_eye)
    return [
        one('smile', both, smile),
        one('grin', both, laugh, ((0.012, 0), (0.012, 0))),
        one('laugh', (happy, happy), lambda p: laugh(p, 0.098, 0.112), ((0.025, -0.01), (0.025, -0.01))),
        one('wink', (open_eye, happy), lambda p: laugh(p, 0.074, 0.07), ((0.02, 0), (-0.012, 0))),
        one('surprised', (wide, wide), oh, ((0.045, -0.012), (0.045, -0.012))),
        one('cheeky', both, cheeky, ((0.022, 0), (0.004, 0.012))),
        one('cool', both, smirk, ((0.034, 0.012), (-0.006, 0.03))),
        one('sleepy', (asleep, asleep), yawn, ((0.004, -0.03), (0.004, -0.03))),
    ]


def hands():
    p = Part('hands')
    p.arms([(0.69, 0.055, 0.05), (0.72, 0.062, 0.056), (0.76, 0.084, 0.07), (0.82, 0.092, 0.076), (0.88, 0.08, 0.068), (0.92, 0.045, 0.04)], 'skin')
    for s in (1, -1):
        p.ball((s * 0.77, 1.1, 0.085), (0.045, 0.034, 0.04), 'skin', seg=(10, 6))
    return p.object()


def bare_arms():
    p = Part('arms')
    p.arms([(0.3, 0.068, 0.066), (0.454, 0.066, 0.064), (0.6, 0.062, 0.06), (0.72, 0.058, 0.054)], 'skin')
    return p.object()


LEG = 0.15


def bare_legs():
    p = Part('legs')
    for s in (1, -1):
        p.up([(0.1, 0.075, 0.075), (0.2, 0.08, 0.08), (0.292, 0.082, 0.084), (0.4, 0.09, 0.092), (0.5, 0.09, 0.09)], 'skin', 12, x=s * LEG)
    return p.object()


def shoes():
    p = Part('shoes')
    for s in (1, -1):
        x = s * (LEG + 0.008)
        p.up([(0.002, 0.098, 0.165), (0.03, 0.106, 0.175), (0.05, 0.102, 0.17)], 'white', 18, 2.6, x, 0.055)
        p.up([(0.048, 0.098, 0.165, x, 0.055), (0.085, 0.098, 0.162, x, 0.052), (0.115, 0.092, 0.13, x, 0.026), (0.145, 0.086, 0.098, x, 0.0), (0.175, 0.09, 0.095, x, -0.004), (0.18, 0.06, 0.06, x, -0.004)], 'shoes', 18, 2.4)
        for i in range(2):
            p.tube([(x - 0.045, 0.118 + i * 0.02, 0.135 - i * 0.034), (x, 0.128 + i * 0.02, 0.138 - i * 0.034), (x + 0.045, 0.118 + i * 0.02, 0.135 - i * 0.034)], 0.0085, 'white', 6)
    return p.object()


# ---- Clothes ----
TORSO = [(0.42, 0.262, 0.2), (0.45, 0.28, 0.215), (0.55, 0.283, 0.22), (0.65, 0.278, 0.218), (0.75, 0.27, 0.212), (0.85, 0.262, 0.204), (0.95, 0.254, 0.194), (1.05, 0.246, 0.18), (1.13, 0.215, 0.155), (1.185, 0.155, 0.122), (1.2, 0.125, 0.105)]


def wider(k, rows=TORSO):
    return [(y, rx + k, rz + k) for y, rx, rz in rows]


def sleeves(p, slot, end, k=0.0):
    xs = [0.16, 0.24, 0.32, 0.4]
    rows = [(x, 0.1 + k - 0.01 * i, 0.098 + k - 0.01 * i) for i, x in enumerate(xs)]
    while rows[-1][0] + 0.08 < end:
        rows.append((rows[-1][0] + 0.08, rows[-1][1], rows[-1][2]))
    rows.append((end, rows[-1][1], rows[-1][2]))
    p.arms(rows + [(end + 0.001, 0.05, 0.05)], slot)


def collar(p, slot, y=1.195, r=0.135, thick=0.022):
    p.tube([(math.cos(a / 18 * TAU) * r, y, math.sin(a / 18 * TAU) * (r - 0.012)) for a in range(18)], thick, slot, 7, loop=True)


def tee():
    p = Part('top_tee')
    p.up(TORSO, 'top')
    sleeves(p, 'top', 0.36, 0.012)
    collar(p, 'trim')
    star = [(math.sin(k / 10 * TAU) * r, 0.86 + math.cos(k / 10 * TAU) * r) for k in range(10) for r in [0.082 if k % 2 == 0 else 0.042]]
    p.faces([[(x * s, 0.86 + (y - 0.86) * s, z - abs(x) ** 2 * 1.2) for x, y in star] for s, z in ((1, 0.17), (1, 0.212), (0.88, 0.22))], 'trim')
    return p.object()


def stripes():
    p = Part('top_stripes')
    rows = []
    for (y, rx, rz), (y2, rx2, rz2) in zip(TORSO, TORSO[1:]):
        rows += [(y, rx, rz), ((y + y2) / 2, (rx + rx2) / 2, (rz + rz2) / 2)]
    p.up(rows + [TORSO[-1]], lambda i: 'white' if i % 4 in (2, 3) else 'top')
    xs = [0.16 + i * 0.045 for i in range(13)]
    p.arms([(x, 0.104 - min(i, 5) * 0.0056, 0.1 - min(i, 5) * 0.0056) for i, x in enumerate(xs)] + [(0.701, 0.05, 0.05)], lambda i: 'white' if i % 4 in (2, 3) else 'top')
    collar(p, 'top')
    return p.object()


def hoodie():
    p = Part('top_hoodie')
    p.up(wider(0.018), 'top')
    p.up([(0.4, 0.268, 0.206), (0.41, 0.29, 0.226), (0.46, 0.292, 0.228), (0.47, 0.28, 0.216)], 'trim')
    sleeves(p, 'top', 0.66, 0.016)
    p.arms([(0.65, 0.07, 0.07), (0.66, 0.084, 0.082), (0.7, 0.084, 0.082), (0.71, 0.06, 0.06)], 'trim')
    p.box((0, 0.6, 0.225), (0.3, 0.15, 0.05), 'trim', 0.024)
    # the hood lies on the back
    p.tube([(math.cos(a) * 0.19, 1.2 - 0.035 * math.sin(a), math.sin(a) * 0.17 - 0.03) for a in [i / 20 * TAU for i in range(20)]], [0.05 if math.sin(i / 20 * TAU) > 0 else 0.07 for i in range(20)], 'top', 10, loop=True)
    p.ball((0, 1.1, -0.22), (0.17, 0.15, 0.09), 'top')
    for s in (1, -1):
        p.tube([(s * 0.06, 1.16, 0.17), (s * 0.066, 1.08, 0.205), (s * 0.06, 0.98, 0.218)], [0.01, 0.01, 0.015], 'white', 6)
    return p.object()


def jacket():
    p = Part('top_jacket')
    p.up(TORSO, 'white')
    collar(p, 'white', thick=0.018)
    # an open jacket: rings with a gap in front
    rings = []
    for y, rx, rz in [(0.44, 0.27, 0.21)] + wider(0.026)[1:-1]:
        ring = []
        for k in range(23):
            a = math.pi / 2 + 0.36 + k / 22 * (TAU - 0.72)
            q = power((math.cos(a), 0, math.sin(a)), 2.4)
            ring.append((q.x * rx, y, q.z * rz))
        inner = [(x * 0.93, y, z * 0.93) for x, y, z in ring[::-1]]
        rings.append(ring + inner)
    p.faces(rings, 'top')
    sleeves(p, 'top', 0.64, 0.016)
    p.arms([(0.63, 0.07, 0.07), (0.64, 0.086, 0.084), (0.7, 0.086, 0.084), (0.71, 0.06, 0.06)], 'trim')
    p.tube([(math.cos(a) * 0.175, 1.185, math.sin(a) * 0.15) for a in [math.pi / 2 + 0.6 + i / 14 * (TAU - 1.2) for i in range(15)]], 0.036, 'trim', 8)
    for s in (1, -1):
        p.box((s * 0.185, 0.62, 0.196), (0.1, 0.085, 0.03), 'trim', 0.012, Matrix.Rotation(s * 0.42, 3, 'Y').to_quaternion())
    return p.object()


def dress():
    p = Part('top_dress')
    p.up([(0.27, 0.36, 0.3), (0.275, 0.385, 0.325), (0.31, 0.385, 0.325), (0.4, 0.365, 0.3), (0.5, 0.335, 0.268), (0.6, 0.298, 0.235), (0.68, 0.272, 0.213)] + TORSO[4:], 'top', 24, 2.15)
    p.up([(0.262, 0.36, 0.3), (0.265, 0.394, 0.334), (0.295, 0.394, 0.334), (0.298, 0.37, 0.31)], 'trim', 24, 2.15)
    p.up([(0.68, 0.262, 0.2), (0.69, 0.288, 0.228), (0.745, 0.284, 0.225), (0.755, 0.262, 0.2)], 'trim', 24)
    p.arms([(0.15, 0.1, 0.1), (0.2, 0.128, 0.125), (0.27, 0.132, 0.13), (0.33, 0.108, 0.106), (0.36, 0.084, 0.082), (0.361, 0.05, 0.05)], 'top')
    collar(p, 'white', thick=0.026)
    return p.object()


HIPS = [(0.37, 0.215, 0.165), (0.4, 0.262, 0.2), (0.46, 0.274, 0.21), (0.54, 0.274, 0.212), (0.6, 0.262, 0.2)]


def trouser_legs(p, end, k=0.0):
    for s in (1, -1):
        rows = [(0.5, 0.115, 0.125), (0.4, 0.12 + k, 0.13 + k)]
        for y in (0.33, 0.27, 0.21):
            if y > end + 0.02:
                rows.append((y, 0.112 + k, 0.116 + k))
        rows += [(end + 0.012, 0.114 + k, 0.118 + k), (end, 0.108 + k, 0.112 + k), (end - 0.001, 0.07, 0.07)]
        p.up(rows, 'bottom', 14, 2.2, x=s * (LEG - 0.006))
        p.up([(end - 0.004, 0.1 + k, 0.104 + k), (end - 0.002, 0.12 + k, 0.124 + k), (end + 0.034, 0.12 + k, 0.124 + k), (end + 0.036, 0.1 + k, 0.104 + k)], 'hem', 14, 2.2, x=s * (LEG - 0.006))


def trousers():
    p = Part('bottom_trousers')
    p.up(HIPS, 'bottom')
    trouser_legs(p, 0.135)
    return p.object()


def shorts():
    p = Part('bottom_shorts')
    p.up(HIPS, 'bottom')
    trouser_legs(p, 0.27, 0.012)
    return p.object()


def skirt():
    p = Part('bottom_skirt')
    rows = [(0.24, 0.34, 0.28), (0.245, 0.37, 0.31), (0.3, 0.365, 0.302), (0.38, 0.34, 0.275), (0.46, 0.31, 0.245), (0.55, 0.292, 0.228), (0.6, 0.286, 0.224)]
    rings = []
    for y, rx, rz in rows:
        w = max(0, 0.56 - y) * 0.055
        rings.append([(math.cos(k / 48 * TAU) * rx * (1 + w * 3 * math.cos(k / 48 * TAU * 12)), y, math.sin(k / 48 * TAU) * rz * (1 + w * 3 * math.cos(k / 48 * TAU * 12))) for k in range(48)])
    p.faces(rings, 'bottom')
    p.up([(0.575, 0.27, 0.21), (0.58, 0.297, 0.234), (0.625, 0.295, 0.232), (0.63, 0.27, 0.21)], 'hem', 24)
    return p.object()


def dungarees():
    p = Part('bottom_dungarees')
    p.up([(y, rx + 0.022, rz + 0.022) for y, rx, rz in HIPS] + [(0.66, 0.3, 0.238), (0.665, 0.27, 0.2)], 'bottom')
    trouser_legs(p, 0.135, 0.004)
    rings = []
    for y, w in ((0.62, 0.17), (0.75, 0.165), (0.88, 0.155), (0.965, 0.145), (0.985, 0.13)):
        i = min(range(len(TORSO)), key=lambda k: abs(TORSO[k][0] - y))
        rx, rz = TORSO[i][1] + 0.03, TORSO[i][2] + 0.032
        front = []
        for k in range(9):
            x = w * (k / 4 - 1)
            front.append((x, y, rz * max(0, 1 - abs(x / rx) ** 2.4) ** (1 / 2.4)))
        rings.append(front + [(x, y, z - 0.035) for x, y, z in front[::-1]])
    p.faces(rings, 'bottom')
    p.box((0, 0.83, 0.238), (0.14, 0.1, 0.022), 'hem', 0.01)
    for s in (1, -1):
        p.tube([(s * 0.115, 0.94, 0.222), (s * 0.125, 1.06, 0.205), (s * 0.13, 1.16, 0.15), (s * 0.13, 1.215, 0.03), (s * 0.12, 1.17, -0.12), (s * 0.09, 1.05, -0.2), (s * 0.05, 0.9, -0.224), (s * 0.03, 0.66, -0.236)], 0.026, 'bottom', 8)
        p.ball((s * 0.115, 0.945, 0.244), (0.026, 0.026, 0.014), 'metal', seg=(12, 6))
    return p.object()


# ---- Hair ----
# Hair is made of single strands that lie over each other on a thin cap.
def cap(p, k=1.045):
    p.ball((0, HEAD[1] + 0.012, HEAD[2] - 0.012), scaled(k), 'hair', ROUND, (28, 20))


def face_cut(w=0.4, top=0.21, low=-0.6, n=2.6):
    """What is cut away so that the face looks out."""
    p = Part('cut')
    m = (top + low) / 2
    p.ball((0, HEAD[1] + m, 0.5), (w, (top - low) / 2, 0.46), 'cut', n, (28, 18))
    return p


def below(y, z=None):
    p = Part('below')
    d = 2 if z is None else 1
    p.box((0, y - 1, 0 if z is None else z + d / 2), (2, 2, d), 'cut', 0.02)
    return p


def around(deg, y, out=1.08, keep=-0.05):
    """A point on the hair: `deg` 0 is the front, 90 the left side, 180 the back; `y` from the middle of
    the head. Below `keep` it hangs straight down."""
    a = math.radians(deg)
    q = power((math.sin(a), 0, math.cos(a)), ROUND)
    r = max(0.0, 1 - abs(max(y, keep) / (SIZE[1] * out)) ** ROUND) ** (1 / ROUND)
    high = y * (1 + 0.09 * max(0, y) / SIZE[1])  # a bit of volume on top
    return Vector((q.x * SIZE[0] * out * r, HEAD[1] + high, q.z * SIZE[2] * out * r - 0.012))


def curve(points, n):
    """n points on a soft line through the given ones."""
    p = [Vector(x) for x in points]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for i in range(n):
        t = i / (n - 1) * (len(p) - 3)
        k = min(int(t), len(p) - 4)
        t -= k
        a, b, c, d = p[k:k + 4]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out


def strand(p, points, wide, thick=None, rings=8, sides=8, root=0.55, tip=0.62, end=0.06, slot='hair'):
    thick = thick or wide * 0.55
    line = curve(points, rings)
    out = []
    for i, at in enumerate(line):
        t = i / (rings - 1)
        k = root + (1 - root) * math.sin(min(1, t / 0.45) * math.pi / 2)
        if t > tip:
            k *= max(end, (1 - ((t - tip) / (1 - tip)) ** 1.7))
        along = (line[min(i + 1, rings - 1)] - line[max(i - 1, 0)]).normalized()
        away = Vector((at.x, max(0, at.y - HEAD[1]), at.z + 0.012))
        away = away - along * away.dot(along)
        away = away.normalized() if away.length > 1e-4 else along.orthogonal().normalized()
        side = along.cross(away)
        out.append([tuple(at + side * math.cos(b / sides * TAU) * wide * k + away * math.sin(b / sides * TAU) * thick * (0.5 + 0.5 * k)) for b in range(sides)])
    p.faces(out, slot)


CROWN = 0.455


# Strands from the crown down, side by side, from `a` to `b` degrees. `low` gives how far down each one goes.
def shell(p, a, b, n, low, out=1.1, wide=0.1, tuck=0.0, twist=0.0, keep=-0.05):
    for i in range(n):
        d = a + (b - a) * i / (n - 1)
        e = low(d) if callable(low) else low
        o = out + (0.022 if i % 2 else 0)
        ys = [CROWN, 0.41, 0.28, 0.1] + ([e] if e > -0.1 else [-0.1, (e - 0.1) / 2, e])
        pts = [around(d + twist * j / len(ys), y, o - (0.03 if j == 0 else 0) - (tuck if y == e else 0), keep) for j, y in enumerate(ys)]
        strand(p, pts, wide, rings=9 if e < -0.1 else 7)


# Strands over the forehead: `tips` are the points (x, y) of the face where they end.
def fringe(p, tips, part=0.0, wide=0.085, bend=0.0, top=0.4, out=1.085):
    for i, (x, y) in enumerate(tips):
        o = out + (0.018 if i % 2 else 0)
        root = Vector((part + (x - part) * 0.12, HEAD[1] + top + 0.105, -0.08))
        a = on_head(part + (x - part) * 0.55 - bend * 0.6, 0.35, o) + Vector((0, 0.032, 0))
        b = on_head(part + (x - part) * 0.88 - bend, (0.345 + y) / 2 + 0.03, o + 0.012) + Vector((0, 0.012, 0))
        strand(p, [root, a, b, on_head(x, y, o - 0.035)], wide, rings=8)


# Strands that are combed from the edge of the hair to one point.
def combed(p, to, degs, wide=0.085, out=1.075, more=()):
    to = Vector(to)
    for i, a in enumerate([around(d, hairline(d), out - 0.025) for d in degs] + list(more)):
        rel = [(a.lerp(to, k) - Vector((0, HEAD[1], -0.012))) for k in (0.35, 0.7)]
        mid = []
        for k, v in enumerate(rel):
            r = (abs(v.x / SIZE[0]) ** ROUND + abs(v.y / SIZE[1]) ** ROUND + abs(v.z / SIZE[2]) ** ROUND) ** (1 / ROUND)
            mid.append(Vector((0, HEAD[1], -0.012)) + v * ((out + (0.02 if i % 2 else 0)) / r))
        strand(p, [a, *mid, to], wide, rings=8, root=0.5, tip=0.75, end=0.4)


def hairline(d):
    d = abs((d + 180) % 360 - 180)
    return 0.27 if d < 40 else 0.27 - 0.24 * (d - 40) / 40 if d < 80 else 0.03 if d < 105 else 0.03 - 0.24 * min(1, (d - 105) / 35)


# The strands on the cap, whose edge at the face is cut away.
def finish(p, cuts=(), faces=560, k=1.05):
    c = Part('cap')
    cap(c, k)
    ob = melt(c, list(cuts or [face_cut(0.49, 0.29), below(1.44)]) + [below(1.59, 0.0)], faces=faces, voxel=0.03, smooth=2)
    return join(ob, p)


def join(ob, p):
    o, name = p.object(), p.name
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.join()
    ob.name = name
    return ob


def band(p, at, way, r, thick=0.03):
    q = Vector((0, 0, 1)).rotation_difference(Vector(way).normalized())
    p.tube([tuple(Vector(at) + q @ Vector((math.cos(i / 14 * TAU) * r, math.sin(i / 14 * TAU) * r, 0))) for i in range(14)], thick, 'trim', 8, loop=True)


def bun(p, at, r, way=(0, 1, 0)):
    at = Vector(at)
    q = Vector((0, 0, 1)).rotation_difference(Vector(way).normalized())
    p.ball(at, r * 0.86, 'hair', 2, (14, 10))
    # wound up strands
    for k, (h, w) in enumerate(((-0.5, 0.86), (-0.12, 1.06), (0.26, 0.96), (0.56, 0.66))):
        p.tube([at + q @ Vector((math.cos(i / 16 * TAU + k) * r * w * 0.74, math.sin(i / 16 * TAU + k) * r * w * 0.74, r * h + r * 0.13 * math.sin(i / 16 * TAU))) for i in range(16)], r * 0.29, 'hair', 7, loop=True)
    p.ball(at + q @ Vector((0, 0, r * 0.74)), r * 0.36, 'hair', 2, (10, 6))


def short_sides(d):
    d = abs((d + 180) % 360 - 180)
    return 0.0 if d < 78 else 0.05 if d < 104 else -0.2 + 0.02 * math.sin(d)


def hair_short():
    p = Part('hair_short')
    shell(p, 62, 298, 15, short_sides, 1.09, 0.1)
    fringe(p, [(-0.4, 0.06), (0.4, 0.06), (-0.33, 0.17), (0.34, 0.15), (-0.2, 0.215), (0.24, 0.185), (-0.07, 0.22), (0.1, 0.2)], -0.12, 0.092, -0.05)
    return finish(p)


def hair_messy():
    p = Part('hair_messy')
    shell(p, 62, 298, 13, lambda d: short_sides(d) + 0.03 * math.sin(d * 7), 1.09, 0.105)
    fringe(p, [(-0.41, 0.03), (0.41, 0.05), (-0.31, 0.12), (0.33, 0.17), (-0.17, 0.19), (0.2, 0.13), (0.02, 0.2)], 0.08, 0.09, 0.06)
    for i in range(30):
        a, h = i * 2.39996 + 0.4, 0.3 + 0.69 * ((i * 0.618) % 1)
        d = Vector((math.cos(a) * math.sqrt(1 - h * h * 0.96), h, math.sin(a) * math.sqrt(1 - h * h * 0.96)))
        if d.z > 0.45 and d.y < 0.75:
            continue
        q = power(d, ROUND)
        q = Vector((q.x * SIZE[0], q.y * SIZE[1], q.z * SIZE[2]))
        side = Vector((d.z, 0.45, -d.x)) * (0.1 if i % 3 else -0.1)
        side.y = abs(side.y)
        c = Vector((0, HEAD[1], -0.012))
        strand(p, [c + q * 0.98 - side, c + q * 1.1 - side * 0.2, c + q * 1.17 + side * 0.8, c + q * 1.21 + side * 1.7], 0.09, 0.05, rings=7, tip=0.35)
    return finish(p)


def hair_bob():
    p = Part('hair_bob')
    for o, n in ((1.1, 15),):
        shell(p, 58, 302, n, lambda d: -0.36 - 0.03 * math.cos(math.radians(d - 180)), o, 0.115, 0.13)
    fringe(p, [(-0.38, 0.1), (0.38, 0.1), (-0.29, 0.155), (0.29, 0.155), (-0.18, 0.18), (0.18, 0.18), (-0.06, 0.185), (0.06, 0.19)], 0, 0.082, 0)
    return finish(p, [face_cut(0.42, 0.29), below(1.42)])


def long_sides(p, low, wave=0.0, n=15, wide=0.1):
    for i in range(n):
        d = 62 + 236 * i / (n - 1)
        e = low + 0.05 * math.cos(i * 2.2)
        o = 1.1 + (0.024 if i % 2 else 0)
        pts = [around(d, CROWN, o - 0.03), around(d, 0.41, o), around(d, 0.27, o), around(d, 0.05, o)]
        m = 6 if wave else 4
        for j in range(1, m + 1):
            t = j / m
            y = 0.05 + (e - 0.05) * t
            q = around(d, -0.05, o)
            # over the shoulders to the back
            r = 1 - 0.3 * min(1, t * 1.15) + (0.1 * t if wave else 0)
            q = Vector((q.x * r, HEAD[1] + y, q.z * r - 0.05 * t))
            if wave:
                turn = math.radians(d)
                q += Vector((math.cos(turn), 0, -math.sin(turn))) * wave * math.sin(j * 1.9 + i * 0.6) + Vector((math.sin(turn), 0, math.cos(turn))) * wave * 0.9 * math.cos(j * 1.9 + i * 0.6)
            pts.append(q)
        strand(p, pts, wide, rings=13 if wave else 11, tip=0.7)


def hair_long():
    p = Part('hair_long')
    long_sides(p, -0.82)
    fringe(p, [(-0.4, -0.02), (0.4, -0.02), (-0.365, 0.1), (0.36, 0.1), (-0.27, 0.19), (0.27, 0.19), (-0.14, 0.27), (0.14, 0.27)], 0, 0.085, 0)
    return finish(p, [face_cut(0.42, 0.29), below(1.4)])


def hair_wavy():
    p = Part('hair_wavy')
    long_sides(p, -0.62, 0.035, 14, 0.112)
    fringe(p, [(0.41, -0.06), (-0.41, 0.0), (0.38, 0.08), (-0.34, 0.13), (0.28, 0.17), (-0.22, 0.22), (0.13, 0.21), (-0.1, 0.27)], -0.16, 0.092, -0.04)
    return finish(p, [face_cut(0.42, 0.29), below(1.4)])


def hair_ponytail():
    p = Part('hair_ponytail')
    tie = (0, 1.9, -0.47)
    combed(p, tie, range(-170, 190, 20))
    fringe(p, [(0.38, 0.06), (0.32, 0.15), (0.2, 0.2), (-0.38, 0.1), (0.07, 0.235)], -0.2, 0.075, -0.05)
    for i, (x, z, e) in enumerate(((0, 0, 1.12), (0.09, 0.03, 1.2), (-0.09, 0.03, 1.18), (0.05, -0.06, 1.24), (-0.05, -0.06, 1.22))):
        strand(p, [tie, (x * 0.6, 1.98, -0.6 + z), (x, 1.86, -0.74 + z), (x * 1.3, 1.6, -0.79 + z), (x * 1.1, 1.38, -0.72 + z), (x * 0.5 + 0.02, e, -0.6 + z)], 0.1, 0.075, rings=11, tip=0.6)
    band(p, (0, 1.925, -0.52), (0, 0.5, -1), 0.075)
    return finish(p, [face_cut(0.43, 0.29), below(1.45)])


def parted(p, s, to, wide=0.085):
    """One half of the head, combed to `to`."""
    # from the parting, which runs over the head from the forehead to the neck
    line = []
    for i in range(9):
        a = math.radians(38 + 170 * i / 8)
        q = power((0, math.sin(a), math.cos(a)), ROUND) * 1.05
        line.append(Vector((s * 0.012, HEAD[1] + q.y * SIZE[1], q.z * SIZE[2] - 0.012)))
    combed(p, to, [s * d for d in (28, 50, 74, 100, 128, 152)], wide, more=line)


def hair_buns():
    p = Part('hair_buns')
    for s in (1, -1):
        parted(p, s, (s * 0.29, 1.99, -0.05))
        bun(p, (s * 0.35, 2.1, -0.06), 0.165, (s * 0.5, 1, 0))
        band(p, (s * 0.285, 1.985, -0.055), (s * 0.5, 1, 0), 0.11, 0.028)
        strand(p, [around(s * 58, 0.2, 1.05), around(s * 64, 0.06, 1.08), around(s * 62, -0.1, 1.07), around(s * 57, -0.2, 1.05)], 0.05)
    fringe(p, [(-0.2, 0.19), (0.2, 0.19), (-0.07, 0.205), (0.08, 0.2)], 0, 0.07, 0)
    return finish(p, [face_cut(0.43, 0.29), below(1.46)])


def hair_topbun():
    p = Part('hair_topbun')
    combed(p, (0, 2.1, -0.08), range(-170, 190, 20), 0.09)
    bun(p, (0, 2.205, -0.09), 0.19)
    band(p, (0, 2.095, -0.085), (0, 1, 0), 0.115, 0.03)
    for s in (1, -1):
        strand(p, [around(s * 56, 0.24, 1.05), around(s * 64, 0.08, 1.08), around(s * 62, -0.1, 1.08), around(s * 55, -0.24, 1.05)], 0.045)
    return finish(p, [face_cut(0.43, 0.29), below(1.46)])


def hair_pigtails():
    p = Part('hair_pigtails')
    for s in (1, -1):
        tie = Vector((s * 0.47, 1.8, -0.1))
        parted(p, s, tie)
        for x, z, e in ((0, 0, 1.15), (0.06, 0.05, 1.18), (0.06, -0.06, 1.17), (-0.03, 0.07, 1.2), (-0.02, -0.08, 1.18)):
            strand(p, [tie, tie + Vector((s * (0.13 + x), 0.09, z * 0.6)), tie + Vector((s * (0.22 + x), -0.06, z)), tie + Vector((s * (0.21 + x), -0.32, z * 1.3)), Vector((s * (0.6 + x * 0.6), e, -0.06 + z * 0.6))], 0.088, 0.07, rings=12, tip=0.35)
        band(p, tie + Vector((s * 0.05, 0.03, 0)), (s, 0.5, 0), 0.075, 0.032)
    fringe(p, [(-0.33, 0.14), (0.33, 0.14), (-0.2, 0.18), (0.2, 0.18), (-0.07, 0.19), (0.07, 0.195)], 0, 0.08, 0)
    return finish(p, [face_cut(0.43, 0.29), below(1.46)])


def hair_side():
    p = Part('hair_side')
    shell(p, 62, 298, 15, short_sides, 1.09, 0.1)
    fringe(p, [(-0.42, 0.03), (-0.38, 0.13), (-0.31, 0.21), (0.42, 0.0), (0.4, 0.09), (0.35, 0.16), (0.26, 0.2), (0.15, 0.235), (0.02, 0.26)], -0.25, 0.098, -0.06, out=1.11)
    return finish(p)


def hair_spiky():
    p = Part('hair_spiky')
    shell(p, 66, 294, 13, short_sides, 1.08, 0.1)
    c = Vector((0, HEAD[1], -0.012))
    for row, (h, n, long) in enumerate(((0.66, 8, 0.15), (0.86, 9, 0.2), (0.975, 6, 0.22))):
        for i in range(n):
            a = math.pi * ((i + 0.5) / n if row < 2 else (i + 0.3) / n) if row == 0 else (i + 0.5 * row) / n * TAU
            d = Vector((math.cos(a) * math.sqrt(1 - h * h), h, math.sin(a) * math.sqrt(1 - h * h)))
            q = power(d, ROUND)
            q = Vector((q.x * SIZE[0], q.y * SIZE[1], q.z * SIZE[2]))
            up = Vector((d.x * 0.9 + 0.12 * math.sin(i * 5), 0.85, d.z * 0.5 - 0.25)).normalized()
            strand(p, [c + q * 0.93, c + q * 1.06 + up * long * 0.25, c + q * 1.08 + up * long * 0.65, c + q * 1.06 + up * long + Vector((0, 0, -0.05))], 0.1, 0.075, rings=7, root=0.95, tip=0.1)
    fringe(p, [(-0.4, 0.09), (0.4, 0.09), (-0.32, 0.22), (0.32, 0.22), (-0.16, 0.25), (0.17, 0.25), (0.0, 0.245)], 0, 0.085, 0)
    return finish(p)


def puffs(p, n, out, r, front):
    for i in range(n):
        y = 1 - (i + 0.5) / n * 1.5
        a = i * 2.39996
        d = Vector((math.cos(a) * math.sqrt(max(0, 1 - y * y)), y, math.sin(a) * math.sqrt(max(0, 1 - y * y))))
        if d.z > 0.35 and d.y < front:
            continue
        p.ball(Vector(HEAD) + Vector((d.x * SIZE[0], d.y * SIZE[1], d.z * SIZE[2])) * out, r + 0.02 * rnd.random(), 'hair', 2, (12, 8))


def hair_curly():
    p = Part('hair_curly')
    cap(p, 1.07)
    puffs(p, 84, 1.13, 0.098, 0.45)
    return melt(p, [face_cut(0.4, 0.2)], faces=3400, smooth=1, voxel=0.019)


def hair_afro():
    p = Part('hair_afro')
    p.ball((0, HEAD[1] + 0.09, -0.06), (0.63, 0.57, 0.55), 'hair', 2.1, (30, 20))
    for i in range(150):
        y = 1 - (i + 0.5) / 150 * 1.7
        a = i * 2.39996
        k = math.sqrt(max(0, 1 - y * y))
        p.ball((math.cos(a) * k * 0.62, HEAD[1] + 0.09 + y * 0.56, -0.06 + math.sin(a) * k * 0.54), 0.062, 'hair', 2, (10, 6))
    return melt(p, [face_cut(0.41, 0.225, -0.75)], faces=3600, smooth=1, voxel=0.021)


def hair_braids():
    p = Part('hair_braids')
    for s in (1, -1):
        parted(p, s, (s * 0.46, 1.5, 0.0))
        for i in range(7):
            at = Vector((s * (0.475 - i * 0.014), 1.45 - i * 0.082, 0.01 + i * 0.024))
            k = 1 - i * 0.045
            for side in (1, -1):
                q = Matrix.Rotation(side * 0.6, 3, 'Z').to_quaternion()
                p.ball(at + Vector((side * 0.034 * k, 0.02 if side > 0 else -0.02, 0.012 * side)), (0.05 * k, 0.076 * k, 0.062 * k), 'hair', 2, (12, 8), q)
        end = Vector((s * 0.375, 0.875, 0.178))
        band(p, end + Vector((0, 0.01, 0)), (0, 1, 0), 0.042, 0.024)
        for x, z in ((0, 0.02), (0.035, -0.01), (-0.035, -0.01)):
            strand(p, [end + Vector((x * 0.3, 0.02, z * 0.3)), end + Vector((x, -0.06, z)), end + Vector((x * 0.8, -0.15, z))], 0.04, 0.035, rings=6)
    fringe(p, [(-0.36, 0.12), (0.36, 0.12), (-0.24, 0.2), (0.24, 0.2), (-0.11, 0.26), (0.11, 0.26)], 0, 0.075, 0)
    return finish(p, [face_cut(0.43, 0.29), below(1.46)])


def shirt():
    p = Part('top_shirt')
    p.up(TORSO, 'top')
    p.up([(0.4, 0.262, 0.2), (0.405, 0.29, 0.226), (0.45, 0.292, 0.228), (0.455, 0.27, 0.21)], 'top')
    sleeves(p, 'top', 0.38, 0.016)
    p.arms([(0.355, 0.07, 0.07), (0.36, 0.096, 0.094), (0.4, 0.096, 0.094), (0.405, 0.06, 0.06)], 'trim')
    line = [(0.43, 0.23), (0.6, 0.226), (0.75, 0.218), (0.9, 0.204), (1.05, 0.184), (1.14, 0.155)]
    p.faces([[(-0.032, y, z - 0.02), (-0.032, y, z + 0.004), (0.032, y, z + 0.004), (0.032, y, z - 0.02)] for y, z in line], 'trim')
    for y, z in ((0.52, 0.236), (0.66, 0.231), (0.8, 0.221), (0.94, 0.205), (1.07, 0.186)):
        p.ball((0, y, z), (0.017, 0.017, 0.009), 'white', seg=(10, 5))
    for s in (1, -1):
        # the two points of the collar
        p.faces([[(s * 0.012, 1.17, 0.135), (s * 0.13, 1.2, 0.07), (s * 0.15, 1.185, 0.085), (s * 0.02, 1.15, 0.158)], [(s * 0.05, 1.085, 0.188), (s * 0.125, 1.125, 0.155), (s * 0.13, 1.115, 0.166), (s * 0.055, 1.072, 0.202)]], 'trim')
    p.tube([(math.cos(a) * 0.14, 1.195, math.sin(a) * 0.125) for a in [math.pi / 2 + 0.35 + i / 14 * (TAU - 0.7) for i in range(15)]], 0.027, 'trim', 8)
    p.box((0.13, 0.93, 0.186), (0.1, 0.1, 0.02), 'trim', 0.008, Matrix.Rotation(0.25, 3, 'Y').to_quaternion())
    return p.object()


def jumper():
    p = Part('top_jumper')
    p.up(wider(0.026), 'top')
    ribs = 40
    for (y0, y1, r) in ((0.4, 0.475, 0.042),):
        p.faces([[(q.x * (0.272 + r + (0.008 if k % 2 else 0)), y, q.z * (0.212 + r + (0.008 if k % 2 else 0))) for k in range(ribs) for q in [power((math.cos(k / ribs * TAU), 0, math.sin(k / ribs * TAU)), 2.4)]] for y in (y0, y0 + 0.008, y1 - 0.008, y1)], 'trim')
    sleeves(p, 'top', 0.66, 0.024)
    p.arms([(0.64, 0.07, 0.07), (0.65, 0.092, 0.09), (0.7, 0.088, 0.086), (0.71, 0.06, 0.06)], 'trim')
    p.tube([(math.cos(a / 20 * TAU) * 0.14, 1.205, math.sin(a / 20 * TAU) * 0.128) for a in range(20)], 0.04, 'trim', 8, loop=True)
    # a row of diamonds between two lines
    for y in (0.625, 0.825):
        p.up([(y, 0.28, 0.215), (y + 0.003, 0.311, 0.251), (y + 0.02, 0.31, 0.25), (y + 0.023, 0.28, 0.215)], 'white', 28)
    for k in range(13):
        a = math.pi / 2 + k / 13 * TAU
        q = power((math.cos(a), 0, math.sin(a)), 2.4)
        t = Vector((0, 0, 1)).rotation_difference(Vector((q.x / 0.29 ** 1.4, 0, q.z / 0.23 ** 1.4)).normalized())
        p.box((q.x * 0.301, 0.735, q.z * 0.244), (0.062, 0.062, 0.014), 'trim' if k % 2 else 'white', 0.004, t @ Matrix.Rotation(math.pi / 4, 3, 'Z').to_quaternion())
    return p.object()


def football():
    p = Part('top_football')
    p.up(TORSO, 'top')
    sleeves(p, 'top', 0.37, 0.018)
    p.arms([(0.345, 0.07, 0.07), (0.35, 0.098, 0.096), (0.385, 0.098, 0.096), (0.39, 0.06, 0.06)], 'trim')
    p.tube([(math.cos(a / 18 * TAU) * 0.136, 1.195 - (0.05 * max(0, math.sin(a / 18 * TAU)) ** 6), math.sin(a / 18 * TAU) * 0.124 + 0.03 * max(0, math.sin(a / 18 * TAU)) ** 6) for a in range(18)], 0.022, 'trim', 7, loop=True)
    for s in (1, -1):
        p.tube([(s * 0.283, 0.43, 0), (s * 0.288, 0.6, 0), (s * 0.276, 0.78, 0), (s * 0.262, 0.94, 0)], 0.021, 'trim', 6)
    # number 7 on the chest and on the back
    for s, z in ((1, 0.21), (-1, -0.21)):
        p.tube([(-s * 0.075, 0.95, z * 0.98), (s * 0.075, 0.95, z * 0.98), (s * 0.05, 0.86, z * 1.02), (s * 0.005, 0.72, z * 1.05)], [0.02, 0.022, 0.02, 0.02], 'white', 6)
    p.up([(0.415, 0.262, 0.2), (0.42, 0.289, 0.224), (0.445, 0.289, 0.224), (0.45, 0.262, 0.2)], 'trim')
    return p.object()


def jeans():
    p = Part('bottom_jeans')
    p.up(HIPS, 'bottom')
    trouser_legs(p, 0.15, 0.004)
    for s in (1, -1):
        x = s * (LEG - 0.006)
        p.up([(0.138, 0.1, 0.104), (0.14, 0.128, 0.132), (0.192, 0.126, 0.13), (0.196, 0.1, 0.104)], 'hem', 14, 2.2, x=x)
        p.box((s * 0.12, 0.5, -0.205), (0.11, 0.1, 0.02), 'hem', 0.008)
    # a patch on one knee
    p.box((LEG, 0.31, 0.118), (0.085, 0.085, 0.016), 'hem', 0.006)
    return p.object()


def leggings():
    p = Part('bottom_leggings')
    p.up([(y, rx - 0.012, rz - 0.012) for y, rx, rz in HIPS], 'bottom')
    for s in (1, -1):
        x = s * LEG
        p.up([(0.5, 0.1, 0.105, x, 0), (0.4, 0.1, 0.104, x, 0), (0.3, 0.092, 0.095, x, 0), (0.2, 0.088, 0.09, x, 0), (0.13, 0.086, 0.088, x, 0), (0.128, 0.05, 0.05, x, 0)], 'bottom', 14, 2.1)
        for i in range(3):
            p.up([(0.15 + i * 0.035, 0.07, 0.07, x, 0), (0.152 + i * 0.035, 0.093, 0.095, x, 0), (0.163 + i * 0.035, 0.093, 0.095, x, 0), (0.165 + i * 0.035, 0.07, 0.07, x, 0)], 'hem', 14, 2.1)
    return p.object()


def sole(p, x, slot, k=0.0, high=0.05):
    p.up([(0.002, 0.098 + k, 0.165 + k, x, 0.055), (0.02, 0.108 + k, 0.176 + k, x, 0.055), (high, 0.104 + k, 0.172 + k, x, 0.055), (high + 0.002, 0.06, 0.1, x, 0.05)], slot, 18, 2.6)


def boots():
    p = Part('shoes_boots')
    for s in (1, -1):
        x = s * (LEG + 0.008)
        sole(p, x, 'ink', 0.003)
        p.up([(0.05, 0.1, 0.168, x, 0.055), (0.09, 0.1, 0.165, x, 0.052), (0.125, 0.096, 0.13, x, 0.026), (0.16, 0.093, 0.102, x, 0.002), (0.24, 0.096, 0.1, x, -0.004), (0.245, 0.06, 0.06, x, -0.004)], 'shoes', 18, 2.4)
        p.up([(0.215, 0.08, 0.08, x, -0.004), (0.217, 0.106, 0.11, x, -0.004), (0.262, 0.108, 0.112, x, -0.004), (0.264, 0.08, 0.08, x, -0.004)], 'shoesTrim', 18, 2.3)
        for i in range(3):
            y, z = 0.125 + i * 0.03, 0.15 - i * 0.032
            p.tube([(x - 0.045, y, z - 0.004), (x, y + 0.01, z + 0.002), (x + 0.045, y, z - 0.004)], 0.0085, 'white', 6)
    return p.object()


def wellies():
    p = Part('shoes_wellies')
    for s in (1, -1):
        x = s * (LEG + 0.008)
        sole(p, x, 'shoesTrim', 0.004, 0.036)
        p.up([(0.036, 0.102, 0.168, x, 0.055), (0.08, 0.104, 0.17, x, 0.052), (0.12, 0.099, 0.135, x, 0.026), (0.155, 0.096, 0.106, x, 0.002), (0.22, 0.1, 0.106, x, -0.004), (0.272, 0.108, 0.113, x, -0.004), (0.274, 0.08, 0.08, x, -0.004)], 'shoes', 18, 2.3)
        p.tube([(x + math.cos(i / 16 * TAU) * 0.106, 0.272, math.sin(i / 16 * TAU) * 0.111 - 0.004) for i in range(16)], 0.013, 'shoesTrim', 6, loop=True)
        p.box((x, 0.235, 0.105), (0.06, 0.035, 0.014), 'shoesTrim', 0.005)
    return p.object()


def sandals():
    p = Part('shoes_sandals')
    for s in (1, -1):
        x = s * (LEG + 0.008)
        sole(p, x, 'brown', 0.0, 0.032)
        p.up([(0.03, 0.07, 0.13, x, 0.045), (0.05, 0.078, 0.14, x, 0.045), (0.085, 0.072, 0.115, x, 0.025), (0.12, 0.07, 0.08, x, 0.0), (0.16, 0.072, 0.072, x, 0.0)], 'skin', 16, 2.2)
        for i in range(4):
            p.ball((x - 0.05 + i * 0.033, 0.052, 0.185 - 0.012 * abs(i - 1.3)), (0.018, 0.02, 0.024), 'skin', seg=(8, 6))
        for z, h, w in ((0.125, 0.082, 0.086), (0.045, 0.118, 0.082)):
            p.tube([(x + math.cos(a) * w, 0.03 + math.sin(a) * (h - 0.018), z) for a in [i / 10 * math.pi for i in range(11)]], 0.019, 'shoes', 7)
        p.tube([(x + math.cos(a) * 0.08, 0.125, math.sin(a) * 0.082) for a in [i / 14 * TAU for i in range(14)]], 0.013, 'shoes', 6, loop=True)
        p.ball((x + s * 0.082, 0.127, 0.02), (0.012, 0.018, 0.018), 'metal', seg=(8, 5))
    return p.object()


def slippers():
    p = Part('shoes_slippers')
    for s in (1, -1):
        x = s * (LEG + 0.012)
        sole(p, x, 'white', 0.004, 0.03)
        p.ball((x, 0.075, 0.075), (0.112, 0.075, 0.155), 'shoes', 2.3, (18, 12))
        p.tube([(x + math.cos(i / 16 * TAU) * 0.088, 0.13, math.sin(i / 16 * TAU) * 0.092 - 0.012) for i in range(16)], 0.028, 'white', 8, loop=True)
        for k in (1, -1):
            q = Matrix.Rotation(-k * 0.35, 3, 'Z').to_quaternion() @ Matrix.Rotation(-0.25, 3, 'X').to_quaternion()
            p.ball(Vector((x + k * 0.05, 0.185, 0.158)), (0.026, 0.072, 0.017), 'shoes', 2, (10, 8), q)
            p.ball(Vector((x + k * 0.05, 0.185, 0.158)) + q @ Vector((0, 0, 0.01)), (0.014, 0.052, 0.012), 'shoesTrim', 2, (8, 6), q)
            p.ball((x + k * 0.042, 0.1, 0.202), (0.012, 0.015, 0.009), 'ink', seg=(8, 6))
        p.ball((x, 0.078, 0.228), (0.016, 0.012, 0.01), 'tongue', seg=(8, 6))
    return p.object()


# ---- Hats and other things ----
def dome(p, k, slot, low, rings=9, lift=0.012):
    rows = []
    for i in range(rings):
        y = low + (0.995 - low) * math.sin(i / (rings - 1) * math.pi / 2)
        r = max(0.02, 1 - abs(y) ** ROUND) ** (1 / ROUND)
        rows.append((HEAD[1] + lift + y * SIZE[1] * k, SIZE[0] * k * r, SIZE[2] * k * r))
    p.up(rows, slot, 28, ROUND, z=-0.012)


def hat_cap():
    p = Part('hat_cap')
    dome(p, 1.115, 'hat', 0.36)
    rings = []
    for y, out in ((0, 0), (0.0, 0.1), (-0.012, 0.2), (-0.035, 0.27)):
        ring = []
        for k in range(15):
            a = math.pi * (0.2 + 0.6 * k / 14)
            f = math.sin((k / 14) * math.pi) ** 0.55
            ring.append((math.cos(a) * (0.5 + out * 0.1), 1.815 + y - 0.02 * abs(math.cos(a)), math.sin(a) * 0.455 - 0.012 + out * f))
        rings.append(ring + [(x, y2 - 0.03, z) for x, y2, z in ring[::-1]])
    p.faces(rings, 'hatTrim')
    p.ball((0, 2.13, -0.012), (0.04, 0.025, 0.04), 'hatTrim', seg=(12, 6))
    return p.object()


def hat_beanie():
    p = Part('hat_beanie')
    dome(p, 1.17, 'hat', 0.25, lift=0.03)
    p.up([(1.72, 0.5, 0.455), (1.73, 0.55, 0.505), (1.78, 0.562, 0.516), (1.83, 0.555, 0.508), (1.845, 0.5, 0.455)], 'hatTrim', 28, ROUND, z=-0.012)
    p.ball((0, 2.22, -0.012), 0.105, 'white', seg=(14, 9))
    return p.object()


def hat_scarf():
    p = Part('hat_scarf')
    p.ball((0, HEAD[1] + 0.005, -0.012), scaled(1.09), 'hat', ROUND, (28, 20))
    p.ball((0, 1.2, 0.0), (0.33, 0.14, 0.27), 'hat', 2, (24, 12))
    p.ball((0, 1.06, -0.1), (0.29, 0.17, 0.2), 'hat', 2, (24, 12))
    ob = melt(p, [face_cut(0.36, 0.26, -0.365, 2.2)], faces=1800)
    return ob


def hat_bow():
    p = Part('hat_bow')
    at = Vector((0.31, 2.075, 0.25))
    q = Matrix.Rotation(-0.5, 3, 'Z').to_quaternion() @ Matrix.Rotation(-0.35, 3, 'X').to_quaternion()
    for s in (1, -1):
        p.ball(at + q @ Vector((s * 0.105, 0, 0)), (0.105, 0.085, 0.045), 'hat', 2.6, (14, 8), q @ Matrix.Rotation(s * 0.2, 3, 'Z').to_quaternion())
    p.ball(at, (0.045, 0.05, 0.055), 'hatTrim', 2.4, (12, 8), q)
    return p.object()


def rim(p, s, r, thick, slot, lens=None):
    at, q = on_head(s * 0.17, -0.035, 1.0) + Vector((0, 0, 0.05)), Matrix.Rotation(s * 0.22, 3, 'Y').to_quaternion()
    p.tube([tuple(at + q @ Vector((math.cos(i / 20 * TAU) * r, math.sin(i / 20 * TAU) * r * 0.95, 0))) for i in range(20)], thick, slot, 7, loop=True)
    if lens:
        p.ball(at, (r, r * 0.95, 0.012), lens, 2, (20, 6), q)
    p.tube([tuple(at + q @ Vector((s * r, 0.015, 0))), (s * 0.45, 1.62, 0.25), (s * 0.485, 1.62, 0.02)], thick * 0.8, slot, 6)


def glasses(name, slot, lens=None):
    p = Part(name)
    for s in (1, -1):
        rim(p, s, 0.115, 0.0135, slot, lens)
    p.tube([(-0.06, 1.61, 0.482), (0, 1.622, 0.492), (0.06, 1.61, 0.482)], 0.0125, slot, 6)
    return p.object()


def freckles():
    p = Part('face_freckles')
    for s in (1, -1):
        for x, y in ((0.09, -0.115), (0.14, -0.135), (0.185, -0.15), (0.115, -0.165), (0.21, -0.12)):
            p.ball(on_head(s * x, y), (0.0105, 0.0095, 0.004), 'freckle', turn=facing(s * x, y), seg=(8, 4))
    return p.object()


def backpack():
    p = Part('back_backpack')
    p.box((0, 0.86, -0.3), (0.36, 0.44, 0.2), 'pack', 0.07)
    p.box((0, 0.76, -0.41), (0.25, 0.18, 0.08), 'packTrim', 0.035)
    p.box((0, 1.0, -0.315), (0.375, 0.13, 0.215), 'packTrim', 0.05)
    p.box((0, 0.93, -0.425), (0.05, 0.08, 0.02), 'metal', 0.008)
    p.tube([(-0.05, 1.08, -0.3), (-0.04, 1.13, -0.3), (0.04, 1.13, -0.3), (0.05, 1.08, -0.3)], 0.014, 'packTrim', 6)
    for s in (1, -1):
        p.tube([(s * 0.13, 1.06, -0.2), (s * 0.155, 1.19, -0.1), (s * 0.165, 1.215, 0.03), (s * 0.17, 1.13, 0.17), (s * 0.18, 0.95, 0.205), (s * 0.235, 0.76, 0.12), (s * 0.25, 0.7, -0.05), (s * 0.15, 0.7, -0.22)], 0.027, 'pack', 8)
    return p.object()


# ---- Pieces that are earned or bought (src/lib/wardrobe.js) ----
def hat_straw():
    p = Part('hat_straw')
    dome(p, 1.13, 'straw', 0.36)
    p.up([(1.775, 0.47, 0.43), (1.765, 0.6, 0.56), (1.745, 0.74, 0.7), (1.765, 0.75, 0.71), (1.785, 0.6, 0.56), (1.8, 0.5, 0.46)], 'straw', 30, 2.1, z=-0.012)
    p.up([(1.79, 0.49, 0.45), (1.795, 0.545, 0.5), (1.86, 0.54, 0.494), (1.865, 0.48, 0.44)], 'hat', 30, ROUND, z=-0.012)
    return p.object()


def hat_crown():
    p = Part('hat_crown')
    n = 30
    rings = []
    for r, side in ((1, 0), (0.88, 1)):
        low = [(math.cos(k / n * TAU) * 0.33 * r, 2.03, math.sin(k / n * TAU) * 0.31 * r - 0.01) for k in range(n)]
        high = [(math.cos(k / n * TAU) * 0.37 * r, 2.2 + 0.12 * abs(math.cos(k / n * math.pi * 6)) ** 1.5, math.sin(k / n * TAU) * 0.35 * r - 0.01) for k in range(n)]
        rings += [low, high] if not side else [high, low]
    p.faces(rings + [rings[0]], 'gold', caps=False)
    for k in range(6):
        a = k / 6 * TAU
        p.ball((math.cos(a) * 0.37, 2.34, math.sin(a) * 0.35 - 0.01), 0.034, 'gold', seg=(10, 6))
        b = a + TAU / 12
        p.ball((math.cos(b) * 0.352, 2.125, math.sin(b) * 0.332 - 0.01), 0.036, 'hat', seg=(10, 6))
    p.tube([(math.cos(k / 24 * TAU) * 0.338, 2.04, math.sin(k / 24 * TAU) * 0.318 - 0.01) for k in range(24)], 0.026, 'gold', 7, loop=True)
    return p.object()


def hat_pirate():
    p = Part('hat_pirate')
    dome(p, 1.13, 'ink', 0.36)
    # the brim is turned up in front and at the back
    n = 40
    rows = []
    for out, up in ((0.98, 0.0), (1.12, 0.05), (1.2, 0.2), (1.17, 0.33), (1.12, 0.32), (1.12, 0.16), (1.02, 0.07)):
        ring = []
        for k in range(n):
            a = k / n * TAU
            side = abs(math.cos(a)) ** 3
            ring.append((math.cos(a) * 0.5 * (out + side * 0.24 * (out - 0.98) / 0.2), 1.81 + up * (1 - side * 0.72) * (1.15 if math.sin(a) > 0 else 1), math.sin(a) * 0.46 * out - 0.012))
        rows.append(ring)
    p.faces(rows + [rows[0]], 'ink', caps=False)
    for at in range(3, 4):
        p.tube([(x * 1.0, y, z) for x, y, z in rows[at]], 0.017, 'gold', 6, loop=True)
    z = 0.553
    p.ball((0, 2.03, z), (0.066, 0.06, 0.02), 'white', seg=(14, 8))
    p.box((0, 1.972, z), (0.062, 0.04, 0.026), 'white', 0.008)
    for s in (1, -1):
        p.ball((s * 0.025, 2.025, z + 0.018), (0.017, 0.02, 0.008), 'ink', seg=(8, 5))
        p.tube([(s * 0.085, 1.925, z - 0.006), (-s * 0.085, 1.965, z - 0.006)], 0.0125, 'white', 6)
    return p.object()


def hat_headphones():
    p = Part('hat_headphones')
    p.tube([(math.cos(a) * 0.56, 1.62 + math.sin(a) * 0.56, -0.02) for a in [math.pi * i / 20 for i in range(21)]], 0.034, 'hat', 8)
    for s in (1, -1):
        q = Matrix.Rotation(s * math.pi / 2, 3, 'Y').to_quaternion()
        p.ball((s * 0.54, 1.6, -0.01), (0.14, 0.155, 0.075), 'hat', 2.6, (18, 10), q)
        p.ball((s * 0.492, 1.6, -0.01), (0.12, 0.135, 0.05), 'ink', 2.6, (16, 8), q)
        p.ball((s * 0.605, 1.6, -0.01), (0.07, 0.08, 0.022), 'hatTrim', 2.2, (14, 6), q)
    return p.object()


def hat_flowers():
    p = Part('hat_flowers')
    ring = []
    n = 26
    for k in range(n):
        q = power((math.cos(k / n * TAU), 0, math.sin(k / n * TAU)), ROUND)
        ring.append((q.x * 0.5, 1.87 + 0.04 * q.z, q.z * 0.455 - 0.012))
    p.tube(ring, 0.022, 'leaf', 6, loop=True)
    for i in range(11):
        a = math.pi / 2 + (i - 5) / 11 * TAU
        q = power((math.cos(a), 0, math.sin(a)), ROUND)
        way = Vector((q.x, 0.45, q.z)).normalized()
        at = Vector((q.x * 0.515, 1.88 + 0.04 * q.z, q.z * 0.47 - 0.012))
        t = Vector((0, 0, 1)).rotation_difference(way)
        big = 1.25 if i % 2 else 0.95
        for j in range(5):
            b = j / 5 * TAU
            p.ball(at + t @ Vector((math.cos(b) * 0.05 * big, math.sin(b) * 0.05 * big, 0.012)), (0.036 * big, 0.036 * big, 0.018), 'hat' if i % 2 else 'white', turn=t, seg=(6, 4))
        p.ball(at + t @ Vector((0, 0, 0.028)), 0.026 * big, 'gold', seg=(6, 4))
        p.ball(at + t @ Vector((0.085, -0.04, 0)), (0.045, 0.022, 0.01), 'leaf', turn=t, seg=(8, 4))
    return p.object()


def hat_cat():
    p = Part('hat_cat')
    p.tube([(math.cos(a) * 0.525, 1.63 + math.sin(a) * 0.5, 0.03) for a in [math.pi * (0.06 + 0.88 * i / 20) for i in range(21)]], 0.024, 'ink', 8)
    for s in (1, -1):
        q = Matrix.Rotation(-s * 0.42, 3, 'Z').to_quaternion()
        at = Vector((s * 0.27, 2.03, 0.03))
        for k, (w, d, z, slot) in enumerate(((0.15, 0.06, 0, 'hat'), (0.095, 0.03, 0.045, 'hatTrim'))):
            rings = []
            for y, r in ((0, 1), (0.1, 0.8), (0.2, 0.45), (0.27, 0.12)):
                y = y * (1 if not k else 0.78) + 0.02 * k
                rings.append([tuple(at + q @ Vector((math.cos(b / 12 * TAU) * w * r, y, z + math.sin(b / 12 * TAU) * d * r))) for b in range(12)])
            p.faces(rings, slot)
    return p.object()


def face_hearts():
    p = Part('face_hearts')
    for s in (1, -1):
        at, q = on_head(s * 0.17, -0.04, 1.0) + Vector((0, 0, 0.05)), Matrix.Rotation(s * 0.22, 3, 'Y').to_quaternion()
        def heart(k, z):
            out = []
            for i in range(24):
                a = i / 24 * TAU
                out.append(tuple(at + q @ Vector((0.0083 * k * 16 * math.sin(a) ** 3, 0.0083 * k * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) + 0.012, z))))
            return out
        p.faces([heart(1.02, -0.014), heart(1.12, -0.004), heart(1.12, 0.01), heart(0.94, 0.018)], 'hat')
        p.faces([heart(0.86, 0.012), heart(0.84, 0.024), heart(0.6, 0.027)], 'lens')
        p.tube([tuple(at + q @ Vector((s * 0.12, 0.05, 0))), (s * 0.45, 1.64, 0.25), (s * 0.485, 1.62, 0.02)], 0.012, 'hat', 6)
    p.tube([(-0.05, 1.635, 0.484), (0, 1.645, 0.492), (0.05, 1.635, 0.484)], 0.013, 'hat', 6)
    return p.object()


def raincoat():
    p = Part('top_raincoat')
    p.up([(0.3, 0.33, 0.27), (0.305, 0.352, 0.292), (0.34, 0.35, 0.29), (0.5, 0.325, 0.262), (0.7, 0.302, 0.242), (0.9, 0.285, 0.224), (1.05, 0.268, 0.2), (1.13, 0.235, 0.172), (1.19, 0.17, 0.135), (1.205, 0.13, 0.108)], 'top', 24, 2.3)
    p.up([(0.292, 0.33, 0.27), (0.296, 0.36, 0.3), (0.322, 0.36, 0.3), (0.326, 0.33, 0.27)], 'trim', 24, 2.3)
    sleeves(p, 'top', 0.66, 0.024)
    p.arms([(0.645, 0.07, 0.07), (0.65, 0.094, 0.092), (0.685, 0.094, 0.092), (0.69, 0.06, 0.06)], 'trim')
    p.tube([(0, 0.32, 0.292), (0, 0.5, 0.266), (0, 0.7, 0.247), (0, 0.9, 0.229), (0, 1.05, 0.205), (0, 1.14, 0.17)], 0.017, 'trim', 6)
    for y, z in ((0.5, 0.268), (0.68, 0.25), (0.86, 0.234), (1.02, 0.212)):
        p.ball((0.055, y, z), (0.024, 0.024, 0.013), 'metal', seg=(10, 5))
    for s in (1, -1):
        p.box((s * 0.18, 0.56, 0.226), (0.13, 0.045, 0.035), 'trim', 0.012, Matrix.Rotation(s * 0.4, 3, 'Y').to_quaternion())
    p.tube([(math.cos(a) * 0.19, 1.205 - 0.03 * math.sin(a), math.sin(a) * 0.17 - 0.03) for a in [i / 20 * TAU for i in range(20)]], [0.045 if math.sin(i / 20 * TAU) > 0 else 0.068 for i in range(20)], 'top', 10, loop=True)
    p.ball((0, 1.1, -0.235), (0.17, 0.15, 0.085), 'top')
    return p.object()


def back_cape():
    p = Part('back_cape')
    rings = []
    for y, w, z, wave in ((1.2, 0.19, -0.1, 0), (1.12, 0.25, -0.2, 0.004), (0.95, 0.31, -0.265, 0.012), (0.75, 0.36, -0.31, 0.02), (0.52, 0.41, -0.36, 0.03), (0.32, 0.45, -0.41, 0.036)):
        front, behind = [], []
        for k in range(25):
            u = k / 12 - 1
            zz = z + 0.16 * abs(u) ** 2.4 + wave * math.cos(u * 13)
            front.append((u * w, y, zz + 0.012))
            behind.append((u * w, y, zz - 0.012))
        rings.append(behind + front[::-1])
    p.faces(rings, lambda i: 'hatTrim' if i == 4 else 'hat')
    p.tube([(math.cos(a) * 0.185, 1.19, math.sin(a) * 0.155) for a in [i / 20 * TAU for i in range(20)]], 0.036, 'hat', 8, loop=True)
    p.ball((0, 1.18, 0.19), (0.042, 0.042, 0.02), 'gold', seg=(12, 6))
    return p.object()


def back_wings():
    p = Part('back_wings')
    for s in (1, -1):
        for at, r, tilt in (((0.34, 1.12), (0.3, 0.19), 0.62), ((0.27, 0.74), (0.21, 0.145), -0.6)):
            q = Matrix.Rotation(s * -0.42, 3, 'Y').to_quaternion() @ Matrix.Rotation(s * tilt, 3, 'Z').to_quaternion()
            c = Vector((s * at[0], at[1], -0.34))
            p.ball(c, (r[0], r[1], 0.017), 'hat', 2.3, (18, 5), q)
            for side in (1, -1):
                p.ball(c + q @ Vector((s * 0.03, 0, side * 0.012)), (r[0] * 0.66, r[1] * 0.62, 0.012), 'hatTrim', 2.3, (14, 4), q)
                p.ball(c + q @ Vector((s * r[0] * 0.38, 0, side * 0.02)), (r[1] * 0.27, r[1] * 0.27, 0.01), 'white', 2, (8, 4), q)
    p.ball((0, 0.93, -0.25), (0.04, 0.2, 0.045), 'ink', seg=(10, 8))
    return p.object()


def back_guitar():
    p = Part('back_guitar')
    q = Matrix.Rotation(-0.55, 3, 'Z').to_quaternion()
    c = Vector((0.02, 0.82, -0.31))
    def at(x, y, z=0):
        return c + q @ Vector((x, y, z))
    for y, r in ((-0.16, 0.185), (0.07, 0.14)):
        p.ball(at(0, y), (r, r * 0.95, 0.062), 'wood', 2.8, (22, 8), q)
        p.ball(at(0, y, -0.006), (r * 1.05, r, 0.04), 'hat', 2.8, (22, 6), q)
    p.ball(at(0, -0.02, -0.062), (0.052, 0.052, 0.01), 'ink', seg=(14, 5), turn=q)
    p.box(at(0, 0.38, -0.03), (0.055, 0.5, 0.04), 'brown', 0.01, q)
    p.box(at(0, 0.67, -0.03), (0.095, 0.13, 0.04), 'ink', 0.014, q)
    p.box(at(0, -0.23, -0.064), (0.12, 0.03, 0.02), 'brown', 0.006, q)
    for s in (1, -1):
        for y in (0.63, 0.7):
            p.ball(at(s * 0.062, y, -0.03), 0.018, 'metal', seg=(8, 5))
    # the strap goes over the left shoulder and below the right arm
    p.tube([(0.2, 1.02, -0.22), (0.17, 1.2, -0.06), (0.14, 1.19, 0.1), (0.06, 1.02, 0.215), (-0.08, 0.82, 0.235), (-0.22, 0.66, 0.16), (-0.29, 0.6, -0.02), (-0.2, 0.62, -0.22)], 0.025, 'brown', 8)
    return p.object()


def back_balloon():
    p = Part('back_balloon')
    c = Vector((0.42, 2.38, -0.42))
    p.ball(c, (0.23, 0.27, 0.23), 'hat', 2, (22, 16))
    p.ball(c + Vector((-0.09, 0.1, 0.178)), (0.035, 0.055, 0.02), 'white', seg=(10, 6))
    p.up([(2.07, 0.035, 0.035), (2.1, 0.02, 0.02), (2.13, 0.03, 0.03)], 'hat', 10, 2, 0.42, -0.42)
    p.tube([(0.42, 2.08, -0.42), (0.4, 1.8, -0.45), (0.33, 1.5, -0.42), (0.2, 1.2, -0.33), (0.05, 0.95, -0.24)], 0.009, 'white', 5)
    p.ball((0.04, 0.93, -0.235), (0.05, 0.05, 0.03), 'hatTrim', seg=(12, 6))
    return p.object()


NEW = [f() for f in (hat_straw, hat_crown, hat_pirate, hat_headphones, hat_flowers, hat_cat, face_hearts, raincoat, back_cape, back_wings, back_guitar, back_balloon)]


PERSON = [head(), hands(), bare_arms(), bare_legs(), shoes()]
NEW += moods() + [f() for f in (hair_side, hair_wavy, hair_pigtails, hair_topbun, hair_spiky, hair_afro, shirt, jumper, football, jeans, leggings, boots, wellies, sandals, slippers)]
REST = [f() for f in (tee, stripes, hoodie, jacket, dress, trousers, shorts, skirt, dungarees, hair_short, hair_messy, hair_bob, hair_long, hair_ponytail, hair_buns, hair_curly, hair_braids, hat_cap, hat_beanie, hat_scarf, hat_bow, freckles, backpack)]
REST += [glasses('face_glasses', 'frame'), glasses('face_shades', 'frame', 'lens')] + NEW


# ---- Soft shadows: how much of the sky each corner sees ----
def tree(objects):
    verts, polys = [], []
    for o in objects:
        base = len(verts)
        verts += [v.co.copy() for v in o.data.vertices]
        polys += [[base + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(verts, polys)


RAYS = []
for i in range(28):
    z = 1 - (i + 0.5) / 28
    RAYS.append(Vector((math.cos(i * 2.39996) * math.sqrt(1 - z * z), math.sin(i * 2.39996) * math.sqrt(1 - z * z), z)))


def shade(slot, co):
    """The iris is dark at the top; the cheeks fade into the skin (0 is the skin)."""
    at, q, rx, ry = min(FADES[slot], key=lambda f: (f[0] - co).length)
    d = co - at
    d = q.inverted() @ Vector((d.x, d.z, -d.y))
    if slot == 'eye':
        return 0.42 + 0.58 * min(1, max(0, 0.62 - 0.62 * d.y / ry))
    r = min(1, math.hypot(d.x / rx, d.y / ry))
    return 1 - r * r * (3 - 2 * r)


find = {o.name: o for o in PERSON + REST}
torso = find['top_tee']
for ob in PERSON + REST:
    name = ob.name
    around = [ob, find['head'], torso] if not name.startswith(('top', 'hat', 'back')) else [ob, find['head']]
    if name == 'legs' or name.startswith('shoes'):
        around = [ob, find['bottom_shorts']]
    bvh = tree(around)
    layer = ob.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    slot_of = {i: ob.data.materials[p.material_index].name for p in ob.data.polygons for i in p.vertices}
    drawn = name == 'head' or name.startswith(('mood', 'face_freckles'))
    for v in ob.data.vertices:
        slot = slot_of.get(v.index, '')
        if slot in ('eye', 'blush') and drawn:
            k = shade(slot, v.co)
            layer.data[v.index].color = (k, k, k, 1)
            continue
        if drawn and slot != 'skin':
            layer.data[v.index].color = (1, 1, 1, 1)
            continue
        q = Vector((0, 0, 1)).rotation_difference(v.normal)
        hit = sum(1 for r in RAYS if (h := bvh.ray_cast(v.co + v.normal * 0.012, q @ r, 0.5))[0] is not None and h[3] > 0.004)
        k = 1 - 0.62 * (hit / len(RAYS)) ** 1.15
        layer.data[v.index].color = (k, k, k, 1)
    ob.data.color_attributes.active_color = layer
    ob.data.color_attributes.render_color_index = 0
    print(name, len(ob.data.vertices), sum(len(p.vertices) - 2 for p in ob.data.polygons))

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_vertex_color='NAME', export_vertex_color_name='Color', export_all_vertex_colors=False, export_texcoords=False, export_animations=False)
