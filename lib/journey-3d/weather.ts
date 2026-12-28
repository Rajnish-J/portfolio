/* What is in the air: rain and lightning, sunbeams, ground mist, the moon and stars. */

import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Blending,
} from 'three'
import type { Mood } from './moods'
import {
  LANDMARKS,
  clamp01,
  groundY,
  mix,
  paced,
  pathZ,
  rnd,
  roadPoint,
  smooth,
  walkY,
} from './path'
import { softDisc } from './water'

const BOX = new Vector3(26, 15, 24) // the block of rain carried round with the lens

function moonTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.beginPath()
  g.arc(128, 128, 118, 0, Math.PI * 2)
  g.clip()
  g.fillStyle = '#f4f3e2'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 26; i++) {
    const r = mix(8, 40, rnd(i * 3.1) * rnd(i * 5.7))
    const x = rnd(i * 7.3) * 256,
      y = rnd(i * 2.9) * 256
    const shade = g.createRadialGradient(x, y, 0, x, y, r)
    shade.addColorStop(0, 'rgba(150,160,150,0.5)')
    shade.addColorStop(0.75, 'rgba(150,160,150,0.34)')
    shade.addColorStop(1, 'rgba(150,160,150,0)')
    g.fillStyle = shade
    g.fillRect(0, 0, 256, 256)
  }
  return new CanvasTexture(c)
}

