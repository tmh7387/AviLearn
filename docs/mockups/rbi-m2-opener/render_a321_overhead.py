"""Render the Kestrel A321neo from above, climbing NE, for the RBI M2 opener.

Run headless:  blender -b Kestrel_A321neo_v0.4.blend --python render_a321_overhead.py -- <out_dir> [roll_deg] [pitch_deg]
Writes plane.png (aircraft only), shadow.png (shadow only, on a transparent
ground) and meta.json (pixel positions of the nose, tail and centre in each image).
"""
import bpy, json, math, os, sys
from mathutils import Vector, Euler
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index('--') + 1:]
out = args[0]
ROLL = float(args[1]) if len(args) > 1 else 0.0   # + = right wing down
PITCH = float(args[2]) if len(args) > 2 else 3.0  # + = nose up
os.makedirs(out, exist_ok=True)
sc = bpy.context.scene

# 1. Aircraft only: hide gear (it is a flying shot) and remove scene lights and cameras.
for o in list(bpy.data.objects):
    if o.type in {'LIGHT', 'CAMERA'}:
        bpy.data.objects.remove(o, do_unlink=True)
for o in bpy.data.objects:
    if o.type == 'MESH':
        zs = [(o.matrix_world @ Vector(c)).z for c in o.bound_box]
        if max(zs) < -2.3 or 'gear' in o.name.lower() or 'wheel' in o.name.lower():
            o.hide_render = True

# 2. One rig empty: heading 045 (nose to upper right of the image), with ROLL and PITCH from the command line.
rig = bpy.data.objects.new('rig', None)
sc.collection.objects.link(rig)
for o in bpy.data.objects:
    if o is not rig and o.parent is None:
        o.parent = rig
rig.rotation_euler = Euler((math.radians(ROLL), math.radians(-PITCH), math.radians(45)), 'XYZ')
bpy.context.view_layer.update()

NOSE, TAIL = Vector((22.1, 0, -1.3)), Vector((-22.6, 0, 0.5))
nose_w, tail_w = rig.matrix_world @ NOSE, rig.matrix_world @ TAIL
centre_w = (nose_w + tail_w) / 2

# 3. Ground shadow catcher well below the aircraft (the height cue).
H = 42.0
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, -H))
ground = bpy.context.active_object
ground.is_shadow_catcher = True

# 4. Sun from the north-west, high; soft edge. Shadow falls to the south-east.
sun_d = bpy.data.lights.new('sun', 'SUN')
sun_d.energy = 5.0
sun_d.angle = math.radians(7)
sun = bpy.data.objects.new('sun', sun_d)
sc.collection.objects.link(sun)
sun.rotation_euler = Euler((math.radians(38), 0, math.radians(225)), 'XYZ')  # tilt 38 deg from vertical, from NW

world = bpy.data.worlds.get('World') or bpy.data.worlds.new('World')
sc.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
bg.inputs[0].default_value = (0.82, 0.88, 0.92, 1)
bg.inputs[1].default_value = 0.65

# 5. Perspective camera straight down over the aircraft centre, short lens for depth.
cam_d = bpy.data.cameras.new('cam')
cam_d.lens = 24
cam = bpy.data.objects.new('cam', cam_d)
sc.collection.objects.link(cam)
cam.location = (centre_w.x, centre_w.y, 50)  # centred, so the image can be rotated in the page
cam.rotation_euler = (0, 0, 0)
sc.camera = cam

sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 96
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 1600
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'

def px(p):
    v = world_to_camera_view(sc, cam, p)
    return [round(v.x * 1600, 1), round((1 - v.y) * 1600, 1)]

meta = {'nose': px(nose_w), 'tail': px(tail_w), 'centre': px(centre_w)}
# where the sun puts the nose and tail on the ground
d = sun.matrix_world.to_quaternion() @ Vector((0, 0, -1))
def on_ground(p):
    t = (-H - p.z) / d.z
    return p + d * t
meta['shadow_nose'] = px(on_ground(nose_w))
meta['shadow_tail'] = px(on_ground(tail_w))

aircraft = [o for o in bpy.data.objects if o.type == 'MESH' and o is not ground and not o.hide_render]

# Pass A: aircraft only (ground off).
ground.hide_render = True
sc.render.filepath = os.path.join(out, 'plane.png')
bpy.ops.render.render(write_still=True)

# Pass B: shadow only (aircraft hidden from camera, still casts shadow).
ground.hide_render = False
for o in aircraft:
    o.visible_camera = False
    o.visible_glossy = False
    o.visible_diffuse = False
sc.cycles.samples = 48
sc.render.filepath = os.path.join(out, 'shadow.png')
bpy.ops.render.render(write_still=True)

json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
