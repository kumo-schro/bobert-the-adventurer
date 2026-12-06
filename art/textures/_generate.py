"""Build the repeatable voxel textures and their tinted contact sheet.

Run with Python 3 and Pillow installed: python3 art/textures/_generate.py (writes the PNGs to public/textures/, and _preview.png here)
"""
from math import cos, exp, floor, hypot, log, pi, sin
from pathlib import Path
from random import Random
from statistics import mean

from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageFont

SIZE = 32
# Sample a closed 31-pixel period at both endpoints. The exported first and
# last texels match, and paths and lighting continue through those endpoints.
PERIOD = SIZE - 1
HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "public" / "textures"
TAU = 2 * pi


def lerp(a, b, fraction):
    return a + (b - a) * fraction


def smoothstep(value):
    return value * value * (3 - 2 * value)


def offset(a, b):
    """Signed shortest displacement from b to a on the wrapped tile."""
    return (a - b + PERIOD / 2) % PERIOD - PERIOD / 2


def grain(seed, columns, rows=None):
    """A smooth, periodic value field with adjustable grain direction."""
    rng = Random(seed)
    rows = rows or columns
    lattice = [[rng.uniform(-1, 1) for _ in range(columns)] for _ in range(rows)]

    def sample(x, y):
        u, v = x * columns / PERIOD, y * rows / PERIOD
        i, j = floor(u), floor(v)
        a, b = smoothstep(u - i), smoothstep(v - j)
        lo, hi = lattice[j % rows], lattice[(j + 1) % rows]
        return lerp(
            lerp(lo[i % columns], lo[(i + 1) % columns], a),
            lerp(hi[i % columns], hi[(i + 1) % columns], a),
            b,
        )

    return sample


class Tile:
    """Draw integer-pixel shapes with repeat wrapping and optional blending."""

    def __init__(self, shade):
        self.values = [[shade(x, y) for x in range(PERIOD)] for y in range(PERIOD)]

    def paint(self, points, value, *, mix=1, polygon=False):
        left, right = min(x for x, _ in points), max(x for x, _ in points)
        top, bottom = min(y for _, y in points), max(y for _, y in points)
        mask = Image.new("1", (right - left + 1, bottom - top + 1))
        path = [(x - left, y - top) for x, y in points]
        draw = ImageDraw.Draw(mask)
        if polygon:
            draw.polygon(path, fill=1)
        elif len(path) == 1:
            draw.point(path[0], fill=1)
        else:
            draw.line(path, fill=1)
        pixels = mask.load()
        for y in range(mask.height):
            for x in range(mask.width):
                if pixels[x, y]:
                    row = self.values[(y + top) % PERIOD]
                    column = (x + left) % PERIOD
                    row[column] = lerp(row[column], value, mix)

    def image(self):
        image = Image.new("L", (SIZE, SIZE))
        image.putdata([
            min(255, max(0, round(self.values[y % PERIOD][x % PERIOD])))
            for y in range(SIZE)
            for x in range(SIZE)
        ])
        return image.convert("RGB")


def grass():
    meadow, tufts = grain(41, 4), grain(42, 8)
    tile = Tile(lambda x, y: 226 + 13 * meadow(x, y) + 8 * tufts(x, y))
    # Tufts have a shared root, with the lit tip separated from the darker blade.
    for x, y, lean, height, shade in [
        (2, 3, -1, 3, 205), (11, 7, 1, 3, 214), (21, 3, -1, 2, 211),
        (28, 11, 1, 3, 204), (4, 14, 1, 3, 209), (16, 14, -1, 4, 205),
        (22, 19, 1, 3, 213), (7, 23, -1, 4, 209), (14, 27, 1, 2, 207),
        (28, 26, -1, 3, 211), (3, 30, 1, 3, 215), (23, 31, -1, 4, 206),
    ]:
        tile.paint([(x - 2, y + 1), (x - 1, y), (x + 2, y), (x + 1, y + 1)],
                   shade, mix=0.7, polygon=True)
        tile.paint([(x, y), (x, y - 1), (x + lean, y - height)], shade)
        tile.paint([(x, y), (x - lean * 2, y - 2)], shade + 7, mix=0.85)
        tile.paint([(x + lean - 1, y - height), (x - 1, y - height + 1)], 245, mix=0.75)
    return tile


