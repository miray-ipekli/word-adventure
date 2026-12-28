# Builds the models made for this island: Pip's shipwreck, the palm and the rock arch in the sea.
#   blender -b --factory-startup --python scripts/blender-models.py -- public/models/own.glb [preview.png]
# Every model is one mesh with painted vertices. Blender works out how much light reaches each corner
# (ambient occlusion) and that is multiplied into the paint, so the soft shadows cost nothing in the game.
import math
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(7)


def rgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x < 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]


class Model:
    def __init__(self, name):
        self.name, self.bm = name, bmesh.new()
        self.paint = self.bm.loops.layers.float_color.new('Color')

    def color(self, faces, color, shade=0.0):
        for f in faces:
            k = 1 + (rnd.random() - 0.5) * shade
            for loop in f.loops:
                loop[self.paint] = [min(1, c * k) for c in rgb(color)[:3]] + [1]

    def face(self, points, color, shade=0.0):
        f = self.bm.faces.new([self.bm.verts.new(p) for p in points])
        self.color([f], color, shade)

    # A plank between rows of points: each row is (left, right); `thick` goes along `out`.
    def strip(self, rows, out, thick, color, shade=0.12):
        k = 1 + (rnd.random() - 0.5) * shade * 2
        top = [[self.bm.verts.new(p) for p in r] for r in rows]
        low = [[self.bm.verts.new(Vector(p) - Vector(o) * thick) for p in r] for r, o in zip(rows, out)]
        faces = []
        for i in range(len(rows) - 1):
            faces.append((top[i][0], top[i][1], top[i + 1][1], top[i + 1][0]))
            faces.append((low[i][0], low[i + 1][0], low[i + 1][1], low[i][1]))
            for a in (0, 1):
                faces.append((top[i][a], top[i + 1][a], low[i + 1][a], low[i][a]))
        for i in (0, -1):
            faces.append((top[i][0], top[i][1], low[i][1], low[i][0]))
        made = [self.bm.faces.new(f) for f in faces]
        c = rgb(color)
        for f in made:
            for loop in f.loops:
                loop[self.paint] = [min(1, x * k) for x in c[:3]] + [1]

    # A bent round bar through `points` with a radius for each.
    def tube(self, points, radii, color, sides=7, shade=0.0, other=None):
        rings = []
        for i, p in enumerate(points):
            p = Vector(p)
            ahead = (Vector(points[min(i + 1, len(points) - 1)]) - Vector(points[max(i - 1, 0)])).normalized()
            q = Vector((0, 0, 1)).rotation_difference(ahead)
            rings.append([self.bm.verts.new(p + q @ Vector((math.cos(a) * radii[i], math.sin(a) * radii[i], 0))) for a in [k / sides * math.tau for k in range(sides)]])
        for i in range(len(rings) - 1):
            fs = [self.bm.faces.new((rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k])) for k in range(sides)]
            self.color(fs, other if other and i % 2 else color, shade)
        self.color([self.bm.faces.new(rings[-1]), self.bm.faces.new(rings[0][::-1])], color)

    def rock(self, at, size, color, top=None):
        r = bmesh.ops.create_icosphere(self.bm, subdivisions=2, radius=1)
        for v in r['verts']:
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) * (1 + (rnd.random() - 0.5) * 0.22) + Vector(at)
        faces = {f for v in r['verts'] for f in v.link_faces}
        for f in faces:
            f.normal_update()
            self.color([f], top if top and f.normal.z > 0.72 else color, 0.14)

    def done(self, double=False):
        if not double:
            bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        o = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(o)
        m = bpy.data.materials.new(self.name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value = 0.85
        paint = m.node_tree.nodes.new('ShaderNodeVertexColor')
        paint.layer_name = 'Color'
        m.node_tree.links.new(paint.outputs['Color'], b.inputs['Base Color'])
        m.use_backface_culling = not double
        mesh.materials.append(m)
        return o


# ---- The ship Pip came with: the front half, run aground, with a broken mast ----
def wreck():
    m = Model('wreck')
    wood, dark, light = 0x9A6236, 0x6E4426, 0xB9824C

    def hull(t, s, side):
        w = 0.66 * (1 - (1 - t) ** 2.4)
        low, high = 0.42 * (1 - t) ** 2, 0.86 + 0.34 * (1 - t) ** 2
        a = s * math.pi / 2
        return Vector((side * w * math.sin(a) ** 0.75, -1.5 + t * 2.7, low + (high - low) * (1 - math.cos(a) ** 1.25)))

    rows = 7
    for side in (-1, 1):
        for k in range(rows):
            end = 1 - rnd.random() * 0.3
            parts = [(0, end)] if not (side == 1 and k in (3, 4)) else [(0, 0.34 + k * 0.03), (0.6, end)]
            for a, b in parts:
                line, out = [], []
                for i in range(8):
                    t = a + (b - a) * i / 7
                    p, q = hull(t, (k + 0.05) / rows, side), hull(t, (k + 0.96) / rows, side)
                    line.append((p, q))
                    out.append((((p + q) / 2) - Vector((0, p.y, 0.75))).normalized())
                m.strip(line, out, 0.045, light if k == rows - 1 else (wood if k % 2 else 0x87532D))
        m.tube([hull(t / 9 * 0.93, 1, side) + Vector((0, 0, 0.03)) for t in range(10)], [0.04] * 10, 0xE8604C, 6)
        for t in (0.62, 0.8, 0.97):  # ribs that stick out of the broken end
            m.tube([hull(t, s / 6, side) * 1 - Vector((side * 0.05, 0, -0.03)) for s in range(7)] + [hull(t, 1, side) + Vector((side * 0.02, 0, 0.16))], [0.042] * 8, dark, 5)
    m.tube([Vector((0, -1.55, 1.28)), Vector((0, -1.5, 0.75)), Vector((0, -1.3, 0.3)), Vector((0, -0.7, 0.06)), Vector((0, 0.4, 0)), Vector((0, 1.25, 0.02))], [0.05, 0.06, 0.065, 0.065, 0.06, 0.05], dark, 6)
    m.tube([Vector((0, -1.45, 1.16)), Vector((0, -2.25, 1.62))], [0.05, 0.028], light, 7)
    for i in range(7):  # the deck, with two planks missing
        y = -0.95 + i * 0.2
        if i not in (4,):
            w = hull((y + 1.5) / 2.7, 0.78, 1).x * 0.97
            m.strip([((-w, y, 0.66), (-w, y + 0.17, 0.66)), ((w, y, 0.66), (w, y + 0.17, 0.66))], [(0, 0, 1)] * 2, 0.035, light)
    m.tube([Vector((0, -0.35, 0.2)), Vector((0.1, -0.33, 1.2)), Vector((0.24, -0.3, 2.15))], [0.075, 0.066, 0.052], dark, 8)
    m.tube([Vector((-0.5, -0.42, 1.72)), Vector((0.86, -0.25, 1.98))], [0.034, 0.034], wood, 6)
    top, cols = [], 8  # the torn sail
    for i in range(cols + 1):
        u = i / cols
        belly = lambda v: -0.2 * math.sin(u * math.pi) * math.sin(v * 2.4)
        x, z = -0.42 + 1.18 * u, 1.72 + 0.23 * u
        long = [0.95, 0.72, 0.98, 0.6, 0.9, 0.55, 0.42, 0.66, 0.3][i]
        top.append([Vector((x + 0.05 * v, -0.42 + 0.16 * u + belly(v), z - long * v)) for v in (0, 0.33, 0.66, 1)])
    for i in range(cols):
        for j in range(3):
            m.face([top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]], 0xE8604C if (i // 2) % 2 else 0xFFF6E2)
    o = m.done(double=True)
    o.data.transform(Matrix.Translation((0, 0, -0.16)) @ Matrix.Rotation(-0.3, 4, 'Y') @ Matrix.Rotation(0.1, 4, 'X'))
    return o


def palm():
    m = Model('palm')
    line, x = [], 0
    for i in range(11):
        t = i / 10
        line.append(Vector((0.36 * t ** 1.8, 0, 1.58 * t)))
    m.tube(line, [0.125 - 0.012 * i if i < 2 else 0.098 - 0.0035 * i + (0.012 if i % 2 else 0) for i in range(11)], 0xB98252, 8, 0.08, 0xA06A3A)
    top = line[-1]
    for n in range(9):
        a, long = n * math.tau / 9 + 0.2, (0.95, 0.78, 0.88)[n % 3]
        q = Matrix.Rotation(a, 3, 'Z')
        green = (0x4FAE4A, 0x67C453, 0x3F9A45)[n % 3]
        mid, left, right = [], [], []
        for i in range(9):
            t = i / 8
            wide = 0.17 * math.sin(math.pi * min(1, 0.1 + t * 0.9)) * (1.15 if i % 2 else 0.72)
            y = 0.3 * math.sin(t * 2.2) - 0.72 * t * t
            mid.append(top + q @ Vector((t * long, 0, y + 0.02)))
            for s, l in ((-1, left), (1, right)):
                l.append(top + q @ Vector((t * long - wide * 0.45, s * wide, y - wide * 0.55)))
        for i in range(8):
            m.face([mid[i], mid[i + 1], left[i + 1], left[i]], green, 0.1)
            m.face([mid[i], right[i], right[i + 1], mid[i + 1]], green, 0.1)
    for a in (0.4, 2.4, 4.6):
        r = bmesh.ops.create_icosphere(m.bm, subdivisions=1, radius=0.08)
        for v in r['verts']:
            v.co += top + Vector((math.cos(a) * 0.11, math.sin(a) * 0.11, -0.09))
        m.color({f for v in r['verts'] for f in v.link_faces}, 0x7A4A26, 0.1)
    return m.done(double=True)


def arch():
    m = Model('arch')
    stone, moss = 0xA79C8E, 0x7CBB52
    r1, sides, n = [], 9, 13
    for i in range(n + 1):
        a = math.pi * (i / n) * 1.06 - 0.09
        c = Vector((math.cos(a) * 1.5, 0, math.sin(a) * 1.75 - 0.35))
        fat = 0.5 + 0.28 * abs(math.cos(a)) ** 2 + rnd.random() * 0.1
        out = Vector((math.cos(a), 0, math.sin(a)))
        r1.append([m.bm.verts.new(c + (out * math.cos(b) + Vector((0, 1, 0)) * math.sin(b)) * fat * (1 + (rnd.random() - 0.5) * 0.3)) for b in [k / sides * math.tau for k in range(sides)]])
    faces = [m.bm.faces.new((r1[i][k], r1[i][(k + 1) % sides], r1[i + 1][(k + 1) % sides], r1[i + 1][k])) for i in range(n) for k in range(sides)]
    bmesh.ops.recalc_face_normals(m.bm, faces=faces)
    for f in faces:
        f.normal_update()
        m.color([f], moss if f.normal.z > 0.66 and f.calc_center_median().z > 1 else stone, 0.16)
    for at, s in (((2.35, 0.5, -0.1), (0.55, 0.5, 0.5)), ((-2.3, -0.4, -0.15), (0.7, 0.6, 0.42)), ((-1.2, 0.95, -0.2), (0.4, 0.45, 0.35)), ((3.1, -0.3, -0.2), (0.32, 0.3, 0.32))):
        m.rock(at, s, stone, moss)
    return m.done()


models = [wreck(), palm(), arch()]

# ---- The baked soft shadows ----
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device, scene.cycles.samples = 'CPU', 96
scene.world = bpy.data.worlds.new('w')
scene.world.light_settings.distance = 0.9
for o in models:
    for other in models:
        other.hide_render = other is not o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    ao = o.data.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER')
    o.data.color_attributes.active_color = ao
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    ao, paint = o.data.color_attributes['AO'], o.data.color_attributes['Color']
    dark = 0
    for a, p in zip(ao.data, paint.data):
        k = min(1, a.color[0] * 1.15)
        dark += k
        # shadows get a warm tone instead of plain grey
        p.color = [c * (0.36 + 0.64 * k) ** (1 + i * 0.12) for i, c in enumerate(p.color[:3])] + [1]
    print('MODEL', o.name, len(o.data.loop_triangles) or sum(len(f.vertices) - 2 for f in o.data.polygons), 'triangles, mean light', round(dark / len(ao.data), 2))
    o.data.color_attributes.remove(ao)
    o.data.color_attributes.active_color = o.data.color_attributes['Color']
    o.hide_render = False
for o in models:
    o.hide_render = False
bpy.ops.export_scene.gltf(filepath=ARGS[0], export_format='GLB', export_yup=True, export_vertex_color='NAME', export_vertex_color_name='Color', export_all_vertex_colors=False, export_texcoords=False, export_animations=False)

if len(ARGS) > 1:
    for i, o in enumerate(models):
        o.location.x = (i - 1) * 4.2
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.rotation_euler = 3, (0.7, 0.2, 0.5)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.location, cam.rotation_euler, cam.data.lens = (0, -13, 5), (1.25, 0, 0), 38
    scene.collection.objects.link(sun)
    scene.collection.objects.link(cam)
    scene.camera, scene.cycles.samples = cam, 24
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.75, 0.9, 1)
    scene.render.resolution_x, scene.render.resolution_y = 1300, 560
    scene.view_settings.view_transform = 'Standard'
    scene.render.filepath = ARGS[1]
    bpy.ops.render.render(write_still=True)