export function createWeather(heavy: boolean, from: Vector3) {
  const group = new Group()
  const disc = softDisc()

  /* ---------- rain ---------- */
  const DROPS = heavy ? 2200 : 900
  const seeds = new Float32Array(DROPS * 6),
    ends = new Float32Array(DROPS * 2)
  for (let i = 0; i < DROPS; i++)
    for (const end of [0, 1]) {
      const k = i * 2 + end
      seeds.set([rnd(i * 1.3), rnd(i * 2.7 + 4), rnd(i * 4.1 + 9)], k * 3)
      ends[k] = end
    }
  const drops = new BufferGeometry()
  drops.setAttribute('position', new Float32BufferAttribute(seeds, 3))
  drops.setAttribute('end', new Float32BufferAttribute(ends, 1))
  const rainMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uEye: { value: new Vector3() },
      uBox: { value: BOX },
      uTint: { value: new Color() },
    },
    vertexShader: `
      attribute float end;
      uniform float uTime, uAmount;
      uniform vec3 uEye, uBox;
      varying float vFade;
      void main() {
        vec3 fall = vec3(-4.2, -17.0 - position.x * 5.0, 1.4);
        vec3 low = uEye - uBox * vec3(0.5, 0.5, 0.5);
        vec3 p = low + mod(position * uBox + fall * uTime - low, uBox);
        p -= fall * 0.026 * end;
        float away = distance(p, uEye);
        // fewer drops in light rain, and none against the lens
        vFade = smoothstep(1.2, 3.5, away) * (1.0 - smoothstep(8.0, 14.0, away))
          * step(fract(position.y * 7.31), uAmount) * mix(1.0, 0.25, end);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uTint;
      uniform float uAmount;
      varying float vFade;
      void main() {
        gl_FragColor = vec4(uTint, vFade * 0.62 * smoothstep(0.0, 0.4, uAmount));
        #include <colorspace_fragment>
      }`,
  })
  const rain = new LineSegments(drops, rainMaterial)
  rain.frustumCulled = false
  rain.renderOrder = 5
  group.add(rain)

  /* where it lands: beads jumping off the ground and the bridge around the traveller */
  const SPLASHES = heavy ? 90 : 40
  const hits = Array.from({ length: SPLASHES }, () => ({ at: new Vector3(), age: 1, life: 0 }))
  const hitAt = new Float32BufferAttribute(new Float32Array(SPLASHES * 3), 3)
  const splashMaterial = new PointsMaterial({
    size: 0.075,
    map: disc,
    transparent: true,
    depthWrite: false,
  })
  const splashes = new Points(new BufferGeometry().setAttribute('position', hitAt), splashMaterial)
  splashes.frustumCulled = false
  splashes.renderOrder = 5
  group.add(splashes)
  let struck = 0

  /* ---------- lightning ----------
     Soft and seldom: one swell of light every several seconds, never a strobe. */
  const bolt = new BufferGeometry()
  {
    const points: number[] = []
    // one trunk zigzags down; its forks `lean` away to either side
    const strike = (from: number[], steps: number, seed: number, lean = 0) => {
      let a = from
      for (let k = 0; k < steps; k++) {
        const b = [
          a[0] + (rnd(seed + k * 1.7) - 0.5) * 5 + lean,
          a[1] - mix(2.5, 7, rnd(seed + k * 2.3)),
          a[2] + (rnd(seed + k * 3.1) - 0.5) * 3,
        ]
        points.push(...a, ...b)
        if (!lean && k % 3 === 1) strike(b, 4, seed + k * 11, k % 2 ? 3.4 : -3.4)
        a = b
      }
    }
    strike([0, 62, 0], 14, 3)
    bolt.setAttribute('position', new Float32BufferAttribute(points, 3))
  }
  const boltMaterial = new LineBasicMaterial({ transparent: true, depthWrite: false, fog: false })
  const lightning = new LineSegments(bolt, boltMaterial)
  roadPoint(LANDMARKS.bridge - 8, -74, lightning.position) // over the gap in the trees
  lightning.position.y = 6
  group.add(lightning)

  /* ---------- sunbeams ----------
     Tall soft-edged panes along the light, each turning on its own axis to face the lens. */
  const BEAMS = heavy ? 18 : 9
  const pane = new PlaneGeometry(1, 1)
  const beam = new InstancedBufferGeometry()
  beam.index = pane.index
  beam.setAttribute('position', pane.attributes.position)
  beam.setAttribute('uv', pane.attributes.uv)
  const feet = new Float32Array(BEAMS * 3),
    build = new Float32Array(BEAMS * 3)
  for (let i = 0; i < BEAMS; i++) {
    const s = mix(1, paced(40), (i + rnd(i)) / BEAMS),
      side = -mix(2.6, 11, rnd(i * 3.3)) * (i % 5 === 4 ? -0.8 : 1)
    const p = roadPoint(s, side)
    feet.set([p.x, groundY(p.x, p.z) - 0.5, p.z], i * 3)
    build.set([mix(0.7, 2.3, rnd(i * 5.1)), mix(12, 17, rnd(i * 7.7)), rnd(i * 9.1)], i * 3)
  }
  beam.setAttribute('foot', new InstancedBufferAttribute(feet, 3))
  beam.setAttribute('build', new InstancedBufferAttribute(build, 3)) // width, length, seed
  beam.instanceCount = BEAMS
  const beamMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uTint: { value: new Color() },
      uAxis: { value: new Vector3() },
    },
    vertexShader: `
      attribute vec3 foot, build;
      uniform vec3 uAxis;
      varying vec2 vUv;
      varying float vSeed, vAway;
      void main() {
        vUv = uv;
        vSeed = build.z;
        vec3 mid = foot + uAxis * build.y * 0.4;
        vec3 wide = normalize(cross(uAxis, cameraPosition - mid));
        vec3 p = foot + uAxis * uv.y * build.y
          + wide * position.x * build.x * mix(1.25, 0.8, uv.y);
        vAway = distance(p, cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uTint;
      uniform float uTime, uAmount;
      varying vec2 vUv;
      varying float vSeed, vAway;
      void main() {
        float across = smoothstep(0.0, 0.42, vUv.x) * smoothstep(0.0, 0.42, 1.0 - vUv.x);
        float along = smoothstep(0.0, 0.3, vUv.y) * smoothstep(0.0, 0.35, 1.0 - vUv.y);
        float stir = 0.72 + 0.28 * sin(uTime * 0.35 + vSeed * 40.0);
        float reach = smoothstep(3.0, 7.0, vAway) * (1.0 - smoothstep(30.0, 46.0, vAway));
        gl_FragColor = vec4(uTint, across * along * stir * reach * uAmount);
        #include <colorspace_fragment>
      }`,
  })
  const beams = new Mesh(beam, beamMaterial)
  beams.frustumCulled = false
  beams.renderOrder = 4
  group.add(beams)

  /* ---------- ground mist ---------- */
  const WISPS = heavy ? 30 : 12
  const wispAt = new Float32BufferAttribute(new Float32Array(WISPS * 3), 3)
  const wispTone = new Float32BufferAttribute(new Float32Array(WISPS * 4).fill(1), 4)
  const wispMaterial = new PointsMaterial({
    size: 7.5,
    vertexColors: true,
    map: disc,
    transparent: true,
    depthWrite: false,
    fog: false,
  })
  const wisps = new Points(
    new BufferGeometry().setAttribute('position', wispAt).setAttribute('color', wispTone),
    wispMaterial,
  )
  wisps.frustumCulled = false
  wisps.renderOrder = 4
  group.add(wisps)

  /* ---------- the night sky ---------- */
  const night = new Group()
  const STARS = heavy ? 900 : 500
  const starAt: number[] = [],
    starTone: number[] = []
  for (let i = 0; i < STARS; i++) {
    const a = rnd(i * 1.9) * Math.PI * 2,
      up = Math.pow(rnd(i * 3.7), 0.8) * 0.96 + 0.04
    const flat = Math.sqrt(1 - up * up)
    starAt.push(Math.cos(a) * flat * 640, up * 640, Math.sin(a) * flat * 640)
    // fainter toward the horizon, where the mist is
    const b = mix(0.18, 1, Math.pow(rnd(i * 5.9), 3)) * smooth(0.06, 0.32, up)
    starTone.push(b, b, b)
  }
  const starGeometry = new BufferGeometry()
  starGeometry.setAttribute('position', new Float32BufferAttribute(starAt, 3))
  starGeometry.setAttribute('color', new Float32BufferAttribute(starTone, 3))
  const starMaterial = new PointsMaterial({
    size: 2.6,
    map: disc,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: AdditiveBlending,
  })
  const stars = new Points(starGeometry, starMaterial)
  stars.frustumCulled = false
  const glareMaterial = new SpriteMaterial({
    map: disc,
    color: '#a9c8d6',
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: AdditiveBlending,
  })
  const moonMaterial = new SpriteMaterial({
    map: moonTexture(),
    transparent: true,
    depthWrite: false,
    fog: false,
  })
  const glare = new Sprite(glareMaterial),
    moon = new Sprite(moonMaterial)
  moon.position.set(545, 196, 218)
  moon.scale.setScalar(46)
  glare.position.copy(moon.position).multiplyScalar(1.01)
  glare.scale.setScalar(280)
  night.add(stars, glare, moon)
  night.children.forEach((one, i) => (one.renderOrder = -20 + i))
  group.add(night)

  let dark = false,
    blown = 0,
    flash = 0
  return {
    group,
    /* 0..1, how much the last stroke is still lighting things. */
    get flash() {
      return flash
    },
    paint(isDark: boolean) {
      dark = isDark
      const blend: Blending = dark ? AdditiveBlending : NormalBlending
      night.visible = dark
      rainMaterial.uniforms.uTint.value.set(dark ? '#9fc0c6' : '#f5fbf4')
      splashMaterial.color.set(dark ? '#a9c8cc' : '#ffffff')
      boltMaterial.color.set(dark ? '#e4f3ff' : '#ffffff')
      beamMaterial.uniforms.uTint.value.set(dark ? '#8fb9c9' : '#fff3cf')
      beamMaterial.uniforms.uAxis.value.copy(from).normalize()
      beamMaterial.blending = blend
    },
    update(mood: Mood, walker: Vector3, eye: Vector3, time: number, dt: number) {
      rain.visible = splashes.visible = mood.rain > 0.01
      rainMaterial.uniforms.uTime.value = time
      rainMaterial.uniforms.uAmount.value = mood.rain
      rainMaterial.uniforms.uEye.value.copy(eye).lerp(walker, 0.55)
      if (splashes.visible) {
        hits.forEach((hit, i) => {
          hit.age += dt
          if (hit.age > hit.life) {
            const n = ++struck
            const x = walker.x + mix(-4, 7, rnd(n * 1.1)),
              z = mix(pathZ(x), walker.z, 0.5) + mix(-3.5, 3.5, rnd(n * 2.3))
            const deck = Math.abs(z - pathZ(x)) < 0.7
            hit.at.set(x, (deck ? walkY(x, z) : groundY(x, z)) + 0.02, z)
            hit.age = 0
            hit.life = mix(0.16, 0.5, rnd(n * 3.7))
          }
          const t = hit.age / hit.life
          hitAt.setXYZ(i, hit.at.x, hit.at.y + 0.3 * t * (1 - t), hit.at.z)
        })
        hitAt.needsUpdate = true
        splashMaterial.opacity = 0.7 * mood.rain
      }

      // one stroke in each eight seconds or so, at no fixed moment, rising and dying away
      const beat = Math.floor(time / 8),
        since = time - (beat + 0.15 + rnd(beat * 3.3) * 0.6) * 8
      flash =
        since > 0 ? smooth(0, 0.12, since) * Math.exp(-since * 3.2) * smooth(0.6, 1, mood.rain) : 0
      lightning.visible = flash > 0.02
      boltMaterial.opacity = clamp01(flash * 1.5)
      lightning.scale.x = beat % 2 ? 1 : -1

      beams.visible = mood.shafts > 0.01
      beamMaterial.uniforms.uTime.value = time
      beamMaterial.uniforms.uAmount.value = mood.shafts * (dark ? 0.16 : 0.34)

      wispMaterial.color.copy(mood.sky)
      if (dark) wispMaterial.color.multiplyScalar(1.8)
      wispMaterial.opacity = mood.haze * (dark ? 0.2 : 0.3)
      const span = 44
      blown += dt * mood.wind // added up, so that a change of wind is not a change of place
      for (let i = 0; i < WISPS; i++) {
        const lane = rnd(i * 2.3) * span - blown * mix(0.15, 0.5, rnd(i))
        const along = (((lane - walker.x) % span) + span) % span
        const x = walker.x - 12 + along
        // gathers and thins again, rather than being there and not
        wispTone.setW(i, smooth(0, 9, along) * smooth(0, 14, span - along))
        const z = pathZ(x) - mix(3.5, 17, rnd(i * 4.9)) // always behind the traveller
        wispAt.setXYZ(i, x, groundY(x, z) + mix(0.6, 1.9, rnd(i * 6.1)), z)
      }
      wispAt.needsUpdate = wispTone.needsUpdate = true

      if (dark) {
        night.position.copy(eye)
        const clear = 1 - mood.rain
        starMaterial.opacity = clear * 0.95
        moonMaterial.opacity = clear
        glareMaterial.opacity = mix(0.08, 0.3, clear)
      }
    },
    dispose() {
      disc.dispose()
      moonMaterial.map?.dispose()
      pane.dispose()
    },
  }
}
