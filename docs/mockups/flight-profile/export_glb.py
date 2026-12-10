import bpy, sys
from mathutils import Vector
src, out = sys.argv[-2], sys.argv[-1]
import os
KEEP_GEAR = os.environ.get('GEAR') == '1'
bpy.ops.wm.open_mainfile(filepath=src)
for o in list(bpy.data.objects):
    if o.type in {'LIGHT','CAMERA'}: bpy.data.objects.remove(o, do_unlink=True)
drop=0
for o in list(bpy.data.objects):
    if o.type=='MESH':
        zs=[(o.matrix_world@Vector(c)).z for c in o.bound_box]
        if max(zs)<-2.3 or 'gear' in o.name.lower() or 'wheel' in o.name.lower():
            if KEEP_GEAR: o.name='GEAR_'+o.name
            else: bpy.data.objects.remove(o, do_unlink=True)
            drop+=1
bpy.ops.file.find_missing_files(directory=bpy.path.abspath('//textures'))
for i in bpy.data.images:
    if i.size[0]>2048: i.scale(4096 if 'Livery' in i.name else 2048, (4096 if 'Livery' in i.name else 2048)*i.size[1]//i.size[0])
    print('IMG',i.name,i.size[:], i.has_data)
print('dropped',drop)
bpy.ops.export_scene.gltf(filepath=out, export_format=('GLTF_SEPARATE' if out.endswith('.gltf') else 'GLB'), export_image_format='WEBP', export_draco_mesh_compression_enable=False, export_apply=True, export_yup=True)
