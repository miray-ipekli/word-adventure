# Builds the parts of the explorer's own character (head, hair, clothes, hats ...).
#   blender -b --factory-startup --python scripts/blender-hero.py -- public/models/hero.glb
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
    return ob


def on_head(x, y, out=1.0):
    """The point of the face at x, y (from the middle of the head)."""
    k = max(0, 1 - abs(x / SIZE[0]) ** ROUND - abs(y / SIZE[1]) ** ROUND) ** (1 / ROUND)
    return Vector((HEAD[0] + x * out, HEAD[1] + y * out, HEAD[2] + SIZE[2] * k * out))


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
    p.up([(1.1, 0.12, 0.11), (1.3, 0.12, 0.11)], 'skin', 12)
    for s in (1, -1):
        p.ball((s * 0.475, 1.58, -0.01), (0.055, 0.085, 0.06), 'skin', seg=(12, 8))
        at, q = on_head(s * 0.165, -0.035), facing(s * 0.165, -0.035)
        p.ball(at, (0.068, 0.1, 0.022), 'ink', turn=q, seg=(16, 10))
        p.ball(at + q @ Vector((0, -0.02, 0.012)), (0.048, 0.06, 0.016), 'eye', turn=q, seg=(14, 8))
        p.ball(at + q @ Vector((0.017, 0.036, 0.02)), (0.021, 0.026, 0.009), 'white', turn=q, seg=(10, 6))
        p.ball(at + q @ Vector((-0.016, -0.036, 0.024)), (0.009, 0.01, 0.006), 'white', turn=q, seg=(8, 6))
        p.ball(on_head(s * 0.27, -0.165), (0.05, 0.032, 0.01), 'blush', turn=facing(s * 0.27, -0.165), seg=(14, 6))
        p.tube([on_head(s * (0.10 + 0.045 * i), 0.1 + 0.022 * math.sin(i / 3 * math.pi), 1.012) for i in range(4)], [0.008, 0.015, 0.015, 0.008], 'brow', 6)
    p.ball(on_head(0, -0.11), (0.032, 0.026, 0.03), 'skin', seg=(12, 8))
    p.tube([on_head(-0.07 + 0.02 * i, -0.185 - 0.03 * math.sin(i / 7 * math.pi), 1.004) for i in range(8)], [0.006] + [0.0115] * 6 + [0.006], 'mouth', 6)
    return p.object()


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
def cap(p, k=1.09, back=0.0):
    p.ball((0, HEAD[1] + 0.012, HEAD[2] - 0.012 - back), scaled(k), 'hair', ROUND, (28, 20))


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


def lock(p, points, r):
    n = len(points)
    p.tube(points, [r * (0.55 + 0.45 * math.sin((i + 0.6) / n * math.pi)) if i < n - 1 else r * 0.12 for i in range(n)], 'hair', 10)


def fringe(p, side=1, n=5, low=0.13, w=0.3, r=0.085):
    for i in range(n):
        x = w * (i / (n - 1) * 2 - 1)
        a = on_head(x * 0.45 + side * 0.1, 0.36, 1.05)
        b = on_head(x * 0.85 + side * 0.03, 0.25, 1.07)
        c = on_head(x - side * 0.05, low + 0.03 * abs(i - n / 2), 1.055)
        lock(p, [a, (a + b) / 2 + Vector((0, 0.02, 0.02)), b, (b + c) / 2 + Vector((0, 0, 0.012)), c], r)


def hair_short():
    p = Part('hair_short')
    cap(p)
    fringe(p, 1, 5, 0.17, 0.27)
    return melt(p, [face_cut(0.41, 0.2), below(1.47)])


