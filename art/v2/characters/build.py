"""Bobert's storybook rig. Run with Blender 5, see README.md in this folder."""
import math
from math import sin, cos, pi
from pathlib import Path
import bpy
from mathutils import Quaternion, Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
OUT = Path(__file__).resolve().parents[3] / 'public/models/v2/characters/bobert.glb'
OUT.parent.mkdir(parents=True, exist_ok=True)

# The preview uses Bobert's default colours. The _DYE attribute also records
# each vertex's cloth/skin channel and tint, for the in-game customizer.
DYES = {'skin': '#ffcc99', 'shirt': '#ff4f6d', 'pants': '#3d5afe', 'shoes': '#2b2b2b', 'hair': '#6b3e1f'}
GOLD, BRASS, LEATHER, STRAP = '#ffce55', '#c48335', '#733c27', '#a7562b'
INK, CREAM, TEAL = '#2b1924', '#fff1ce', '#31c3b9'
PI2 = 2 * pi
origin = (0, 0, 0)


def xyz(p):
    # Sketch in game axes, then rotate into Blender (front = -Y, up = Z).
    return (p[0], -p[2], p[1])


def swatch(key, shade):
    color = DYES.get(key, key)
    code = (list(DYES).index(key) + 1) * 10 + shade if key in DYES else 0
    rgb = [int(color[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return tuple(min(1, shade * (((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92)) for v in rgb) + (1,), code


class Piece:
    """One mesh per joint. Rings define silhouettes, colours and soft shading."""
    def __init__(self):
        self.points, self.faces, self.inks = [], [], []

    def loft(self, key, rows, n=10, *, center=origin, rotation=None, power=1, shade=1):
        # Ring = height, horizontal radii, optional offsets and light multiplier.
        last = None
        for y, rx, rz, *extra in rows:
            x, z = extra[:2] if extra else (0, 0)
            k = extra[2] if len(extra) > 2 else 1
            ring = []
            tint = swatch(key, shade * k)
            def signed(t):
                return math.copysign(abs(t) ** power, t)
            for i in range(n):
                a = PI2 * i / n
                p = Vector((x + rx * signed(sin(a)), y, z + rz * signed(cos(a))))
                if rotation:
                    p = rotation @ p
                ring.append(len(self.points))
                self.points.append(xyz(p + Vector(center)))
                self.inks.append(tint)
            if last:
                for j in range(n):
                    self.faces.append((last[j-1], last[j], ring[j], ring[j-1]))
            else:
                self.faces.append(tuple(reversed(ring)))
            last = ring
        self.faces.append(tuple(last))

    def bead(self, key, center, size, n=8, *, shade=1, roll=0):
        w, h, d = size
        self.loft(key, [
            (-h, .15*w, .15*d), (-.6*h, .8*w, .8*d),
            (0, w, d), (.63*h, .78*w, .78*d), (h, .14*w, .14*d),
        ], n, center=center, shade=shade, rotation=Quaternion((0, 0, 1), roll))

    def cord(self, key, a, b, r, depth=None, n=7, shade=1):
        start, end = Vector(a), Vector(b)
        length = (end - start).length
        rot = Vector((0, 1, 0)).rotation_difference(end - start)
        self.loft(key, [(0, r, depth or r), (length, r, depth or r)], n,
                  center=start, rotation=rot, shade=shade)

    def finish(self, name, at=origin, parent=None):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.update()
        # Flat end caps give the rounded bands a crisp lip.
        for face in mesh.polygons:
            face.use_smooth = len(face.vertices) == 4
        colors = mesh.color_attributes.new(name='Paint', type='FLOAT_COLOR', domain='POINT')
        mesh.color_attributes.active_color = colors
        mesh.attributes.new(name='_DYE', type='FLOAT', domain='POINT')
        mesh.attributes['_DYE'].data.foreach_set('value', [v for _, v in self.inks])
        mesh.color_attributes['Paint'].data.foreach_set('color', [c for col, _ in self.inks for c in col])
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent = parent
        obj.location = xyz(at)
        return obj


# Short tunic, stitched collar, wide leather belt and a faceted brass clasp.
body = Piece()
body.loft('shirt', [
    (.70, .30, .175, 0, 0, .60), (.735, .33, .20), (.87, .29, .18),
    (.95, .265, .17, 0, 0, .78), (1.19, .307, .19), (1.345, .35, .18),
    (1.41, .288, .158), (1.46, .136, .13),
], 12, power=.84)
body.loft('skin', [(1.40, .129, .14), (1.57, .128, .14)])
body.loft('pants', [(.65, .24, .135), (.71, .297, .159), (.81, .284, .163)])
body.loft(LEATHER, [(.807, .317, .201), (.83, .326, .205), (.932, .309, .196), (.944, .295, .189)], 12, power=.82)
body.loft(BRASS, [(.922, .312, .199), (.937, .31, .197)], 12, power=.82)
body.bead(GOLD, (0, .867, .208), (.091, .073, .023), n=8)
body.bead('#236461', (0, .867, .232), (.046, .044, .014), n=6)
body.cord(CREAM, (-.145, 1.414, .123), (0, 1.26, .187), .023)
body.cord(CREAM, (.145, 1.414, .123), (0, 1.26, .187), .023)
body.finish('Tunic')

for s, side in [(-1, 'R'), (1, 'L')]:
    leg = Piece()
    leg.loft('pants', [(-.507, .097, .113), (-.342, .132, .134), (-.305, .132, .139),
                       (-.235, .113, .116), (-.14, .143, .143), (.016, .147, .144)], 8)
    # The rounded toe projects past the sole and the ankle.
    leg.loft('shoes', [(-.724, .151, .202, 0, .047), (-.673, .152, .211, 0, .05),
                       (-.612, .146, .192, 0, .054), (-.58, .127, .141, 0, .009),
                       (-.485, .122, .143), (-.408, .143, .15)], 10, power=.8, shade=1.25)
    leg.loft('#372731', [(-.75, .138, .20, 0, .05), (-.736, .153, .217, 0, .05),
                          (-.709, .155, .218, 0, .05)], 10, power=.8)
    leg.loft(STRAP, [(-.713, .156, .218, 0, .05), (-.69, .156, .217, 0, .05)], 10, power=.8)
    leg.loft(LEATHER, [(-.47, .135, .15), (-.397, .151, .159), (-.381, .142, .15)], 8)
    leg.bead(BRASS, (s * .124, -.43, .073), (.026, .032, .03), n=6)
    leg.finish('Leg' + side, (s * .16, .75, 0))

    arm = Piece()
    arm.loft('shirt', [(-.278, .116, .136), (-.2, .127, .146), (-.122, .135, .157),
                       (-.012, .143, .155), (.043, .113, .126), (.076, .047, .059)])
    arm.loft('shirt', [(-.277, .135, .147), (-.238, .139, .154), (-.222, .127, .143)], shade=.52)
    arm.loft(CREAM, [(-.28, .128, .144), (-.264, .14, .151)])
    arm.loft('skin', [(-.52, .084, .097), (-.349, .096, .112), (-.27, .106, .12)])
    arm.loft(LEATHER, [(-.511, .098, .11), (-.488, .111, .127), (-.376, .116, .129), (-.359, .109, .117)], 8)
    arm.loft(BRASS, [(-.487, .114, .131), (-.466, .116, .134)], 8)
    arm.bead('skin', (0, -.559, .019), (.101, .112, .114))
    arm.bead('skin', (-s * .067, -.557, .089), (.056, .066, .062), n=6)
    arm.finish('Arm' + side, (s * .43, 1.4, 0))

head = Piece()
head.loft('skin', [
    (.012, .129, .124, 0, .044, .78), (.052, .221, .191, 0, .035),
    (.134, .285, .252, 0, .017), (.207, .318, .293), (.319, .333, .303),
    (.457, .326, .292), (.56, .302, .264), (.62, .227, .21), (.657, .115, .104),
], 16, power=.83)
for s in (-1, 1):
    head.bead('skin', (s * .324, .249, 0), (.073, .09, .054), roll=-s*.22)
    head.bead('skin', (s * .344, .249, .038), (.03, .052, .019), n=6, shade=.61, roll=-s*.22)
    head.bead('skin', (s * .192, .209, .247), (.053, .023, .019), shade=.76)
    head.bead(INK, (s * .135, .313, .283), (.046, .07, .021), n=10)
    head.bead('#92472a', (s * .135, .291, .3), (.027, .026, .008))
    head.bead('#ffffff', (s * .135 - .011, .34, .303), (.016, .019, .008), n=6)
    head.bead('hair', (s * .137, .424, .278), (.068, .019, .022), shade=.55, roll=-s*.18)
    head.cord('#7b3c38', (0, .131, .272), (s * .055, .151, .278), .0095, n=6)
head.bead('skin', (0, .235, .302), (.035, .029, .027), shade=.92)
face = head.finish('Head', (0, 1.47, 0))


def hairstyle(style):
    m = Piece()
    # Crown and a swept nape, with a clear opening for the face.
    if style != 'Mohawk':
        m.loft('hair', [(.48, .347, .308), (.554, .37, .354), (.633, .33, .32),
                        (.702, .23, .208), (.733, .096, .105)], 12, power=.9)
        m.loft('hair', [(.16, .203, .102, 0, -.18), (.255, .324, .172, 0, -.151),
                        (.419, .361, .215, 0, -.12), (.558, .36, .247, 0, -.091)], 12, shade=.8)
        for s in (-1, 1):
            m.loft('hair', [(.283, .013, .018, s*.298, .117), (.397, .059, .088, s*.308, .109),
                            (.527, .073, .12, s*.281, .113), (.595, .05, .073, s*.27, .115)], 7)
        for i, (x, z, y) in enumerate([(-.259, .216, .391), (-.161, .289, .463), (-.034, .325, .423), (.126, .304, .46), (.25, .222, .396)]):
            # Each curved lock bends over the forehead from a common side part.
            m.loft('hair', [(y, .007, .008, x - .042, z+.01), (.519, .078, .045, x, z),
                            (.602, .101, .046, x+.031, z-.036), (.676, .045, .036, x*.72+.045, z-.108)],
                   7, shade=[.82, 1.2, .97, 1.33, .85][i])
    if style in ('Classic', 'Spiky'):
        # Overlapping locks break up the nape, the side seen most while playing.
        for i, x in enumerate([-.228, -.121, -.008, .105, .209]):
            z = -.336 + .91*x*x
            m.loft('hair', [(.152 + .045*(i%2), .009, .01, x*.87+.03, z+.051),
                            (.32, .071, .041, x, z+.011), (.48, .087, .043, x-.023, z+.012),
                            (.62, .042, .051, x-.042, z+.093)], 7, shade=.79+.15*(i%3))

        m.loft('hair', [(.644, .144, .158), (.726, .095, .11, .041, -.023),
                        (.766, .044, .084, .096, -.045), (.796, .009, .009, .178, -.042)], 8, shade=1.22)
    if style == 'Long':
        m.loft('hair', [(-.152, .28, .081, 0, -.246), (-.03, .369, .151, 0, -.243),
                        (.4, .364, .158, 0, -.187), (.558, .331, .164, 0, -.161)], 12, shade=.86)
        for s in (-1, 1):
            m.loft('hair', [(.014, .027, .043, s*.331, .138), (.196, .091, .108, s*.307, .112),
                            (.388, .074, .126, s*.3, .099), (.566, .063, .124, s*.276, .11)])
    if style == 'Curly':
        for j in range(10):
            a = PI2*j / 10
            m.bead('hair', (.278*sin(a), .597 + .038*sin(3*a), .27*cos(a)),
                   (.137, .151, .127), n=7, shade=.8+j%3*.19)
        for j in range(5):
            a = PI2*j / 5
            m.bead('hair', (.142*sin(a), .706, .143*cos(a)), (.146, .147, .16), n=7)
    if style == 'Spiky':
        for j in range(8):
            a = PI2*j / 8
            x, z = sin(a), cos(a)
            m.loft('hair', [(.546, .14, .116, .209*x, .205*z),
                            (.68, .109, .118, .184*x, .19*z),
                            (.856 + .055*sin(a*3), .003, .003, .348*x, .268*z-.112)], 6, shade=.88+j%3*.17)
    if style == 'Mohawk':
        for j in range(6):
            z = (j-2.5)*.10
            m.loft('hair', [(.505, .074, .087, 0, z), (.708, .099, .089, 0, z),
                            (.89-.018*abs(j-3), .018, .014, 0, z-.082)], n=8, shade=.85+j*.07)
    return m


hairstyle('Classic').finish('Classic', parent=face)
# Keep alternatives off to the side of the preview. The game mounts one style at a time.
for i, style in enumerate(('Long', 'Spiky', 'Curly', 'Mohawk')):
    hairstyle(style).finish(style, (1.4, i*.99 + .18, 0))

# A little leather expedition pack with a rolled blanket, a clasp, and the
# golden four-pointed star of the Aurora. Designed to read from behind at play distance.
pack = Piece()
for s in (-1, 1):
    pack.cord(LEATHER, (s*.184, 1.42, .123), (s*.226, 1.18, .15), .036)
    pack.cord(LEATHER, (s*.226, 1.18, .15), (s*.266, .935, .082), .036)
    pack.bead(BRASS, (s*.208, 1.28, .143), (.043, .047, .033), n=6)
pack.loft('#c53135', [(1.342, .18, .193), (1.384, .271, .213),
                      (1.443, .258, .191), (1.491, .211, .171)], 12)
pack.loft('#fb6139', [(1.411, .268, .211), (1.45, .274, .21), (1.48, .226, .19)], 12)
pack.loft(LEATHER, [(.847, .19, .102), (.886, .248, .122), (1.235, .253, .123), (1.28, .218, .107)], 12,
          center=(0, 0, -.266), power=.58)
pack.loft(STRAP, [(1.025, .166, .104), (1.067, .246, .147), (1.235, .258, .148), (1.27, .228, .119)], 12,
          center=(0, 0, -.268), power=.58)
pack.cord('#146d75', (-.295, 1.334, -.256), (.295, 1.334, -.256), .094, n=10)
pack.cord(TEAL, (-.28, 1.336, -.256), (.28, 1.336, -.256), .097, n=10)
for s in (-1, 1):
    pack.cord(LEATHER, (s*.152, 1.335, -.256), (s*.207, 1.335, -.256), .105, n=10)
    pack.cord(LEATHER, (s*.173, 1.341, -.349), (s*.173, 1.143, -.394), .027)
    pack.bead(GOLD, (s*.173, 1.153, -.409), (.019, .019, .012), n=6)
pack.bead('#573220', (0, 1.082, -.423), (.108, .108, .026), n=8)
pack.bead(GOLD, (0, 1.082, -.445), (.099, .114, .019), n=4)
pack.bead('#efffa8', (0, 1.082, -.456), (.048, .067, .016), n=4)
pack.finish('Pack')

# These two trim profiles let existing clothes and hats wrap around round heads.
trim = Piece()
trim.loft(CREAM, [(-.5,.43,.43), (-.37,.5,.5), (.35,.5,.5), (.5,.43,.43)], 12)
trim.finish('Band', (-1.5, .5, 0))
trim = Piece()
trim.loft(CREAM, [(-.5,.42,.42), (-.38,.5,.5), (.36,.5,.5), (.5,.42,.42)], 8, power=.47)
trim.finish('Trim', (-1.5, 1.7, 0))

beard = Piece()
beard.loft(CREAM, [(-.5,.09,.21), (-.36,.31,.38), (-.07,.46,.49),
                   (.3,.5,.5), (.48,.45,.35), (.5,.34,.25)], 12, power=.8)
beard.finish('Beard', (-1.5, 2.9, 0))

bpy.ops.export_scene.gltf(
    filepath=str(OUT), export_format='GLB', export_normals=True,
    export_animations=False, export_materials='NONE', export_vertex_color='ACTIVE',
    export_attributes=True, export_active_vertex_color_when_no_material=True,
)
print('Wrote', OUT.name, OUT.stat().st_size, 'bytes')
