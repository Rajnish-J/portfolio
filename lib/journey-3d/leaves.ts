/* The leaves themselves, drawn once at load into a single texture that every plant is cut from.
   They are painted in greys: each plant brings its own green, and `BRIGHT` puts back the light
   that painting in greys takes out. Colour runs on past every edge, so no outline goes dark. */

import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  SRGBColorSpace,
} from 'three'
import { mix, rnd } from './path'

export const BRIGHT = 1.65

/* Where each drawing is, as left, top, right, bottom in 0..1. */
type Cell = readonly [number, number, number, number]
export const CELLS = {
  broad: [0, 0, 0.5, 0.5],
  fine: [0.5, 0, 1, 0.5],
  palm: [0, 0.5, 0.25, 1],
  fern: [0.25, 0.5, 0.5, 1],
  blade: [0.5, 0.5, 0.75, 1],
  grass: [0.75, 0.5, 1, 0.875],
  bark: [0.75, 0.875, 0.94, 1],
  plain: [0.95, 0.89, 0.99, 0.985],
} satisfies Record<string, Cell>
export type Leaf = keyof typeof CELLS

const EDGE = 0.008 // clear space kept round each drawing
/* A point in a drawing: `u` across it, `v` up from its foot. */
export function on(leaf: Leaf, u: number, v: number): [number, number] {
  const [l, t, r, b] = CELLS[leaf]
  return [mix(l + EDGE, r - EDGE, u), mix(b - EDGE, t + EDGE, v)]
}

type Pens = { ink: CanvasRenderingContext2D; cut: CanvasRenderingContext2D }

