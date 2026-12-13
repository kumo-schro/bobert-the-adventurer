"""blender -b --factory-startup --python art/v2/world/build.py"""
import bpy
from math import sin, cos, tau
from mathutils import Vector
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parents[3] / 'public/models/v2/world'
out.mkdir(parents=True, exist_ok=True)
verts, faces, paint = [], [], []

# Design coordinates follow the game. Each shape uses a stack of polygon rings
# about its own axis. Bake the palette into the mesh so instances share a draw.
def form(center, profile, color, sides=7, depth=1, direction=(0, 1, 0), phase=0):
    top = Vector(direction).normalized()
    right = top.cross(Vector((0, 0, 1))).normalized()
    if right.length == 0:
        right = Vector((1, 0, 0))
    front = right.cross(top)
    start = len(verts)
    for j, (h, r) in enumerate(profile):
        for i in range(sides):
            a = i * tau / sides + phase
            x, y, z = Vector(center) + top*h + right*r*cos(a) + front*r*depth*sin(a)
            verts.append((x, -z, y))
            paint.append(tuple(int(color[k:k+2], 16)/255 for k in (0, 2, 4)) + (1,))
            if j:
                b = start + j*sides
                n = (i+1) % sides
                faces.append((b+i-sides, b+i, b+n, b+n-sides))
    faces.append(tuple(range(start, start+sides)))
    faces.append(tuple(reversed(range(len(verts)-sides, len(verts)))))

def bulb(pos, r, h, color, sides=7, depth=1, phase=0):
    form(pos, [(-h,.44*r), (-.22*h,r), (.53*h,.85*r), (h,.32*r)], color, sides, depth, phase=phase)

def twig(start, end, r, tip, color, sides=6):
    v = Vector(end) - Vector(start)
    form(start, [(0,r), (v.length,tip)], color, sides, direction=v)