def hair_messy():
    p = Part('hair_messy')
    cap(p, 1.08)
    fringe(p, -1, 5, 0.15, 0.3, 0.09)
    for i in range(26):
        a, h = i * 2.4, 0.12 + 0.88 * ((i * 0.618) % 1)
        d = Vector((math.cos(a) * math.sqrt(1 - h * h * 0.96), h, math.sin(a) * math.sqrt(1 - h * h * 0.96)))
        if d.z > 0.45 and d.y < 0.72:
            continue
        q = Vector((d.x * SIZE[0], d.y * SIZE[1], d.z * SIZE[2]))
        side = Vector((d.z, 0.35, -d.x)) * 0.12
        c = Vector(HEAD)
        lock(p, [c + q * 0.95 - side, c + q * 1.13, c + q * 1.24 + side * 0.7, c + q * 1.3 + side * 1.6], 0.1)
    return melt(p, [face_cut(0.413, 0.193), below(1.433)], faces=1900, smooth=4, voxel=0.023)


def hair_bob():
    p = Part('hair_bob')
    cap(p, 1.1)
    for i in range(17):
        a = math.pi * (0.86 + 1.28 * i / 16)
        d = Vector((math.cos(a) * 0.5, 0, math.sin(a) * 0.46))
        lock(p, [Vector((d.x * 0.9, 1.75, d.z * 0.9)), Vector((d.x, 1.55, d.z)), Vector((d.x * 1.04, 1.38, d.z * 1.04)), Vector((d.x * 0.95, 1.27, d.z * 0.95)), Vector((d.x * 0.8, 1.22, d.z * 0.8))], 0.1)
    fringe(p, 0, 6, 0.12, 0.31, 0.08)
    return melt(p, [face_cut(0.385, 0.19, -0.7), below(1.225)], faces=1700)


def hair_long():
    p = Part('hair_long')
    cap(p, 1.1)
    for i in range(15):
        a = math.pi * (0.95 + 1.1 * i / 14)
        d = Vector((math.cos(a) * 0.5, 0, math.sin(a) * 0.45))
        end = 0.78 + 0.05 * math.cos(i * 2.2)
        lock(p, [Vector((d.x * 0.9, 1.75, d.z * 0.9)), Vector((d.x, 1.5, d.z)), Vector((d.x * 0.84, 1.25, d.z * 0.9 - 0.02)), Vector((d.x * 0.7, 1.05, d.z * 0.74 - 0.05)), Vector((d.x * 0.56, end + 0.05, d.z * 0.68 - 0.06))], 0.1)
    for s in (1, -1):
        for i in range(3):
            x = 0.07 + i * 0.1
            lock(p, [on_head(s * 0.02, 0.38, 1.05), on_head(s * x, 0.3, 1.08), on_head(s * (x + 0.1), 0.2, 1.08), on_head(s * min(0.4, x + 0.2), 0.04, 1.06)], 0.09)
    return melt(p, [face_cut(0.375, 0.21, -0.75)], faces=2000)


def hair_ponytail():
    p = Part('hair_ponytail')
    cap(p, 1.075)
    fringe(p, 1, 4, 0.18, 0.25, 0.08)
    lock(p, [(0, 1.86, -0.4), (0, 1.93, -0.56), (0.01, 1.86, -0.72), (0.02, 1.66, -0.79), (0.0, 1.42, -0.74), (-0.03, 1.2, -0.63)], 0.17)
    ob = melt(p, [face_cut(0.41, 0.21), below(1.44, -0.52)], faces=1700)
    return with_band(ob, [((0, 1.885, -0.475), (0, 0.35, -1), 0.085)])


def with_band(ob, bands):
    p = Part('bands')
    p.slot('trim')
    for at, way, r in bands:
        q = Vector((0, 0, 1)).rotation_difference(Vector(way).normalized())
        p.tube([tuple(Vector(at) + q @ Vector((math.cos(i / 14 * TAU) * r, math.sin(i / 14 * TAU) * r, 0))) for i in range(14)], 0.034, 'trim', 8, loop=True)
    o = p.object()
    name = ob.name
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.join()
    ob.name = name
    return ob


