"""Bakes public/journey/traveller/ (see README.md): python3 build.py <makehuman> <assets> <out>"""

import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageFilter

from shape import BONES, Source, islands, normals

app, assets, out = sys.argv[1:4]
os.makedirs(out, exist_ok=True)
src = Source(app, assets)

bodies = {
    'man': src.person('young', {'average': 0.9, 'max': 0.1}, {'average': 0.75, 'min': 0.25}, {}),
    'boy': src.person('child', {'average': 1}, {'average': 0.85, 'min': 0.15}, {}),
}
KINDS = list(bodies)
used = np.unique(src.faces)
shoes = src.pack('shoes_shoes01')
soles = {k: src.fit(shoes, v)[:, 1].min() for k, v in bodies.items()}
tall = {k: v[used, 1].max() - soles[k] for k, v in bodies.items()}
# both as tall as the man: how far the boy has grown is up to stages.ts
unit = {k: 0.1 * tall['man'] / tall[k] for k in KINDS}


def site(v, k):
    """MakeHuman's axes to the site's, standing on the ground."""
    w = (v - [0, soles[k], 0]) * unit[k]
    return np.stack([w[..., 2], w[..., 1], -w[..., 0]], -1)


# ---------- bones ----------
unitise = lambda a: a / np.linalg.norm(a)


def frame(y, z=None, x=None):
    y = unitise(y)
    if z is not None:
        z = unitise(z - y * z.dot(y))
        return np.stack([np.cross(y, z), y, z], 1)
    x = unitise(x - y * x.dot(y))
    return np.stack([x, y, np.cross(x, y)], 1)


def quaternion(m):
    w = np.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2
    x = np.copysign(np.sqrt(max(0, 1 + m[0, 0] - m[1, 1] - m[2, 2])) / 2, m[2, 1] - m[1, 2])
    y = np.copysign(np.sqrt(max(0, 1 - m[0, 0] + m[1, 1] - m[2, 2])) / 2, m[0, 2] - m[2, 0])
    z = np.copysign(np.sqrt(max(0, 1 - m[0, 0] - m[1, 1] + m[2, 2])) / 2, m[1, 0] - m[0, 1])
    return [x, y, z, w]


AHEAD, UP = np.array([1.0, 0, 0]), np.array([0, 1.0, 0])


def skeleton(k):
    v = bodies[k]
    j = lambda name, end='head': site(src.joint(v, f'{name}____{end}'), k)
    hips = (j('upperleg01.L') + j('upperleg01.R')) / 2
    hips[0] = 0
    eyes = (j('eye.L') + j('eye.R')) / 2
    still = np.eye(3)
    b = {
        'hips': (hips, still),
        'belly': (j('spine04'), still),
        'chest': (hips + UP * 0.06, still),
        'neck': (j('neck01'), still),
        'head': (j('head'), still),
        'lids': (eyes, still),
        'hat': (j('head') + [0, 0.16, 0], still),
    }
    for s in 'RL':
        shoulder, elbow, wrist = j(f'upperarm01.{s}'), j(f'lowerarm01.{s}'), j(f'wrist.{s}')
        hinge = np.cross(elbow - shoulder, wrist - elbow)
        fore = frame(elbow - wrist, z=hinge)
        knuckle, middle, end = (j(f'finger3-{i}.{s}') for i in (1, 2, 3))
        # fingers close about the line of the knuckles, the way they already lean
        row = j(f'finger5-1.{s}') - j(f'finger2-1.{s}')
        if row.dot(np.cross(middle - knuckle, end - middle)) < 0:
            row = -row
        t1, t2, t3 = j(f'finger1-2.{s}'), j(f'finger1-3.{s}'), j(f'finger1-3.{s}', 'tail')
        hip, knee, ankle = j(f'upperleg01.{s}'), j(f'lowerleg01.{s}'), j(f'foot.{s}')
        toe = j(f'toe2-1.{s}')
        out_ = (toe - ankle) * [1, 0, 1]
        foot = frame(UP, x=out_)
        b |= {
            f'clavicle.{s}': (j(f'clavicle.{s}'), still),
            f'upper.{s}': (shoulder, frame(shoulder - elbow, z=hinge)),
            f'fore.{s}': (elbow, fore),
            f'hand.{s}': (wrist, fore),
            f'fingers.{s}': (knuckle, frame(knuckle - middle, z=row)),
            f'tips.{s}': (middle, frame(middle - end, z=row)),
            f'thumb.{s}': (t1, frame(t1 - t2, z=np.cross(t2 - t1, t3 - t2))),
            f'thigh.{s}': (hip, frame(hip - knee, x=AHEAD)),
            f'shin.{s}': (knee, frame(knee - ankle, x=AHEAD)),
            f'foot.{s}': (ankle, foot),
            f'toes.{s}': (toe, foot),
        }
    return b


