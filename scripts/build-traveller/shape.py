"""Shapes the traveller: one mesh as a grown man and as a boy, his clothes fitted to both, and the
few bones the walk needs. Everything read here is MakeHuman's, released under CC0 1.0.

MakeHuman axes: +y up, +z forward, +x his left, in decimetres.
The site's axes: +x forward, +y up, +z his right, in metres."""

import gzip
import json
import os

import numpy as np

BONES = ['hips', 'belly', 'chest', 'neck', 'head', 'lids', 'hat'] + [
    f'{part}.{side}'
    for side in 'RL'
    for part in ('clavicle', 'upper', 'fore', 'hand', 'fingers', 'tips', 'thumb', 'thigh', 'shin', 'foot', 'toes')
]
ETHNIC = {'caucasian': 0.6, 'african': 0.28, 'asian': 0.12}


def bone_for(name):
    """Which of the walk's few bones carries what one of MakeHuman's 163 did."""
    base, _, side = name.partition('.')
    if base == 'root' or base.startswith('pelvis') or base == 'spine05':
        return 'hips'
    if base in ('spine04', 'spine03'):
        return 'belly'
    if base in ('spine02', 'spine01', 'breast'):
        return 'chest'
    if base in ('neck01', 'neck02'):
        return 'neck'
    if base.startswith('orbicularis03'):
        return 'lids'
    for start, bone in (
        ('clavicle', 'clavicle'), ('shoulder', 'clavicle'), ('upperarm', 'upper'), ('lowerarm', 'fore'),
        ('wrist', 'hand'), ('metacarpal', 'hand'), ('finger1-1', 'hand'), ('finger1', 'thumb'),
        ('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'toes'),
    ):
        if base.startswith(start):
            return f'{bone}.{side}'
    if base.startswith('finger'):
        return f"{'fingers' if base.endswith('-1') else 'tips'}.{side}"
    return 'head'


class Source:
    def __init__(self, app, assets):
        self.data = os.path.join(app, 'makehuman/data')
        self.assets = assets
        verts, uvs, faces, face_uvs = [], [], [], []
        group = ''
        for line in open(os.path.join(self.data, '3dobjs/base.obj')):
            p = line.split()
            if not p:
                continue
            if p[0] == 'v':
                verts.append([float(x) for x in p[1:4]])
            elif p[0] == 'vt':
                uvs.append([float(x) for x in p[1:3]])
            elif p[0] == 'g':
                group = p[1]
            elif p[0] == 'f' and group == 'body':
                corners = [c.split('/') for c in p[1:]]
                faces.append([int(c[0]) - 1 for c in corners])
                face_uvs.append([int(c[1]) - 1 for c in corners])
        self.verts = np.array(verts)
        self.uvs = np.array(uvs)
        self.faces, self.face_uvs = np.array(faces), np.array(face_uvs)
        self.skeleton = json.load(open(os.path.join(self.data, 'rigs/default.mhskel')))
        self.weights = np.zeros((len(verts), len(BONES)))
        for bone, pairs in json.load(open(os.path.join(self.data, 'rigs/default_weights.mhw')))['weights'].items():
            column = BONES.index(bone_for(bone))
            for v, w in pairs:
                self.weights[int(v), column] += w

    def target(self, path):
        out = np.zeros_like(self.verts)
        for line in open(os.path.join(self.data, 'targets', path + '.target')):
            p = line.split()
            if len(p) == 4 and p[0] != '#':
                out[int(p[0])] = [float(x) for x in p[1:]]
        return out

    def person(self, age, muscle, weight, extra):
        v = self.verts.copy()
        for name, share in ETHNIC.items():
            v += share * self.target(f'macrodetails/{name}-male-{age}')
        for m, ms in muscle.items():
            for w, ws in weight.items():
                v += ms * ws * self.target(f'macrodetails/universal-male-{age}-{m}muscle-{w}weight')
        for path, amount in extra.items():
            v += amount * self.target(path)
        return v

    def joint(self, v, name):
        return v[self.skeleton['joints'][name]].mean(0)

    def pack(self, name):
        b = gzip.decompress(open(os.path.join(self.assets, 'proxies', name + '.pack'), 'rb').read())
        n = int.from_bytes(b[4:8], 'little')
        head = json.loads(b[8:8 + n])
        size = sum(a['length'] * (1 if a['type'] == 'Uint8Array' else 4) for a in head['arrays'])
        last = head['arrays'][-1]
        start = len(b) - (last['offset'] + last['length'] * 4)
        assert 0 <= start - 8 - n < 8 and size <= len(b)
        kinds = {'Uint32Array': '<u4', 'Float32Array': '<f4', 'Uint8Array': 'u1'}
        out = {a['name']: np.frombuffer(b, kinds[a['type']], a['length'], start + a['offset']) for a in head['arrays']}
        for k in ('refs', 'weights', 'offsets'):
            out[k] = out[k].reshape(-1, 3)
        out['uvs'] = out['uvs'].reshape(-1, 2)
        assert (out['faceSizes'] == 4).all()
        out['faces'] = out['faceVerts'].reshape(-1, 4).astype(int)
        out['face_uvs'] = out['faceUVs'].reshape(-1, 4).astype(int)
        out['scale'] = head['meta']['scale']
        return out

    def fit(self, pack, v):
        """Lay something made for MakeHuman's body on this one."""
        scale = [abs(v[a][i] - v[b][i]) / d for i, (a, b, d) in enumerate(pack['scale'])]
        return (v[pack['refs']] * pack['weights'][..., None]).sum(1) + pack['offsets'] * scale

    def carried(self, pack):
        w = (self.weights[pack['refs']] * pack['weights'][..., None]).sum(1).clip(0)
        return w / w.sum(1, keepdims=True)


def normals(v, faces):
    n = np.zeros_like(v)
    a, b, c, d = (v[faces[:, i]] for i in range(4))
    face = np.cross(c - a, d - b)
    for i in range(4):
        np.add.at(n, faces[:, i], face)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def islands(count, faces):
    """Which connected piece of a mesh each face belongs to."""
    parent = np.arange(count)

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for f in faces:
        r = find(f[0])
        for i in f[1:]:
            parent[find(i)] = r
    return np.array([find(f[0]) for f in faces])