def sand():
    drift, grains = grain(50, 4), grain(51, 12)

    def shade(x, y):
        u, v = x / PERIOD, y / PERIOD
        phase = TAU * (3 * v + u + 0.32 * sin(TAU * u) + 0.1 * cos(TAU * (u + v)))
        ripple = 6 * sin(phase) + 2 * sin(2 * phase + 0.6)
        return 228 + ripple + 5 * drift(x, y) + 5 * grains(x, y)

    tile = Tile(shade)
    for x, y in [(2, 6), (10, 19), (21, 10), (22, 28), (29, 4), (3, 26)]:
        tile.paint([(x, y), (x + 1, y)], 211, mix=0.55)
        tile.paint([(x, y - 1)], 244, mix=0.6)
    return tile


def dirt():
    ground, crumbs = grain(60, 5), grain(61, 10)
    tile = Tile(lambda x, y: 219 + 13 * ground(x, y) + 9 * crumbs(x, y))
    for x, y, width, shade in [
        (3, 4, 4, 240), (12, 3, 2, 231), (21, 6, 3, 247), (29, 11, 3, 236),
        (9, 12, 3, 237), (17, 15, 4, 242), (1, 18, 2, 239), (26, 20, 3, 245),
        (7, 25, 4, 244), (16, 27, 2, 235), (27, 29, 3, 236),
    ]:
        tile.paint([(x, y + 1), (x + width - 1, y + 1)], 184, mix=0.8)
        tile.paint([(x, y), (x + 1, y - 1), (x + width - 1, y), (x + 1, y + 1)],
                   shade - 10, polygon=True)
        tile.paint([(x, y), (x + 1, y - 1)], shade)
    for x, y in [(6, 7), (15, 7), (23, 14), (12, 22), (20, 26), (0, 29)]:
        tile.paint([(x, y), (x + 2, y + 1)], 206, mix=0.48)
    return tile


def cell_edges(x, y, centers):
    """Displacement from the nearest center and distances to its two closest edges."""
    points = []
    for index, (cx, cy) in enumerate(centers):
        dx, dy = offset(x, cx), offset(y, cy)
        points.append((dx * dx + dy * dy, index, dx, dy))
    square, index, dx, dy = min(points)
    edges = sorted(
        (other_square - square) / (2 * hypot(other_x - dx, other_y - dy))
        for other_square, other_index, other_x, other_y in points
        if other_index != index
    )
    return index, dx, dy, edges[0], edges[1]


def cobble():
    stones = [
        (1, 2), (9, 0), (18, 2), (25, 0),
        (5, 9), (13, 10), (22, 8), (29, 10),
        (1, 17), (9, 15), (17, 18), (25, 17),
        (5, 24), (13, 25), (21, 24), (29, 25),
    ]
    tones = [2, 4, -3, 5, -3, 3, 0, -4, 3, -5, 6, 1, 5, -1, -4, 2]
    bumps = grain(62, 9)

    def shade(x, y):
        index, dx, dy, near, next_edge = cell_edges(x, y, stones)
        rounded_edge = near - 1.35 * log(1 + exp(-(next_edge - near) / 1.35))
        rounded_edge += 0.3 * bumps(x, y)
        surface = 240 + tones[index] - 1.9 * dx - 2.3 * dy + 6 * bumps(x, y)
        mortar = 186 + 6 * bumps(x, y)
        return lerp(mortar, surface, smoothstep(min(1, max(0, (rounded_edge + 0.4) / 1.65))))

    tile = Tile(shade)
    for x, y in [(9, 1), (6, 9), (18, 17), (25, 16), (13, 24), (29, 25)]:
        tile.paint([(x - 1, y), (x, y - 1), (x + 1, y - 1)], 251, mix=0.55)
    return tile


def fracture(tile, path, shade, highlight, *, mix=1):
    tile.paint([(x - 1, y + 1) for x, y in path], highlight, mix=mix)
    tile.paint(path, shade, mix=mix)