bones = {k: skeleton(k) for k in KINDS}

# ---------- meshes ----------
meshes = []


def add(name, faces, face_uvs, uvs, verts, weights, along=None):
    """Split where the picture has a seam, and keep the four bones that matter most."""
    shade = {k: normals(verts[k], np.asarray(faces)) for k in KINDS}
    add_part(name, faces, face_uvs, uvs, verts, shade, weights, along)


def add_part(name, faces, face_uvs, uvs, verts, shade, weights, along):
    corners = np.stack([np.ravel(faces), np.ravel(face_uvs)], 1)
    pairs, index = np.unique(corners, axis=0, return_inverse=True)
    quads = index.reshape(-1, 4)
    v, t = pairs.T
    w = weights[v]
    best = np.argsort(-w, 1)[:, :4]
    share = np.take_along_axis(w, best, 1)
    share = np.round(255 * share / share.sum(1, keepdims=True)).astype(int)
    share[:, 0] += 255 - share.sum(1)
    meshes.append({
        'name': name,
        'position': {k: site(verts[k][v], k) for k in KINDS},
        'normal': {k: np.stack([shade[k][v][:, 2], shade[k][v][:, 1], -shade[k][v][:, 0]], 1) for k in KINDS},
        'uv': uvs[t],
        'bones': best,
        'share': share,
        'along': np.zeros(len(v)) if along is None else along[v],
        'index': np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]).ravel(),
    })


def rigid(count, bone):
    w = np.zeros((count, len(BONES)))
    w[:, BONES.index(bone)] = 1
    return w


def reach(v):
    """How far down a forearm or a shin each point is, 0 at the elbow or knee and 1 at the end."""
    p = site(v, 'man')
    b = bones['man']
    best = -np.ones(len(v))
    for s in 'RL':
        for a, c, side in ((f'fore.{s}', f'hand.{s}', 'arm'), (f'shin.{s}', f'foot.{s}', 'leg')):
            line = b[c][0] - b[a][0]
            t = (p - b[a][0]) @ line / line.dot(line)
            near = np.linalg.norm(p - b[a][0] - np.outer(t.clip(-1, 1.2), line), axis=1) < 0.13
            best = np.where(near & (t > -1), t, best)
    return best


suit, field = src.pack('outfit_male_casualsuit01'), src.pack('outfit_male_casualsuit05')
fitted = {n: {k: src.fit(p, v) for k, v in bodies.items()} for n, p in (('suit', suit), ('field', field), ('shoes', shoes))}

# skin: what the shirt, the trousers and the shoes leave showing, and the arms and shins that a
# schoolboy's do
hidden = np.zeros(len(src.verts), bool)
for p in (suit, shoes):
    hidden[p['deleteVerts'][p['deleteVerts'] < len(hidden)]] = True
down = reach(bodies['man'])
heavy = src.weights.argmax(1)
limb = np.isin(heavy, [BONES.index(f'{b}.{s}') for b in ('fore', 'upper', 'shin', 'thigh') for s in 'RL'])
bare = hidden & limb & (down > -0.6)
shade = {k: normals(v, src.faces) for k, v in bodies.items()}
seen = ~hidden[src.faces].all(1)
extra = ~seen & bare[src.faces].any(1)
add_part('skin', src.faces[seen], src.face_uvs[seen], src.uvs, bodies, shade, src.weights, None)
low = bodies['man'][src.faces].mean(1)[:, 1] < 0
for name, pick in (('shins', extra & low), ('arms', extra & ~low)):
    add_part(name, src.faces[pick], src.face_uvs[pick], src.uvs, bodies, shade, src.weights, down)

middle = suit['uvs'][suit['face_uvs']].mean(1)
legs = (middle[:, 0] > 0.36) & (middle[:, 0] < 0.72)
w = src.carried(suit)
cover = reach(fitted['suit']['man'])