def finish(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    attr = mesh.color_attributes.new(name="Color", type='BYTE_COLOR', domain='POINT')
    for i, color in enumerate(paint):
        attr.data[i].color_srgb = color
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    verts.clear()
    faces.clear()
    paint.clear()

for kind in ['Orchard', 'Cedar']:
    form((0,0,0), [(-.45,.84), (.8,.58), (4,.44), (8.5,.21)], '825033', 8)
    for i in range(5):
        a = tau*i/5
        twig((0,1,0), (1.14*cos(a),.02,1.14*sin(a)), .34,.095,'70432d',5)
    if kind == 'Orchard':
        for i in range(5):
            a = tau*i/5
            x, z = cos(a)*1.86, sin(a)*1.86
            h = 6.6 + (i % 3)*.57
            twig((0,3.8,0), (x,h,z), .32,.14,'905435')
            bulb((x,h,z), 1.85,1.8, ['479637','5aac39','368241','6aba3d','439843'][i], 7, .94, a)
            for j in range(2):
                b = a + j*.36 - .2
                bulb((x+1.48*cos(b),h-.81+.5*j,z+1.48*sin(b)),.22,.24,'ff5341',5)
        bulb((.08,8.9,-.1),2.66,2.53,'79c538',8,.93)
        bulb((-.8,9.8,.54),1.54,1.7,'a2d749',7)
    else:
        for i, col in enumerate(['17694d','23835a','309956','55ae57','8fcb54']):
            r = 3.45 - i*.52
            form((0,4+i*1.62,0), [(0,r*.75),(.4,r),(2.9,.16)], col, 9, phase=i*.35)
    finish(kind)

# Rounded jelly body with separate opaque face so the artifact shows through.
form((0,0,0), [(0,.96),(.24,1.36),(.9,1.31),(1.63,1.10),(2.07,.83),(2.31,.44),(2.4,.19)], 'ffffff', 12)
for i in range(6):
    a = tau*i/6
    bulb((1.12*cos(a),.19,1.12*sin(a)), .4,.19,'ffffff',6)
finish('Jelly')
for s in [-1,1]:
    bulb((s*.48,1.26,1.09),.29,.35,'f4fdff',8,.56)
    bulb((s*.43,1.24,1.214),.155,.226,'201c39',8,.55)
    bulb((s*.43-.043,1.335,1.294),.056,.057,'ffffff',5,.5)
    twig((s*.21,1.52,1.159),(s*.71,1.75,.86),.075,.056,'352347')
    twig((s*.21,.87,1.29),(s*.19,.64,1.33),.102,.01,'fff3d2')
    bulb((s*.83,.93,.998),.165,.072,'ff95a2',6,.46)
bulb((0,.89,1.306),.36,.097,'36233f',7,.23)
bulb((-.42,2,.782),.21,.113,'e2fff9',6,.52)
bulb((-.13,2.13,.762),.081,.062,'ffffff',5,.6)
finish('JellyFace')

for name, coat in [('Webling','693baa'), ('AmberWebling','ac3156')]:
    bulb((0,.5,-.22),.465,.36,coat,8,1.14)
    bulb((0,.47,.38),.365,.303,'322047',8,.88)
    for i in [-1,1]:
        twig((i*.085,.30,.62),(i*.13,.118,.71),.055,.014,'fff4ce')
        for x,y,z,r in [(.134,.515,.665,.092),(.258,.42,.592,.053)]:
            bulb((x*i,y,z),r,r,'ff4054',6)
            bulb((x*i-.024,y+.026,z+r*.81),r*.31,r*.31,'ffdac6',5)
        twig((0,.865,-.27),(i*.31,.727,-.09),.062,.041,'ffac46')
    finish(name)
twig((-.04,0,0),(.38,.16,0),.067,.048,'382349')
bulb((.38,.16,0),.09,.095,'f68c45',6)
twig((.38,.16,0),(.52,-.45,0),.068,.018,'271932')
finish('SpiderLeg')

# Mossy outcrop, polished waystone, floating cut crystal.
form((0,0,0), [(-.2,.68),(.34,.735),(.89,.54),(1.04,.28)], '838aa3', 7, .86)
form((.13,.95,0), [(-.18,.43),(.03,.39),(.16,.26)], 'a1aec0', 6,.87)
bulb((-.38,.22,.32),.39,.35,'686d83',6)
bulb((-.32,.98,.19),.22,.085,'84b743',6)
bulb((-.41,.895,-.04),.16,.076,'619348',5)
finish('Outcrop')
form((0,0,0), [(0,.57),(.19,.57),(.27,.44),(.76,.32),(.87,.46),(.98,.43)],'647499',8)
for h, r in [(.24,.49),(.73,.38),(.99,.43)]:
    form((0,h,0), [(0,r),(.055,r)],'f7bd4e',8)
for i in range(6):
    a = tau*i/6
    x, z = .385*cos(a), .385*sin(a)
    form((x,.5,z), [(-.15,.01),(0,.074),(.15,.01)],'7cfff5',4)
finish('Waystone')
form((0,0,0), [(-.48,.01),(-.06,.29),(.21,.26),(.49,.01)],'98edff',6)
finish('Crystal')
# Low triangle counts matter most in the meadow. Five tiny folded petals
# surround one golden center. Each blade is a three-sided taper.
for i in range(3):
    a = tau*i/3
    twig((.08*cos(a),-.04,.08*sin(a)), (.22*cos(a),.28+i*.074,.22*sin(a)),
         .065,.006, ['42a651','6fb93f','509929'][i],3)
finish('Meadow')
twig((0,-.03,0),(.06,.43,0),.026,.016,'55a53e',4)
for i in range(5):
    a = tau*i/5
    twig((.06,.42,0), (.06+.178*cos(a),.5,.178*sin(a)), .03,.072,'fff7fa',4)
form((.06,.47,0), [(-.031,.071),(.036,.048)],'ffb623',6)
finish('Bloom')

bpy.ops.export_scene.gltf(filepath=str(out/'grove.glb'), export_format='GLB',
    export_materials='NONE', export_vertex_color='ACTIVE', export_normals=True,
    export_texcoords=False, export_yup=True, export_animations=False)