def stone():
    strata, grit = grain(31, 4), grain(32, 9)
    tile = Tile(lambda x, y: 222 + 16 * strata(x, y) + 9 * grit(x, y))
    for points, shade in [
        ([(1, 0), (8, 1), (10, 5), (6, 8), (2, 5)], 239),
        ([(10, 11), (14, 8), (22, 9), (25, 13), (19, 16), (13, 15)], 240),
        ([(0, 20), (6, 17), (10, 22), (6, 26), (0, 25)], 209),
        ([(17, 21), (21, 19), (26, 21), (25, 26), (18, 29), (15, 26)], 239),
        ([(26, 2), (30, 1), (33, 5), (33, 11), (28, 8)], 210),
    ]:
        tile.paint(points, shade, mix=0.5, polygon=True)
    fracture(tile, [(-3, 12), (0, 11), (3, 11), (5, 8), (9, 6)], 177, 238, mix=0.82)
    fracture(tile, [(5, 8), (6, 12), (9, 15), (12, 15)], 190, 235, mix=0.83)
    fracture(tile, [(25, 12), (24, 16), (21, 18), (18, 19), (16, 23), (13, 24)],
             170, 239, mix=0.9)
    fracture(tile, [(18, 19), (20, 22), (23, 23)], 187, 234, mix=0.8)
    fracture(tile, [(7, 27), (10, 29), (11, 33), (14, 35)], 185, 240, mix=0.83)
    for x, y in [(3, 12), (10, 16), (13, 23), (15, 24), (20, 18), (23, 24), (10, 28)]:
        tile.paint([(x, y), (x + 1, y), (x + 2, y - 1)], 205, mix=0.55)
    for x, y in [(3, 4), (15, 11), (27, 17), (7, 21), (20, 27)]:
        tile.paint([(x, y), (x + 1, y - 1), (x + 2, y - 1)], 245, mix=0.66)
    return tile


def bark():
    fibers, ridges = grain(11, 16, 5), grain(12, 8, 6)
    channels = [(1, 1.3, 0.2), (6, 0.9, 1.7), (11, 0.8, 3.9),
                (16, 1.55, 4.5), (22, 1.1, 1.15), (27, 0.8, 2.8)]

    def shade(x, y):
        phase = TAU * y / PERIOD
        distances = [
            offset(x, center + bend * sin(phase + shift) + 0.35 * sin(2 * phase + shift))
            for center, bend, shift in channels
        ]
        delta = min(distances, key=abs)
        groove = 51 * exp(-((delta + 0.13) / 0.86) ** 2)
        lit_lip = 13 * exp(-((delta + 1.48) / 0.73) ** 2)
        return 231 - groove + lit_lip + 7 * ridges(x, y) + 6 * fibers(x, y)

    tile = Tile(shade)
    for x, y, bend, shade in [
        (3, 5, 0, 245), (9, 12, 1, 248), (14, 3, 0, 245),
        (20, 10, 0, 247), (25, 3, 1, 247), (29, 14, 0, 244),
        (4, 24, 1, 244), (12, 22, 0, 246), (19, 27, 0, 248), (24, 30, 0, 248),
    ]:
        tile.paint([(x, y), (x, y + 2), (x + bend, y + 4)], shade, mix=0.64)
    return tile


def leaves():
    canopy, gaps = grain(20, 4), grain(21, 8)
    tile = Tile(lambda x, y: 201 + 15 * canopy(x, y) + 9 * gaps(x, y))
    rng = Random(22)
    clusters = [
        (0, 2), (9, 1), (19, 3), (27, 4), (5, 9), (14, 10), (24, 12),
        (1, 17), (9, 18), (18, 17), (29, 21), (4, 27), (14, 26), (23, 26),
    ]
    for group, (cx, cy) in enumerate(clusters):
        positions = [(-2, -2), (3, 1), (-1, 3), (0, 0)]
        sunlit = group in (1, 4, 6, 9, 11)
        for index, (ox, oy) in enumerate(positions):
            x, y = cx + ox, cy + oy
            length, width = rng.uniform(2.8, 4.1), rng.uniform(1.65, 2.45)
            angle = rng.uniform(-1.5, 1.5)
            cosine, sine = cos(angle), sin(angle)

            def point(u, v):
                return (
                    round(x + u * length * cosine - v * width * sine),
                    round(y + u * length * sine + v * width * cosine),
                )

            shape = [point(u, v) for u, v in [
                (-1, 0), (-0.53, -0.72), (0.22, -1), (1, -0.28),
                (0.62, 0.54), (0, 1), (-0.66, 0.68),
            ]]
            base = rng.randrange(216, 230) + 2 * index + 6 * sunlit
            tile.paint([(px + 1, py + 1) for px, py in shape], 174, mix=0.36, polygon=True)
            tile.paint(shape, base, polygon=True)
            tile.paint([point(-1, 0), point(-0.53, -0.72), point(0.15, -0.88)],
                       base + 13, mix=0.82)
            if index == 3 and sunlit:
                tile.paint([point(-0.48, 0), point(0.14, -0.21), point(0.58, -0.28)],
                           base + 11, mix=0.74)
    return tile