piece = islands(len(field['refs']), field['faces'])
cloth = np.asarray(Image.open(f'{assets}/textures/outfit_male_casualsuit05.jpg').convert('RGB')).astype(float)
at = field['uvs'][field['face_uvs']].mean(1)
tint = cloth[((1 - at[:, 1]) * 2047).astype(int), (at[:, 0] * 2047).astype(int)]
coat = np.zeros(len(piece), bool)
for i in np.unique(piece):
    r, g, b = tint[piece == i].mean(0)
    coat |= (piece == i) & (g > r) & (g > b)  # the green one
# the shirt is left out wherever the jacket is over it, or its folds would come through
over = site(fitted['field']['man'][np.unique(field['faces'][coat])], 'man')
mine = site(fitted['suit']['man'], 'man')
near = np.array([np.linalg.norm(over - p, axis=1).min() for p in mine])
opening = (np.abs(mine[:, 2]) < 0.075) & (mine[:, 0] > 0)
cover[(cover <= -0.99) & (near < 0.07) & ~opening] = -0.9
suit_shade = {k: normals(fitted['suit'][k], suit['faces']) for k in KINDS}
for name, pick in (('shirt', ~legs), ('trousers', legs)):
    add_part(name, suit['faces'][pick], suit['face_uvs'][pick], suit['uvs'], fitted['suit'], suit_shade, w, cover)

add('jacket', field['faces'][coat], field['face_uvs'][coat], field['uvs'], fitted['field'], src.carried(field))
# shoes, and socks without the part inside them, which would show through the leather. The toes are
# beyond the ankle, or the site would take them for sock and hide them under long trousers
piece = islands(len(shoes['refs']), shoes['faces'])
high = site(fitted['shoes']['man'], 'man')[:, 1][shoes['faces']]
sock = np.array([high[piece == k].max() > 0.15 for k in piece])
shod = ~(sock & (high.min(1) < 0.062))
down = reach(fitted['shoes']['man'])
down[down < -0.5] = 1.2
add('shoes', shoes['faces'][shod], shoes['face_uvs'][shod], shoes['uvs'], fitted['shoes'], src.carried(shoes), down)


def strap(k, side):
    """A strap of the pack, laid on whatever he has on: over the shoulder, down the chest, and
    back under the arm."""
    lay = []
    for n, p in (('suit', suit), ('field', field)):
        body = src.carried(p)[:, [BONES.index(b) for b in ('chest', 'belly', 'hips', 'neck', 'clavicle.R', 'clavicle.L')]].sum(1)
        lay.append(site(fitted[n][k], k)[body > 0.55])
    lay = np.concatenate(lay)
    top = bones[k]['upper.R'][0][1]
    line = []
    for a in np.linspace(205, -28, 40):  # round the shoulder, from the back
        d = np.array([np.cos(np.radians(a)), np.sin(np.radians(a))])
        z = side * (0.098 + 0.045 * np.clip((40 - a) / 68, 0, 1) ** 2)
        q = lay[np.abs(lay[:, 2] - z) < 0.022][:, :2] - [0, top - 0.12]
        r = q @ d
        r = r[np.abs(q @ [-d[1], d[0]]) < 0.022]
        line.append((np.array([0, top - 0.12, z]), np.array([*d, 0.0]), r.max() if len(r) else np.nan))
    for a in np.linspace(48, 172, 18):  # and round the ribs
        y = top - 0.215 - 0.05 * (a - 48) / 124
        d = np.array([np.cos(np.radians(a)), side * np.sin(np.radians(a))])
        q = lay[np.abs(lay[:, 1] - y) < 0.025][:, [0, 2]]
        r = q @ d
        r = r[np.abs(q @ [-d[1], d[0]]) < 0.03]
        line.append((np.array([0, y, 0]), np.array([d[0], 0, d[1]]), r.max() if len(r) else np.nan))
    r = np.array([l[2] for l in line])
    r = np.interp(np.arange(len(r)), np.flatnonzero(~np.isnan(r)), r[~np.isnan(r)])
    pad = np.pad(r, 3, mode='edge')
    r = np.median(np.stack([pad[i:i + len(r)] for i in range(7)]), 0)
    at = np.array([o + d * (x + 0.007) for (o, d, _), x in zip(line, r)])
    way = np.array([l[1] for l in line])
    for _ in range(6):
        at[1:-1] = (at[:-2] + 2 * at[1:-1] + at[2:]) / 4
        way[1:-1] = (way[:-2] + 2 * way[1:-1] + way[2:]) / 4
    along = np.gradient(at, axis=0)
    along /= np.linalg.norm(along, axis=1, keepdims=True)
    way -= along * (way * along).sum(1, keepdims=True)
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    across = np.cross(along, way)
    w, h = 0.018, 0.009
    ring = [(-w, -0.004), (-w, h * 0.6), (-w * 0.7, h), (w * 0.7, h), (w, h * 0.6), (w, -0.004)]
    return np.stack([at + across * a + way * b for a, b in ring], 1).reshape(-1, 3)