def hair_buns():
    p = Part('hair_buns')
    cap(p, 1.075)
    fringe(p, 0, 6, 0.14, 0.3, 0.075)
    for s in (1, -1):
        p.ball((s * 0.34, 2.08, -0.06), (0.17, 0.165, 0.16), 'hair', 2)
        lock(p, [on_head(s * 0.38, 0.2, 1.05), on_head(s * 0.43, 0.02, 1.07), on_head(s * 0.435, -0.12, 1.06)], 0.06)
    ob = melt(p, [face_cut(0.405, 0.2), below(1.46)], faces=1800)
    return with_band(ob, [((s * 0.285, 1.975, -0.045), (s * 0.5, 1, 0), 0.105) for s in (1, -1)])


def hair_curly():
    p = Part('hair_curly')
    cap(p, 1.07)
    n = 74
    for i in range(n):
        y = 1 - (i + 0.5) / n * 1.45
        a = i * 2.39996
        d = Vector((math.cos(a) * math.sqrt(max(0, 1 - y * y)), y, math.sin(a) * math.sqrt(max(0, 1 - y * y))))
        if d.z > 0.35 and d.y < 0.45:
            continue
        p.ball(Vector(HEAD) + Vector((d.x * SIZE[0], d.y * SIZE[1], d.z * SIZE[2])) * 1.12, 0.115 + 0.02 * rnd.random(), 'hair', 2, (12, 8))
    return melt(p, [face_cut(0.4, 0.2)], faces=2600, smooth=2)


def hair_braids():
    p = Part('hair_braids')
    cap(p, 1.075)
    for s in (1, -1):
        lock(p, [on_head(s * 0.01, 0.4, 1.04), on_head(s * 0.16, 0.31, 1.07), on_head(s * 0.31, 0.18, 1.07), on_head(s * 0.42, 0.0, 1.05)], 0.1)
        for i in range(5):
            p.ball((s * (0.46 - i * 0.02), 1.42 - i * 0.115, 0.03 + i * 0.03), (0.09 - i * 0.004, 0.078, 0.085 - i * 0.004), 'hair', 2, (14, 8))
        p.ball((s * 0.375, 0.79, 0.17), (0.05, 0.075, 0.05), 'hair', 2, (12, 8))
    ob = melt(p, [face_cut(0.4, 0.215)], faces=2000, voxel=0.018, smooth=2)
    return with_band(ob, [((s * 0.38, 0.875, 0.158), (0, 1, 0), 0.052) for s in (1, -1)])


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
    at = Vector((0.27, 2.0, 0.2))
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
        low = [(math.cos(k / n * TAU) * 0.33 * r, 1.99, math.sin(k / n * TAU) * 0.31 * r - 0.01) for k in range(n)]
        high = [(math.cos(k / n * TAU) * 0.37 * r, 2.16 + 0.12 * abs(math.cos(k / n * math.pi * 6)) ** 1.5, math.sin(k / n * TAU) * 0.35 * r - 0.01) for k in range(n)]
        rings += [low, high] if not side else [high, low]
    p.faces(rings + [rings[0]], 'gold', caps=False)
    for k in range(6):
        a = k / 6 * TAU
        p.ball((math.cos(a) * 0.37, 2.3, math.sin(a) * 0.35 - 0.01), 0.034, 'gold', seg=(10, 6))
        b = a + TAU / 12
        p.ball((math.cos(b) * 0.352, 2.085, math.sin(b) * 0.332 - 0.01), 0.036, 'hat', seg=(10, 6))
    p.tube([(math.cos(k / 24 * TAU) * 0.338, 2.0, math.sin(k / 24 * TAU) * 0.318 - 0.01) for k in range(24)], 0.026, 'gold', 7, loop=True)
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
find = {o.name: o for o in PERSON + REST}
torso = find['top_tee']
for ob in PERSON + REST:
    name = ob.name
    around = [ob, find['head'], torso] if not name.startswith(('top', 'hat', 'back')) else [ob, find['head']]
    if name in ('legs', 'shoes'):
        around = [ob, find['bottom_shorts']]
    bvh = tree(around)
    layer = ob.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    flat = {i for p in ob.data.polygons if ob.data.materials[p.material_index].name in ('white', 'eye', 'ink', 'blush', 'mouth', 'freckle') and name in ('head', 'face_freckles') for i in p.vertices}
    for v in ob.data.vertices:
        if v.index in flat:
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