function paint(size: number) {
  const pen = () => {
    const c = document.createElement('canvas')
    c.width = c.height = size
    return c.getContext('2d', { willReadFrequently: true })!
  }
  const pens: Pens = { ink: pen(), cut: pen() }
  const { ink, cut } = pens
  const both = [ink, cut]
  ink.fillStyle = '#8c9080'
  ink.fillRect(0, 0, size, size)
  cut.fillStyle = '#000'
  cut.fillRect(0, 0, size, size)
  const grey = (t: number, warm = 0) => {
    const v = Math.round(Math.max(0, Math.min(1, t)) * 255)
    return `rgb(${Math.min(255, v + warm)},${Math.min(255, v + warm * 0.5)},${Math.max(0, v - 12 - warm)})`
  }
  /* Draw in a cell as if it were a unit square with its foot at the bottom. */
  const within = (leaf: Leaf, draw: (w: number, h: number) => void) => {
    const [l, t, r, b] = CELLS[leaf]
    const w = (r - l - EDGE * 2) * size,
      h = (b - t - EDGE * 2) * size
    both.forEach((g) => {
      g.save()
      g.beginPath()
      g.rect((l + EDGE / 2) * size, (t + EDGE / 2) * size, w + EDGE * size, h + EDGE * size)
      g.clip()
      g.translate((l + EDGE) * size, (b - EDGE) * size)
      g.scale(1, -1)
    })
    draw(w, h)
    both.forEach((g) => g.restore())
  }

  /* One leaf: pointed, creased down the middle, one half turned a little from the light. */
  const leaf = (x: number, y: number, len: number, wide: number, angle: number, tone: number) => {
    const half = (g: CanvasRenderingContext2D, s: number) => {
      g.moveTo(0, 0)
      g.bezierCurveTo(len * 0.18, wide * s, len * 0.62, wide * 0.92 * s, len, 0)
    }
    both.forEach((g) => {
      g.save()
      g.translate(x, y)
      g.rotate(angle)
    })
    cut.fillStyle = '#fff'
    cut.beginPath()
    half(cut, 1)
    half(cut, -1)
    cut.fill()
    for (const s of [1, -1]) {
      const g = ink.createLinearGradient(0, 0, len, 0)
      const t = tone * (s > 0 ? 1.06 : 0.86)
      g.addColorStop(0, grey(t * 0.72))
      g.addColorStop(0.55, grey(t))
      g.addColorStop(1, grey(t * 1.12, 10))
      ink.fillStyle = g
      ink.beginPath()
      half(ink, s)
      ink.fill()
    }
    ink.strokeStyle = grey(tone * 1.35)
    ink.lineWidth = Math.max(0.6, wide * 0.09)
    ink.beginPath()
    ink.moveTo(0, 0)
    ink.lineTo(len * 0.94, 0)
    ink.stroke()
    if (wide > size * 0.012) {
      ink.globalAlpha = 0.35
      ink.lineWidth *= 0.6
      for (let k = 1; k < 6; k++)
        for (const s of [1, -1]) {
          ink.beginPath()
          ink.moveTo(len * k * 0.14, 0)
          ink.lineTo(len * (k * 0.14 + 0.13), wide * 0.55 * s)
          ink.stroke()
        }
      ink.globalAlpha = 1
    }
    both.forEach((g) => g.restore())
  }
  const line = (points: [number, number][], width: number, tone: number) =>
    both.forEach((g) => {
      g.strokeStyle = g === cut ? '#fff' : grey(tone)
      g.lineWidth = width
      g.lineCap = 'round'
      g.beginPath()
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.stroke()
    })

  /* A spray: twigs from the middle outward, the leaves on them darkest at the back. */
  const spray = (cell: Leaf, count: number, length: number, plump: number, seed: number) =>
    within(cell, (w, h) => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + rnd(seed + i) * 0.5
        line(
          [
            [w / 2, h / 2],
            [w * (0.5 + 0.34 * Math.cos(a)), h * (0.5 + 0.34 * Math.sin(a))],
          ],
          w * 0.008,
          0.36,
        )
      }
      for (let i = 0; i < count; i++) {
        const front = i / count
        const a = rnd(seed + i * 1.7) * Math.PI * 2,
          r = Math.sqrt(rnd(seed + i * 2.9)) * 0.36
        const len = w * length * mix(0.75, 1.2, rnd(seed + i * 4.1))
        const x = w * (0.5 + r * Math.cos(a)),
          y = h * (0.5 + r * Math.sin(a))
        // never past the edge of the drawing, or the leaf would be cut off square
        const room = Math.min(len, w * 0.49 - Math.hypot(x - w / 2, y - h / 2))
        leaf(
          x,
          y,
          room,
          room * plump,
          a + (rnd(seed + i * 5.3) - 0.5) * 1.7,
          mix(0.34, 0.68, front) * mix(0.86, 1.14, rnd(seed + i * 7.9)),
        )
      }
    })
  spray('broad', 74, 0.17, 0.25, 3)
  spray('fine', 170, 0.115, 0.23, 71)

  /* Fronds stand upright, rib up the middle. */
  within('palm', (w, h) => {
    const N = 44
    for (let i = 0; i < N; i++) {
      const t = i / N
      const reach = w * 0.62 * Math.pow(Math.sin(Math.PI * mix(0.13, 0.985, t)), 0.7)
      for (const s of [1, -1]) {
        const lean = mix(0.42, 1.02, t) + (rnd(i * 3.3 + s) - 0.5) * 0.16
        const len = Math.min(reach, (w * 0.49) / Math.cos(lean), h * (1 - t) * 1.05 + w * 0.05)
        leaf(
          w / 2,
          h * (0.02 + 0.93 * t),
          len,
          w * 0.028,
          s > 0 ? lean : Math.PI - lean,
          mix(0.46, 0.68, rnd(i * 1.9 + s)),
        )
      }
    }
    line(
      [
        [w / 2, 0],
        [w / 2, h * 0.96],
      ],
      w * 0.024,
      0.74,
    )
  })
  within('fern', (w, h) => {
    const N = 25
    for (let i = 0; i < N; i++) {
      const t = i / N
      const reach = w * 0.47 * Math.pow(1 - t, 0.75) * Math.min(1, 0.45 + t * 4)
      const y = h * (0.05 + 0.92 * t)
      for (const s of [1, -1]) {
        const lean = 0.3 + (rnd(i + s) - 0.5) * 0.1
        const tone = mix(0.44, 0.66, rnd(i * 2.3 + s))
        const steps = Math.max(3, Math.round((reach / w) * 26))
        line(
          [
            [w / 2, y],
            [w / 2 + s * reach * Math.cos(lean), y + reach * Math.sin(lean)],
          ],
          w * 0.009,
          tone * 0.8,
        )
        for (let k = 0; k < steps; k++) {
          const u = k / steps
          for (const side of [1, -1])
            leaf(
              w / 2 + s * reach * u * Math.cos(lean),
              y + reach * u * Math.sin(lean),
              h * 0.026 * (1 - u * 0.65),
              h * 0.012,
              (s > 0 ? lean : Math.PI - lean) + side * s * 1.0,
              tone * mix(0.9, 1.1, u),
            )
        }
      }
    }
    line(
      [
        [w / 2, 0],
        [w / 2, h * 0.97],
      ],
      w * 0.02,
      0.5,
    )
  })

  /* A broad blade: veins running out from the rib, and torn between them by the wind. */
  within('blade', (w, h) => {
    const side = (t: number) => w * 0.47 * Math.pow(Math.sin(Math.PI * mix(0.05, 1, t)), 0.62)
    both.forEach((g) => {
      g.beginPath()
      for (let k = 0; k <= 40; k++) g.lineTo(w / 2 + side(k / 40), (h * k) / 40)
      for (let k = 40; k >= 0; k--) g.lineTo(w / 2 - side(k / 40), (h * k) / 40)
      g.fillStyle = g === cut ? '#fff' : grey(0.58)
      g.fill()
    })
    ink.save()
    ink.beginPath()
    ink.rect(w / 2, 0, w / 2, h)
    ink.fillStyle = 'rgba(30,34,20,0.16)'
    ink.fill()
    ink.restore()
    for (let k = 0; k < 74; k++) {
      const y = h * (k / 70 - 0.03)
      for (const s of [1, -1]) {
        ink.strokeStyle = k % 2 ? 'rgba(246,250,226,0.30)' : 'rgba(26,32,18,0.24)'
        ink.lineWidth = h * 0.0042
        ink.beginPath()
        ink.moveTo(w / 2, y)
        ink.quadraticCurveTo(w / 2 + s * w * 0.28, y + h * 0.03, w / 2 + s * w * 0.5, y + h * 0.085)
        ink.stroke()
      }
    }
    cut.fillStyle = '#000'
    for (const [t, s, deep] of [
      [0.3, 1, 0.5],
      [0.52, -1, 0.66],
      [0.66, 1, 0.42],
      [0.78, -1, 0.4],
    ]) {
      const y = h * t
      cut.beginPath()
      cut.moveTo(w / 2 + s * w * 0.5 * (1 - deep), y - h * 0.045 * deep)
      cut.lineTo(w / 2 + s * w * 0.52, y + h * 0.028)
      cut.lineTo(w / 2 + s * w * 0.52, y + h * 0.052)
      cut.fill()
    }
    line(
      [
        [w / 2, 0],
        [w / 2, h * 0.985],
      ],
      w * 0.034,
      0.84,
    )
  })

  /* A tuft of grass, as wide as it is tall, its blades bowing outward. */
  within('grass', (w, h) => {
    const N = 46
    for (let i = 0; i < N; i++) {
      const out = rnd(i * 2.3) * 2 - 1,
        tall = h * mix(0.34, 0.97, rnd(i * 4.7)) * (1 - 0.5 * out * out)
      const x = w * (0.5 + out * 0.17),
        tip = w * (0.5 + out * 0.46 + (rnd(i * 6.1) - 0.5) * 0.06)
      const thick = w * mix(0.009, 0.017, rnd(i * 3.1))
      const tone = mix(0.52, 0.72, i / N) * mix(0.85, 1.1, rnd(i * 9.7))
      const dry = rnd(i * 8.3) > 0.8 ? 34 : 4
      both.forEach((g) => {
        g.beginPath()
        g.moveTo(x - thick, 0)
        g.quadraticCurveTo(x + (tip - x) * 0.2 - thick * 0.8, tall * 0.62, tip, tall)
        g.quadraticCurveTo(x + (tip - x) * 0.2 + thick * 0.8, tall * 0.62, x + thick, 0)
        if (g === cut) g.fillStyle = '#fff'
        else {
          const f = g.createLinearGradient(0, 0, 0, tall)
          f.addColorStop(0, grey(tone * 0.78, dry * 0.3))
          f.addColorStop(1, grey(tone * 1.15, dry))
          g.fillStyle = f
        }
        g.fill()
      })
    }
  })

  const solid = (cell: Leaf, tone: number) => {
    const [l, t, r, b] = CELLS[cell]
    both.forEach((g) => {
      g.fillStyle = g === cut ? '#fff' : grey(tone)
      g.fillRect(l * size, t * size, (r - l) * size, (b - t) * size)
    })
  }
  solid('bark', 0.56)
  within('bark', (w, h) => {
    for (let i = 0; i < 190; i++) {
      const x = w * rnd(i * 1.7),
        y = h * (rnd(i * 2.9) * 1.3 - 0.3)
      ink.strokeStyle = i % 3 ? 'rgba(34,28,18,0.30)' : 'rgba(240,236,214,0.24)'
      ink.lineWidth = w * mix(0.005, 0.022, rnd(i * 5.1))
      ink.beginPath()
      ink.moveTo(x, y)
      ink.lineTo(x + w * 0.03 * (rnd(i) - 0.5), y + h * mix(0.15, 0.6, rnd(i * 3.7)))
      ink.stroke()
    }
  })
  solid('plain', 1 / BRIGHT + 0.03)

  const colour = ink.getImageData(0, 0, size, size).data,
    shape = cut.getImageData(0, 0, size, size).data
  const out = new Uint8Array(colour)
  for (let i = 3; i < out.length; i += 4) out[i] = shape[i - 1]
  return out
}

export function leafTexture(heavy: boolean) {
  const size = heavy ? 1024 : 512
  const texture = new DataTexture(paint(size), size, size, RGBAFormat)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = heavy ? 2 : 1
  texture.needsUpdate = true
  return texture
}