straps = {k: np.concatenate([strap(k, 1), strap(k, -1)]) for k in KINDS}
rows = len(straps['man']) // 12
quads = np.array([
    [s * rows * 6 + a * 6 + b, s * rows * 6 + a * 6 + (b + 1) % 6, s * rows * 6 + (a + 1) * 6 + (b + 1) % 6, s * rows * 6 + (a + 1) * 6 + b]
    for s in (0, 1) for a in range(rows - 1) for b in range(6)
])
back = lambda p, k: np.stack([-p[:, 2], p[:, 1], p[:, 0]], 1) / unit[k] + [0, soles[k], 0]
lengthwise = np.stack([np.tile(np.arange(6) / 5, rows * 2), np.repeat(np.tile(np.linspace(0, 1, rows), 2), 6)], 1)
out_ward = normals(straps['man'], quads)
middle_of = straps['man'].reshape(-1, 6, 3).mean(1).repeat(6, 0)
if (out_ward * (straps['man'] - middle_of)).sum() < 0:
    quads = quads[:, ::-1]
add('straps', quads, quads, lengthwise, {k: back(straps[k], k) for k in KINDS}, rigid(rows * 12, 'chest'))

for name, pack, bone in (
    ('eyes', 'eyes_low-poly', 'head'), ('brows', 'eyebrows_eyebrow001', 'head'),
    ('lashes', 'eyelashes_eyelashes01', None), ('hair', 'hair_short01', 'head'), ('hat', 'hat_fedora01', 'hat'),
):
    p = src.pack(pack)
    v = {k: src.fit(p, b) for k, b in bodies.items()}
    under = None
    if name == 'hair':  # what a hat will flatten: all above its brim
        hat = src.fit(src.pack('hat_fedora01'), bodies['man'])
        ahead = (v['man'][:, 2] - hat[:, 2].min()) / np.ptp(hat[:, 2])
        edge = hat[hat[:, 1] < np.percentile(hat[:, 1], 45)]
        slope, level = np.polyfit((edge[:, 2] - hat[:, 2].min()) / np.ptp(hat[:, 2]), edge[:, 1], 1)
        under = np.clip((v['man'][:, 1] - level - slope * ahead) / 0.15, -1, 1)
    w = rigid(len(p['refs']), bone) if bone else src.carried(p)
    if name == 'hat':  # a wider brim, against the sun
        for k in KINDS:
            c = v[k].mean(0)
            out_ = v[k] - c
            far = np.hypot(out_[:, 0] / np.ptp(v[k][:, 0]), out_[:, 2] / np.ptp(v[k][:, 2])) * 2
            low = (c[1] + 0.12 - v[k][:, 1]).clip(0, 0.2) / 0.2
            wide = 1 + 0.5 * low * ((far - 0.62) / 0.38).clip(0, 1)
            v[k][:, [0, 2]] = c[[0, 2]] + out_[:, [0, 2]] * wide[:, None]
    add(name, p['faces'], p['face_uvs'], p['uvs'], v, w, under)

# ---------- one file ----------
blocks, offset, parts = [], 0, []
REACH = 1.2  # metres either way from the middle


def block(a, kind):
    global offset
    raw = np.ascontiguousarray(a).astype(kind).tobytes()
    raw += b'\0' * (-len(raw) % 4)
    here = offset
    blocks.append(raw)
    offset += len(raw)
    return here