def planks():
    figure, fibers = grain(71, 5, 12), grain(72, 8, 17)
    board_tones = [2, -2, 4, -1]
    top_to_bottom = [184, 246, 234, 229, 231, 228, 225, 209]

    def shade(x, y):
        board, row = divmod(y, 8)
        end_lighting = {0: -20, 1: 4, 30: -6}.get(x, 0)
        grain_value = 8 * figure(x, y) + 6 * fibers(x, y)
        return top_to_bottom[row] + board_tones[board] + end_lighting + grain_value

    tile = Tile(shade)
    for x, y, run in [
        (4, 3, 6), (13, 6, 7), (23, 4, 4), (7, 11, 6), (17, 13, 8),
        (4, 21, 5), (21, 21, 6), (7, 27, 8), (19, 28, 5), (23, 26, 5),
    ]:
        tile.paint([(x, y), (x + run // 2, y), (x + run, y + 1)], 210, mix=0.6)
    tile.paint([(10, 20), (13, 20), (15, 18), (18, 18), (21, 20), (25, 20)],
               207, mix=0.8)
    tile.paint([(13, 21), (15, 20), (17, 19), (19, 20), (20, 21), (17, 22), (14, 22)],
               237, polygon=True)
    tile.paint([(15, 21), (17, 20), (19, 21), (17, 22)], 192, polygon=True)
    tile.paint([(16, 20), (17, 20)], 247, mix=0.7)
    for y in (4, 12, 20, 28):
        for x in (3, 27):
            tile.paint([(x, y + 1)], 237, mix=0.76)
            tile.paint([(x, y)], 156)
    return tile


def block():
    face, grit = grain(81, 4), grain(82, 9)

    def shade(x, y):
        near = min(x, y)
        far = min(PERIOD - x, PERIOD - y)
        edge = min(near, far)
        if edge == 0:
            return 207
        if edge < 4:
            lit, shadow = (248, 240, 234), (211, 218, 224)
            return (lit if near < far else shadow)[edge - 1] + 4 * grit(x, y)
        return 230 - 0.24 * (x + y - PERIOD) + 6 * face(x, y) + 5 * grit(x, y)

    tile = Tile(shade)
    for x, y in [(8, 8), (20, 9), (14, 19), (22, 24)]:
        tile.paint([(x, y), (x + 2, y), (x + 3, y - 1)], 217, mix=0.52)
        tile.paint([(x + 1, y + 1), (x + 2, y + 1)], 246, mix=0.58)
    return tile


def basalt():
    facets = [(2, 4), (11, 2), (22, 3), (28, 9), (6, 12), (16, 13),
              (3, 23), (13, 24), (23, 21), (27, 28)]
    tones = [-6, 15, -4, -7, 11, -5, 6, -8, 8, 2]
    pits = grain(91, 8)

    def shade(x, y):
        index, dx, dy, edge, _ = cell_edges(x, y, facets)
        roughness = 6 * pits(x, y)
        plane = 209 + tones[index] - 1.5 * dx - 1.2 * dy + roughness
        crack = 163 + roughness
        return lerp(crack, plane, smoothstep(min(1, (edge + 0.18) / 1.15)))

    tile = Tile(shade)
    fracture(tile, [(2, 22), (6, 22), (8, 19), (11, 17), (12, 14)], 158, 219, mix=0.76)
    fracture(tile, [(26, 10), (26, 13), (29, 16), (33, 17)], 157, 219, mix=0.8)
    fracture(tile, [(18, 28), (21, 27), (22, 25), (25, 23)], 164, 228, mix=0.75)
    for x, y in [(4, 3), (12, 7), (21, 5), (17, 15), (6, 25), (23, 29)]:
        tile.paint([(x, y), (x + 2, y), (x + 3, y - 1)], 228, mix=0.58)
    return tile


def roof():
    glaze, grain_field = grain(101, 5), grain(102, 9)
    tones = [(6, -2, 1), (-1, 5, 0), (2, 0, -3), (3, -4, 4)]

    def shingle(x, course):
        local_x = (x + (5 if course % 2 else 0)) % PERIOD
        column = min(local_x // 10, 2)
        width = 11 if column == 2 else 10
        inside = local_x - 10 * column
        side = min(inside, width - 1 - inside)
        lip = min(2, side)
        height = 7 if course == 3 else 8
        return column, inside, side, lip, height

    def shade(x, y):
        course, vertical = divmod(y, 8)
        previous = (course - 1) % len(tones)
        _, _, _, overlap, above_height = shingle(x, previous)
        under_lip = vertical - overlap
        if under_lip < 0:
            course, vertical = previous, vertical + above_height
        column, inside, side, lip, height = shingle(x, course)
        bottom = height + lip - 1 - vertical
        value = 233 + tones[course][column] + 7 * glaze(x, y) + 4 * grain_field(x, y)
        if bottom == 0:
            value -= 26
        elif bottom == 1:
            value -= 8
        elif bottom == 2:
            value += 5
        if under_lip == 0:
            value -= 24
        elif under_lip == 1:
            value -= 8
        if side == 0:
            value -= 16
        elif inside == 1:
            value += 8
        return value

    tile = Tile(shade)
    for x, y in [(4, 4), (16, 4), (26, 5), (2, 12), (12, 12), (22, 12),
                 (4, 20), (15, 20), (25, 21), (1, 27), (11, 27), (21, 27)]:
        tile.paint([(x - 1, y), (x + 1, y)], 245, mix=0.5)
    return tile


TEXTURES = [
    (grass, "#5fb848"), (sand, "#f0d79a"), (dirt, "#a87b4f"), (cobble, "#a9a9a9"),
    (stone, "#8f8f95"), (bark, "#6b4a2f"), (leaves, "#3f9a3a"), (planks, "#b5834f"),
    (block, "#c9c2b4"), (basalt, "#3a3536"), (roof, "#c9453b"),
]


def verify(path):
    with Image.open(path) as image:
        assert image.format == "PNG" and image.size == (SIZE, SIZE), path
        red, green, blue = image.convert("RGB").split()
        assert red.tobytes() == green.tobytes() == blue.tobytes(), path
        assert red.crop((0, 0, 1, SIZE)).tobytes() == red.crop((SIZE - 1, 0, SIZE, SIZE)).tobytes(), path
        assert red.crop((0, 0, SIZE, 1)).tobytes() == red.crop((0, SIZE - 1, SIZE, SIZE)).tobytes(), path
        low, high = red.getextrema()
        average = mean(red.tobytes())
    min_mean, max_mean = (200, 208) if path.stem == "basalt" else (212, 233)
    assert low >= 140 and min_mean <= average <= max_mean, path
    print(f"{path.name:12} mean {average:6.2f}/255  min {low:3}  max {high:3}  edges match")


def contact_sheet(tiles):
    scale, repeats, columns = 4, 3, 4
    tile_size = SIZE * scale
    swatch = tile_size * repeats
    gutter, margin, label = 20, 24, 36
    rows = (len(tiles) + columns - 1) // columns
    sheet = Image.new("RGB", (
        2 * margin + columns * swatch + (columns - 1) * gutter,
        2 * margin + rows * (swatch + label) + (rows - 1) * gutter,
    ), "#eeeae3")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=25)
    for index, (name, image, color) in enumerate(tiles):
        row, column = divmod(index, columns)
        x = margin + column * (swatch + gutter)
        y = margin + row * (swatch + label + gutter)
        tinted = ImageChops.multiply(image, Image.new("RGB", image.size, ImageColor.getrgb(color)))
        pixel_art = tinted.resize((tile_size, tile_size), Image.Resampling.NEAREST)
        draw.text((x, y), name.capitalize(), fill="#302c28", font=font)
        for v in range(repeats):
            for u in range(repeats):
                sheet.paste(pixel_art, (x + u * tile_size, y + label + v * tile_size))
    sheet.save(HERE / "_preview.png", optimize=True)


def main():
    tiles = []
    for make_tile, color in TEXTURES:
        name = make_tile.__name__
        image = make_tile().image()
        path = OUT / f"{name}.png"
        image.save(path, optimize=True)
        verify(path)
        tiles.append((name, image, color))
    contact_sheet(tiles)


if __name__ == "__main__":
    main()
