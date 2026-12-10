"""Render the RBI M2 opener flight as one continuous shot (aircraft + ground shadow, transparent).

Run headless:
  blender -b Kestrel_A321neo_v0.4.blend --python render_a321_flight.py -- <out_dir> [first last]

The camera looks straight down on the slide. 1 slide px = K metres at the aircraft's altitude,
so the nose lands exactly on the slide path below. The ground (shadow catcher) is H metres lower.
Writes plane/f0000.png and shadow/f0000.png ... (two passes per frame) and timing.json (frame at which the nose crosses each waypoint).
"""
import bpy, json, math, os, sys
from mathutils import Vector, Euler, Matrix

args = sys.argv[sys.argv.index('--') + 1:]
out = args[0]
FIRST, LAST = (int(args[1]), int(args[2])) if len(args) > 2 else (None, None)
os.makedirs(out, exist_ok=True)
sc = bpy.context.scene

# ---------- slide path (same numbers as the static mockup) ----------
FPS, DUR, ACC, DEC = 25, 9.0, 0.9, 1.4
R, CC = 220.0, (1356.6, 839.6)
A, T1, J = (1136.6, 980.0), (1136.6, 839.6), (1201.0, 684.0)
L1, L2, L3 = A[1] - T1[1], R * math.pi / 4, 580.0
LT = L1 + L2 + L3
WP_D = [-150, 6.67, 163.33, 320]          # waypoints, distance along the course from the rose centre
BANK, PITCH, EASE = 25.0, 3.0, 70.0       # deg, deg, px over which the bank rolls in and out

def smooth(v):
    v = min(1, max(0, v))
    return v * v * (3 - 2 * v)

def path(u):
    """nose (x, y) in slide px, heading deg (0 = up, clockwise), bank deg (+ = right)."""
    bank = BANK * (smooth((u - (L1 - EASE)) / EASE) - smooth((u - (L1 + L2)) / EASE))
    if u <= L1:
        return A[0], A[1] - u, 0.0, bank
    if u <= L1 + L2:
        f = 180 + math.degrees((u - L1) / R)
        return CC[0] + R * math.cos(math.radians(f)), CC[1] + R * math.sin(math.radians(f)), f - 180, bank
    k = u - L1 - L2
    return J[0] + k * math.sqrt(0.5), J[1] - k * math.sqrt(0.5), 45.0, bank

def dist(t):
    vmax = LT / (DUR - ACC / 2 - DEC / 2)
    if t <= 0: return 0.0
    if t < ACC: return 0.5 * vmax * t * t / ACC
    if t < DUR - DEC: return 0.5 * vmax * ACC + vmax * (t - ACC)
    if t < DUR: r = DUR - t; return LT - 0.5 * vmax * r * r / DEC
    return LT

NFRAMES = int(DUR * FPS) + 1
timing = {'fps': FPS, 'frames': NFRAMES, 'cross': []}
for d in WP_D:
    for f in range(NFRAMES):
        u = dist(f / FPS)
        if u > L1 + L2 and (u - L1 - L2 - 260) >= d - 0.5:
            timing['cross'].append(f); break
json.dump(timing, open(os.path.join(out, 'timing.json'), 'w'), indent=1)

# ---------- scene ----------
for o in list(bpy.data.objects):
    if o.type in {'LIGHT', 'CAMERA'}:
        bpy.data.objects.remove(o, do_unlink=True)
for o in bpy.data.objects:
    if o.type == 'MESH':
        zs = [(o.matrix_world @ Vector(c)).z for c in o.bound_box]
        if max(zs) < -2.3 or 'gear' in o.name.lower() or 'wheel' in o.name.lower():
            o.hide_render = True
rig = bpy.data.objects.new('rig', None)
sc.collection.objects.link(rig)
for o in bpy.data.objects:
    if o is not rig and o.parent is None:
        o.parent = rig

NOSE = Vector((22.1, 0, -1.3))
K = 44.7 / 404.0                 # metres per slide px at aircraft altitude
H, ZC = 40.0, 150.0              # ground below aircraft, camera above aircraft

def world(x, y):
    return Vector(((x - 960) * K, -(y - 540) * K, 0))

bpy.ops.mesh.primitive_plane_add(size=1000, location=(0, 0, -H))
ground = bpy.context.active_object
ground.is_shadow_catcher = True

sun_d = bpy.data.lights.new('sun', 'SUN'); sun_d.energy = 5.0; sun_d.angle = math.radians(7)
sun = bpy.data.objects.new('sun', sun_d); sc.collection.objects.link(sun)
sun.rotation_euler = Euler((math.radians(38), 0, math.radians(225)), 'XYZ')   # from the NW

world_ = bpy.data.worlds.get('World') or bpy.data.worlds.new('World')
sc.world = world_; world_.use_nodes = True
bg = world_.node_tree.nodes.get('Background')
bg.inputs[0].default_value = (0.82, 0.88, 0.92, 1); bg.inputs[1].default_value = 0.65

cam_d = bpy.data.cameras.new('cam')
cam_d.sensor_fit = 'HORIZONTAL'; cam_d.sensor_width = 36
cam_d.lens = 36 * ZC / (1920 * K)
cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam)
cam.location = (0, 0, ZC); cam.rotation_euler = (0, 0, 0); sc.camera = cam

sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.cycles.samples = 28; sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1920, 1080, 100
sc.render.use_border = True; sc.render.use_crop_to_border = False
sc.render.border_min_x, sc.render.border_max_x = 0.44, 1.0     # the aircraft never flies left of x = 845
sc.render.border_min_y, sc.render.border_max_y = 0.0, 1.0
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'

aircraft = [o for o in bpy.data.objects if o.type == 'MESH' and o is not ground and not o.hide_render]
def shadow_pass(on):
    ground.hide_render = not on
    for o in aircraft:
        o.visible_camera = o.visible_glossy = o.visible_diffuse = not on
for sub in ('plane', 'shadow'):
    os.makedirs(os.path.join(out, sub), exist_ok=True)

frames = range(NFRAMES) if FIRST is None else range(FIRST, LAST + 1)
for f in frames:
    x, y, h, b = path(dist(f / FPS))
    rot = Euler((math.radians(b), math.radians(-PITCH), math.radians(90 - h)), 'XYZ')
    rig.rotation_euler = rot
    rig.location = world(x, y) - rot.to_matrix() @ NOSE
    bpy.context.view_layer.update()
    for sub in ('plane', 'shadow'):
        shadow_pass(sub == 'shadow')
        sc.cycles.samples = 28 if sub == 'plane' else 12
        sc.render.filepath = os.path.join(out, sub, f'f{f:04d}.png')
        bpy.ops.render.render(write_still=True)