whole = lambda p: np.round((p - [0, 0.9, 0]) / REACH * 32767).clip(-32767, 32767)
for m in meshes:
    n = len(m['uv'])
    assert n < 65536 and np.abs(m['position']['man'] - [0, 0.9, 0]).max() < REACH
    parts.append({
        'name': m['name'], 'vertices': n, 'indices': len(m['index']),
        **{k: block(whole(m['position'][k]), '<i2') for k in KINDS},
        **{k + 'Normal': block(np.round(m['normal'][k] * 127), 'i1') for k in KINDS},
        'uv': block(np.round(m['uv'].clip(0, 1) * 65535), '<u2'),
        'bones': block(m['bones'], 'u1'), 'share': block(m['share'], 'u1'),
        'along': block(np.round(m['along'].clip(-1.5, 1.5) * 80), 'i1'),
        'index': block(m['index'], '<u2'),
    })
    print(f"{m['name']:9} {n:6} points {len(m['index']) // 3:6} triangles")
head = {
    'reach': REACH, 'middle': 0.9, 'parts': parts, 'bones': BONES,
    'rest': {k: [[round(float(x), 5) for x in (*bones[k][b][0], *quaternion(bones[k][b][1]))] for b in BONES] for k in KINDS},
}
raw = json.dumps(head, separators=(',', ':')).encode()
raw += b' ' * (-len(raw) % 4)
with tempfile.TemporaryDirectory() as aside:
    with open(f'{aside}/model.raw', 'wb') as f:
        f.write(len(raw).to_bytes(4, 'little') + raw + b''.join(blocks))
    # packed small, and again with fewer triangles for phones
    here = os.path.dirname(os.path.abspath(__file__))
    subprocess.run(['node', f'{here}/lighten.mjs', f'{aside}/model.raw', os.path.abspath(out)], check=True)

# ---------- pictures ----------
tex = lambda n: Image.open(f'{assets}/textures/{n}')


def save(im, name, size, quality=82, small=None):
    """Once whole and once for phones, at half the size unless `small` says otherwise (0: not at all)."""
    small = size // 2 if small is None else small
    for where, wide in ((out, size), (f'{out}/s', small)):
        if wide:
            im.resize((wide, wide), Image.LANCZOS).save(f'{where}/{name}.webp', quality=quality, method=6)


def pale(im, keep=0.0, level=0.86):
    """Cloth with its colour taken out, folds and wear left in, to be dyed on the site."""
    a = np.asarray(im.convert('RGB')).astype(float) / 255
    grey = a.mean(2)
    wide = np.asarray(Image.fromarray((grey * 255).astype('u1')).filter(ImageFilter.GaussianBlur(220))).astype(float) / 255
    even = grey / np.maximum(wide, 0.04) * level
    return Image.fromarray((even.clip(0, 1) * 255).astype('u1'))


face = np.asarray(tex('skin_young_asian_male_bare.jpg').convert('RGB')).astype(float) / 255
linear = face ** 2.2
warm = np.array([0.6, 0.425, 0.31]) ** 2.2  # brown skin: the photograph's own shades, laid over this
mean = np.median(linear.reshape(-1, 3), 0)
brown = (warm * (linear / mean) ** np.array([0.85, 1.0, 1.05])).clip(0, 1) ** (1 / 2.2)
save(Image.fromarray((brown * 255).astype('u1')), 'skin', 2048, 84)

one = np.asarray(tex('outfit_male_casualsuit01.jpg').convert('RGB'))
save(pale(tex('outfit_male_casualsuit01.jpg')), 'suit', 1024)
save(pale(tex('outfit_male_casualsuit05.jpg')), 'jacket', 1024)
save(pale(tex('outfit_fedora01.jpg'), level=0.8), 'hat', 512)
save(tex('outfit_shoes01.jpg').convert('RGB'), 'shoes', 512)
for n, name, size in (('male_casualsuit01', 'suit', 1024), ('male_casualsuit05', 'jacket', 1024), ('shoes01', 'shoes', 512), ('fedora01', 'hat', 512)):
    save(tex(f'outfit_{n}_normal.jpg').convert('RGB'), name + '-n', size, 86, None if size > 512 else 0)
save(tex('hair_short01.png').convert('RGBA'), 'hair', 512, 80, 384)
save(tex('eyebrows_eyebrow001.png').convert('RGBA'), 'brows', 256)
save(tex('eyelashes_eyelashes01.png').convert('RGBA'), 'lashes', 256)
save(tex('eyes_darkbrown.png').convert('RGB'), 'eyes', 256, 88)
for where in (out, f'{out}/s'):
    print(where, sum(f.stat().st_size for f in os.scandir(where) if f.is_file()) // 1024, 'KB')
