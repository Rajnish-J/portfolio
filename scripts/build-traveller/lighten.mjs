/* Packs what build.py modelled, and makes the phone's lighter copy of it.
   node lighten.mjs <model.raw> <out> (build.py runs it)

   The file is one deflate stream of the header and then every block, in the header's order, each
   kept as the step from the vertex before, one channel at a time and low bytes before high: runs
   of small numbers, which deflate far better. `unpack` in lib/journey-3d/person.ts undoes it. */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'

const [, , from, out] = process.argv
/* What each block holds: its name, numbers to a vertex, and how they are kept. */
const BLOCKS = [
  ['man', 3, Int16Array],
  ['boy', 3, Int16Array],
  ['manNormal', 3, Int8Array],
  ['boyNormal', 3, Int8Array],
  ['uv', 2, Uint16Array],
  ['bones', 4, Uint8Array],
  ['share', 4, Uint8Array],
  ['along', 1, Int8Array],
  ['index', 1, Uint16Array],
]
/* How much of each part phones keep. Hair is cards, and the small parts of the face are few. */
const KEEP = {
  skin: 0.5,
  shins: 0.4,
  arms: 0.4,
  shirt: 0.36,
  trousers: 0.34,
  jacket: 0.5,
  shoes: 0.3,
  straps: 0.4,
  hat: 0.5,
}

function read(raw) {
  const length = raw.readUInt32LE(0)
  const head = JSON.parse(raw.subarray(4, 4 + length).toString())
  const parts = head.parts.map((p) => {
    const part = { name: p.name }
    for (const [key, each, Kind] of BLOCKS) {
      const n = (key === 'index' ? p.indices : p.vertices) * each
      const at = 4 + length + p[key]
      part[key] = new Kind(
        Uint8Array.from(raw.subarray(at, at + n * Kind.BYTES_PER_ELEMENT)).buffer,
      )
    }
    return part
  })
  return { head, parts }
}

function pack({ head, parts }, file) {
  const blocks = []
  let offset = 0
  const rows = parts.map((part) => {
    const row = { name: part.name, vertices: part.along.length, indices: part.index.length }
    for (const [key, each, Kind] of BLOCKS) {
      const a = part[key]
      const wide = Kind.BYTES_PER_ELEMENT
      const n = a.length / each
      const bytes = new Uint8Array(a.length * wide)
      for (let c = 0; c < each; c++) {
        let before = 0
        for (let i = 0; i < n; i++) {
          const v = a[i * each + c] - (key === 'boy' ? part.man[i * each + c] : 0)
          const step = v - before
          before = v
          for (let b = 0; b < wide; b++) bytes[b * a.length + c * n + i] = step >> (8 * b)
        }
      }
      row[key] = offset // where it goes once unpacked, on a multiple of four
      offset += Math.ceil(bytes.length / 4) * 4
      blocks.push(bytes)
    }
    return row
  })
  const text = Buffer.from(JSON.stringify({ ...head, size: offset, parts: rows }))
  const length = Buffer.alloc(4)
  length.writeUInt32LE(text.length)
  const packed = deflateSync(Buffer.concat([length, text, ...blocks]), { level: 9, memLevel: 9 })
  writeFileSync(file, packed)
  const triangles = rows.reduce((sum, r) => sum + r.indices / 3, 0)
  console.log(file, triangles, 'triangles', packed.length >> 10, 'KB')
}

/* Fewer triangles between points that are all still where they were, so bones, hems and the boy's
   shape go on working. */
function lighten(part, head) {
  const keep = KEEP[part.name] ?? 1
  const n = part.along.length
  let index = Uint32Array.from(part.index)
  if (keep < 1) {
    const scale = head.reach / 32767
    const at = Float32Array.from(part.man, (v) => v * scale)
    const WIDE = 12
    const more = new Float32Array(n * WIDE)
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) {
        more[i * WIDE + c] = part.manNormal[i * 3 + c] / 127
        more[i * WIDE + 3 + c] = part.boyNormal[i * 3 + c] / 127
        more[i * WIDE + 6 + c] = (part.boy[i * 3 + c] - part.man[i * 3 + c]) * scale
      }
      more[i * WIDE + 9] = part.uv[i * 2] / 65535
      more[i * WIDE + 10] = part.uv[i * 2 + 1] / 65535
      more[i * WIDE + 11] = part.along[i] / 80
    }
    const weights = [0.4, 0.4, 0.4, 0.2, 0.2, 0.2, 2, 2, 2, 1, 1, 0.5]
    const target = Math.round((part.index.length / 3) * keep) * 3
    const thin = (locked, most = 1) => {
      index = MeshoptSimplifier.simplifyWithAttributes(
        index,
        at,
        3,
        more,
        WIDE,
        weights,
        locked,
        target,
        most,
        ['LockBorder'],
      )[0]
    }
    if (part.name === 'skin') {
      // the back of the head goes first, as far as it doesn't show; then the face and hands too
      const skull = head.bones.indexOf('head')
      const front = head.rest.man[skull][0]
      thin(
        Uint8Array.from({ length: n }, (_, i) => (at[i * 3] > front ? 1 : 0)),
        0.003,
      )
    }
    thin(null)
  }
  const [remap, unique] = MeshoptSimplifier.compactMesh(index)
  const less = { name: part.name, index: Uint16Array.from(index) }
  for (const [key, each, Kind] of BLOCKS) {
    if (key === 'index') continue
    less[key] = new Kind(unique * each)
    for (let i = 0; i < n; i++)
      if (remap[i] !== 0xffffffff)
        for (let c = 0; c < each; c++) less[key][remap[i] * each + c] = part[key][i * each + c]
  }
  console.log(part.name.padEnd(9), part.index.length / 3, '->', index.length / 3)
  return less
}

await MeshoptSimplifier.ready
const model = read(readFileSync(from))
pack(model, `${out}/traveller.bin`)
mkdirSync(`${out}/s`, { recursive: true })
pack(
  { head: model.head, parts: model.parts.map((p) => lighten(p, model.head)) },
  `${out}/s/traveller.bin`,
)
