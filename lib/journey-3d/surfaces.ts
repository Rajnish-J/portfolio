/* What things are made of: photographs of ground, rock, bark, stone, leaves and sky, which
   everything modelled in code is dressed in. Where they came from is in public/journey/tex.

   All but the skies were evened out to the same middle grey before they were saved, keeping their
   grain and their small differences of hue. The colour is still the palette's to give, so one set
   serves day and night: multiply by EVEN and by the colour wanted. */

import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RGBAFormat,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
} from 'three'

export const EVEN = 5 // one over the grey they were evened out to

/* Whether there is power to spare for the finest of the stone and the ground. Set as the scene is
   made, before any of it is drawn, and read by whatever writes a shader. */
export const detail = { full: true }

const FROM = '/journey/tex/'
const REPEATED = ['bark', 'floor', 'litter', 'path', 'rock', 'stone', 'wall'] as const
const NORMALS = ['floor-n', 'path-n', 'rock-n', 'stone-n', 'wall-n'] as const
const SKIES = ['sky-day', 'sky-storm', 'sky-gold', 'sky-dusk'] as const
export type SkyName = (typeof SKIES)[number]
type Name = (typeof REPEATED)[number] | (typeof NORMALS)[number] | SkyName | 'leaves' | 'grain'

/* Filled by loadSurfaces(), and handed to materials as they are: every use is the same uniform. */
export const surfaces = Object.fromEntries(
  [...REPEATED, ...NORMALS, ...SKIES, 'leaves', 'grain'].map((name) => [name, { value: null }]),
) as unknown as Record<Name, { value: Texture }>

export async function bitmap(file: string, flip = true) {
  const response = await fetch(file)
  if (!response.ok) throw new Error(`${file}: ${response.status}`)
  return createImageBitmap(await response.blob(), {
    imageOrientation: flip ? 'flipY' : 'none',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  })
}

/* Leaves are kept as a colour and a cut-out, since a picture saved with both loses the colour
   wherever it is clear, and every edge would then show dark. */
async function leaves(from: string) {
  const [colour, shape] = await Promise.all([
    bitmap(`${from}leaves.webp`, false),
    bitmap(`${from}leaves-cut.webp`, false),
  ])
  const { width, height } = colour
  const read = (image: ImageBitmap) => {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(image, 0, 0)
    image.close()
    return g.getImageData(0, 0, width, height).data
  }
  const pixels = read(colour),
    cut = read(shape)
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = cut[i - 1]
  const texture = new DataTexture(new Uint8Array(pixels.buffer), width, height, RGBAFormat)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  return texture
}

/* Four soft noises in one, coarse to fine, meeting themselves at the edges. Ground and stone ask
   it for their patches: working the same out from scratch at every pixel cost more than any
   picture. */
function grain() {
  const size = 256
  const data = new Uint8Array(size * size * 4)
  const cells = [16, 23, 37, 61]
  cells.forEach((n, k) => {
    const dice = new Float32Array(n * n)
    for (let i = 0; i < dice.length; i++) {
      const s = Math.sin((i + 1) * (12.9898 + k * 7.1)) * 43758.5453
      dice[i] = s - Math.floor(s)
    }
    const at = (x: number, y: number) => dice[(y % n) * n + (x % n)]
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (x / size) * n,
          v = (y / size) * n
        const i = Math.floor(u),
          j = Math.floor(v)
        const f = (t: number) => t * t * (3 - 2 * t)
        const a = f(u - i),
          b = f(v - j)
        const top = at(i, j) * (1 - a) + at(i + 1, j) * a,
          low = at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a
        data[(y * size + x) * 4 + k] = (top * (1 - b) + low * b) * 255
      }
  })
  const texture = new DataTexture(data, size, size, RGBAFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

let loading: Promise<void> | null = null
/* Fetched once for the page, however often the scene is set up. */
export function loadSurfaces(heavy: boolean) {
  detail.full = heavy
  const from = heavy ? FROM : `${FROM}s/`
  loading ??= (async () => {
    surfaces.grain.value = grain()
    const picture = async (name: Name, kind: 'colour' | 'normal' | 'sky') => {
      const texture = new Texture(await bitmap(`${from}${name}.webp`))
      texture.flipY = false
      texture.colorSpace = kind === 'colour' ? SRGBColorSpace : NoColorSpace
      texture.wrapS = RepeatWrapping
      texture.wrapT = kind === 'sky' ? ClampToEdgeWrapping : RepeatWrapping
      texture.generateMipmaps = kind !== 'sky'
      texture.minFilter = kind === 'sky' ? LinearFilter : LinearMipmapLinearFilter
      texture.anisotropy = kind === 'colour' && heavy ? 4 : 1
      texture.needsUpdate = true
      surfaces[name].value = texture
    }
    await Promise.all([
      ...REPEATED.map((name) => picture(name, 'colour')),
      ...NORMALS.map((name) => picture(name, 'normal')),
      ...SKIES.map((name) => picture(name, 'sky')),
      leaves(from).then((texture) => {
        texture.anisotropy = heavy ? 2 : 1
        texture.needsUpdate = true
        surfaces.leaves.value = texture
      }),
    ])
  })().catch((error) => {
    loading = null // so that a later visit can try again
    throw error
  })
  return loading
}
