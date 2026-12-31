import * as THREE from 'three'
import { Kit, mix } from './Kit'
import { PAINT as P, PATCH } from './look'

/**
 * One small landmark for every place. Units are map units: 1 is about 60 px on the big screen.
 * Every place has openings painted with LAMP: that light is the power, and it is the first thing to go.
 * All of them face +z, towards the camera, and stand over (0, 0) up to at least 0.65 so the lines have something to land on.
 */
const LAMP = P.marigold
const STONE = mix(P.marigold, P.white, 0.62), BRICK = mix(P.marigold, P.white, 0.45), SHADE = mix(P.white, P.cobalt, 0.16)
const WATER = mix(P.azure, P.white, 0.3), ROCK = mix(P.cobalt, P.azure, 0.45)
const four = [0, 1, 2, 3].map(i => (i * Math.PI) / 2)
const ringOf = (n: number, off = 0) => Array.from({ length: n }, (_, i) => ((i + off) / n) * Math.PI * 2)

/** Mazar-e-Quaid: a white marble cube with leaning walls, a tall arch in each side and a plain dome, on a stepped terrace. */
function karachi(k: Kit) {
  k.box(0.98, 0.1, 0.98, P.cobalt).box(0.93, 0.012, 0.93, P.turquoise, { y: 0.1, bare: true }).box(0.8, 0.05, 0.8, P.white, { y: 0.1 }).box(0.72, 0.05, 0.72, P.white, { y: 0.15 })
  for (const a of four) k.at(0, 0, a, () => {
    for (let i = 0; i < 9; i++) k.add(new THREE.CircleGeometry(0.04, 4), i % 2 ? P.marigold : P.turquoise, { x: (i - 4) * 0.104, y: 0.05, z: 0.4905, bare: true })
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) k.add(new THREE.CircleGeometry(0.012, 4), P.white, { x: (i - 3.5) * 0.104, y: 0.05 + s * 0.028, z: 0.4905, bare: true })
    k.box(0.24, 0.05, 0.13, P.white, { y: 0.1, z: 0.41 })
    // the copper screen inside each arch, with the light behind it
    const lean = Math.atan2(0.09, 0.56), face = (y: number, out: number) => 0.33 - (y - 0.2) * 0.16 + out
    k.arch(0.35, 0.49, SHADE, { y: 0.2, z: 0.316, rx: -lean, bare: true }).arch(0.265, 0.435, mix(P.coral, P.white, 0.15), { y: 0.2, z: 0.322, rx: -lean, bare: true }).arch(0.23, 0.4, LAMP, { y: 0.2, z: 0.326, rx: -lean, lit: true })
    for (const x of [-0.058, 0, 0.058]) { const h = x ? 0.32 : 0.385; k.bar([x, 0.2, face(0.2, 0.012)], [x, 0.2 + h, face(0.2 + h, 0.012)], 0.009, P.coral, { bare: true }) }
    for (const y of [0.27, 0.34, 0.41]) k.bar([-0.112, y, face(y, 0.012)], [0.112, y, face(y, 0.012)], 0.009, P.coral, { bare: true })
  })
  k.box(0.66, 0.56, 0.66, P.white, { y: 0.2, top: 0.73 })
  k.box(0.51, 0.035, 0.51, P.white, { y: 0.76 })
  k.tube(0.215, 0.215, 0.045, SHADE, { y: 0.795, sides: 28, bare: true }).dome(0.232, 0.255, P.white, { y: 0.835 })
}

/** Minar-e-Pakistan: star platform, a flower of petals, a fluted tapering shaft, a gallery and a small dome. */
function lahore(k: Kit) {
  k.extrude(ringOf(10, 0.5).map((a, i) => [Math.cos(a - Math.PI / 10 + Math.PI / 10) * (i % 2 ? 0.27 : 0.46), Math.sin(a) * (i % 2 ? 0.27 : 0.46)]), 0.07, P.white)
  k.tube(0.27, 0.27, 0.05, P.turquoise, { y: 0.07, sides: 10 })
  for (const a of ringOf(8)) k.at(0, 0, a, () => k.at(0, 0.1, 0, () => petal(k, 0.095, 0.5, P.magenta), 0.1))
  const flute = (i: number) => (Math.floor(i / 2) % 2 ? P.white : mix(P.white, P.magenta, 0.22))
  k.tube(0.095, 0.14, 1.0, P.white, { y: 0.1, sides: 12, color: flute })
  k.tube(0.17, 0.11, 0.07, P.magenta, { y: 1.08, sides: 12 }).tube(0.08, 0.08, 0.12, LAMP, { y: 1.14, sides: 12, lit: true })
  k.tube(0.12, 0.1, 0.04, P.white, { y: 1.26, sides: 12 }).dome(0.1, 0.14, P.turquoise, { y: 1.3 }).tube(0.004, 0.02, 0.22, LAMP, { y: 1.4, sides: 6, lit: true })
}
function petal(k: Kit, w: number, h: number, paint: string) {
  const b = [0, 0, 0], t = [0, h, 0.1], l = [-w, h * 0.5, 0.05], r = [w, h * 0.5, 0.05], f = [0, h * 0.42, 0.13], i = [0, h * 0.5, -0.02]
  k.faces([b, r, f, b, f, l, l, f, t, f, r, t, b, l, i, b, i, r, l, t, i, i, t, r], paint, { color: n => (n % 2 ? paint : mix(paint, P.white, 0.25)) })
}

/** Faisal Mosque: an eight-sided folded tent with four pencil minarets. */
function islamabad(k: Kit) {
  k.box(0.94, 0.05, 0.94, P.white)
  const w = 0.31, h = 0.74, g = 0.36, y = 0.05, c = [[-w, w], [w, w], [w, -w], [-w, -w]], roof: number[][] = [], glass: number[][] = []
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], top = [0, h, 0], mid = [m[0] * 1.04, g, m[1] * 1.04]
    roof.push([a[0], y, a[1]], mid, top, mid, [b[0], y, b[1]], top)
    glass.push([a[0] * 0.97, y, a[1] * 0.97], [b[0] * 0.97, y, b[1] * 0.97], [m[0] * 0.97, g - 0.02, m[1] * 0.97])
  }
  k.faces(roof, P.white).faces(glass, LAMP, { lit: true })
  for (const [x, z] of c) k.at(x * 1.28, z * 1.28, 0, () => k.tube(0.04, 0.05, 0.9, P.white, { y: 0.05, sides: 4 }).tube(0.0005, 0.046, 0.32, P.white, { y: 0.95, sides: 4 }))
  k.ball(0.035, LAMP, { y: h + 0.03, lit: true })
}

/** Ghanta Ghar: the red clock tower where eight bazaars meet. */
function faisalabad(k: Kit) {
  k.tube(0.36, 0.36, 0.05, P.white, { sides: 8, ry: Math.PI / 8 }).tube(0.28, 0.28, 0.05, P.cobalt, { y: 0.05, sides: 8, ry: Math.PI / 8 })
  k.box(0.32, 0.24, 0.32, BRICK, { y: 0.1 }).box(0.36, 0.04, 0.36, P.white, { y: 0.34 }).box(0.25, 0.42, 0.25, BRICK, { y: 0.38 }).box(0.33, 0.04, 0.33, P.white, { y: 0.8 })
  k.box(0.3, 0.3, 0.3, BRICK, { y: 0.84 }).box(0.38, 0.045, 0.38, P.white, { y: 1.14 })
  for (const a of four) k.at(0, 0, a, () => {
    k.arch(0.13, 0.2, LAMP, { y: 0.1, z: 0.155, lit: true }).arch(0.09, 0.3, LAMP, { y: 0.42, z: 0.12, lit: true })
    k.add(new THREE.CylinderGeometry(0.125, 0.125, 0.03, 20).rotateX(Math.PI / 2), P.white, { y: 0.99, z: 0.155 })
    k.bar([0, 0.98, 0.175], [0, 1.07, 0.175], 0.024, P.cobalt, { bare: true }).bar([0, 0.99, 0.175], [0.06, 0.96, 0.175], 0.024, P.cobalt, { bare: true })
    k.at(0.155, 0.155, 0, () => k.tube(0.003, 0.03, 0.13, P.white, { y: 1.18, sides: 4 }))
  })
  k.tube(0.115, 0.115, 0.1, LAMP, { y: 1.185, sides: 8, lit: true }).dome(0.14, 0.17, P.white, { y: 1.285 }).tube(0.003, 0.016, 0.12, P.cobalt, { y: 1.44, sides: 6 })
}

/** Shrine of Shah Rukn-e-Alam: a leaning octagon of brick and blue tile with corner turrets, a second octagon and a white dome. */
function multan(k: Kit) {
  const o = { sides: 8, ry: Math.PI / 8 }
  k.tube(0.5, 0.5, 0.05, P.white, o).tube(0.36, 0.42, 0.4, BRICK, { y: 0.05, ...o })
  k.tube(0.372, 0.384, 0.07, P.azure, { y: 0.32, ...o, bare: true }).tube(0.385, 0.375, 0.035, P.white, { y: 0.45, ...o })
  for (const a of ringOf(8, 0.5)) k.at(Math.sin(a) * 0.4, Math.cos(a) * 0.4, a, () => k.tube(0.035, 0.055, 0.5, BRICK, { y: 0.05, sides: 8 }).dome(0.042, 0.075, P.white, { y: 0.55 }))
  for (const a of ringOf(8)) k.at(0, 0, a, () => k.arch(0.13, 0.24, LAMP, { y: 0.05, z: 0.375, rx: -0.14, lit: true }).arch(0.09, 0.13, P.azure, { y: 0.5, z: 0.25, bare: true }))
  k.tube(0.27, 0.28, 0.17, BRICK, { y: 0.48, ...o }).tube(0.285, 0.275, 0.05, P.azure, { y: 0.63, ...o })
  k.dome(0.255, 0.31, P.white, { y: 0.68 }).tube(0.004, 0.022, 0.15, LAMP, { y: 0.98, sides: 6, lit: true })
}

/** Bab-e-Khyber: two round battlemented towers and the gate between them. */
function peshawar(k: Kit) {
  k.box(1.0, 0.05, 0.46, P.white)
  k.box(0.42, 0.5, 0.16, STONE, { y: 0.05 }).arch(0.24, 0.4, P.cobalt, { y: 0.05, z: 0.072, bare: true }).arch(0.19, 0.35, LAMP, { y: 0.05, z: 0.08, lit: true })
  k.box(0.44, 0.05, 0.2, P.turquoise, { y: 0.55 }); for (let i = -1; i <= 1; i++) k.box(0.075, 0.1, 0.16, STONE, { x: i * 0.13, y: 0.6 })
  for (const x of [-0.31, 0.31]) k.at(x, 0.02, 0, () => {
    k.tube(0.15, 0.18, 0.6, STONE, { y: 0.05, sides: 14 }).tube(0.18, 0.18, 0.06, P.turquoise, { y: 0.65, sides: 14 })
    for (const a of ringOf(7, 0.5)) k.box(0.08, 0.1, 0.06, STONE, { x: Math.sin(a) * 0.145, z: Math.cos(a) * 0.145, y: 0.71, ry: a })
    k.box(0.05, 0.16, 0.03, LAMP, { y: 0.32, z: 0.155, lit: true })
  })
  for (const s of [-1, 1]) k.box(0.1, 0.34, 0.12, STONE, { x: s * 0.47, y: 0.05 })
}

/** Quetta sits in a bowl of mountains with snow on them. */
function quetta(k: Kit) {
  const peak = (x: number, z: number, r: number, h: number, seed: number) => {
    const n = 7, rnd = (i: number) => { const s = Math.sin(seed * 91.7 + i * 37.3) * 43758.5; return s - Math.floor(s) }
    const at = (i: number, f: number, wob: number) => { const a = ((i % n) / n) * Math.PI * 2 + seed; const q = r * f * (1 + (rnd((i % n) + wob) - 0.5) * 0.34); return [x + Math.cos(a) * q, 0, z + Math.sin(a) * q] }
    const low = ringOf(n).map((_, i) => at(i, 1, 0)), line = ringOf(n).map((_, i) => { const p = at(i, 0.44, 9); p[1] = h * (0.52 + 0.16 * (i % 2)); return p }), top = [x, h, z]
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, tone = mix(ROCK, P.white, 0.1 + 0.16 * (i % 2))
      k.faces([low[i], line[i], low[j], low[j], line[i], line[j]], tone).faces([line[i], top, line[j]], P.white)
    }
  }
  peak(0, -0.06, 0.42, 1.12, 1); peak(-0.4, -0.02, 0.32, 0.74, 2.2); peak(0.42, -0.08, 0.34, 0.86, 3.1)
  const houses: [number, number, number, number][] = [[-0.3, 0.36, 0.15, 0.17], [-0.08, 0.42, 0.17, 0.22], [0.14, 0.38, 0.14, 0.16], [0.34, 0.34, 0.16, 0.2]]
  for (const [x, z, w, h] of houses) k.box(w, h, w * 0.85, P.white, { x, z }).box(w * 1.12, 0.03, w, P.magenta, { x, z, y: h, bare: true }).box(w * 0.5, h * 0.5, 0.012, LAMP, { x, z: z + w * 0.43, y: h * 0.22, lit: true })
}

/** Hyderabad's wind-catchers: tall shafts whose slanted mouths all face the same sea breeze. */
function hyderabad(k: Kit) {
  const catcher = (x: number, z: number, base: number, h: number, s = 1) => k.at(x, z, -0.95, () => {
    const w = 0.12 * s, d = 0.14 * s, y = base + h, hi = 0.3 * s, lo = 0.03
    k.box(0.17 * s, h, 0.2 * s, P.white, { y: base })
    k.faces([[-w, y, d], [w, y, d], [w, y + lo, d], [-w, y, d], [w, y + lo, d], [-w, y + lo, d],
      [-w, y, -d], [-w, y, d], [-w, y + lo, d], [-w, y, -d], [-w, y + lo, d], [-w, y + hi, -d], [w, y, -d], [w, y + lo, d], [w, y, d], [w, y, -d], [w, y + hi, -d], [w, y + lo, d],
      [w, y, -d], [-w, y, -d], [-w, y + hi, -d], [w, y, -d], [-w, y + hi, -d], [w, y + hi, -d], [-w, y, -d], [w, y, d], [-w, y, d], [-w, y, -d], [w, y, -d], [w, y, d],
      [-w, y + lo, d], [w, y + lo, d], [w, y + hi, -d], [-w, y + lo, d], [w, y + hi, -d], [-w, y + hi, -d]], P.turquoise)
    const at = (u: number, v: number) => [w * u, y + lo + (hi - lo) * v + 0.008, d - 2 * d * v + 0.008]
    for (const [a, b] of [[-0.7, 0.7]]) k.faces([at(a, 0.14), at(b, 0.14), at(b, 0.84), at(a, 0.14), at(b, 0.84), at(a, 0.84)], P.cobalt, { bare: true })
  })
  const house = (x: number, z: number, w: number, h: number, d: number, paint: string | THREE.Color) => {
    k.box(w, h, d, paint, { x, z }).box(w + 0.03, 0.03, d + 0.03, P.white, { x, z, y: h })
    for (const s of [-1, 1]) k.arch(w * 0.24, h * 0.55, LAMP, { x: x + s * w * 0.24, y: h * 0.12, z: z + d / 2, lit: true })
  }
  house(0, -0.06, 0.36, 0.62, 0.32, STONE); house(-0.33, 0.08, 0.32, 0.3, 0.34, P.white); house(0.34, 0.1, 0.32, 0.26, 0.34, P.white); house(0.02, 0.24, 0.3, 0.2, 0.22, P.white)
  catcher(-0.34, 0.04, 0.33, 0.78, 1.1); catcher(0.36, 0.04, 0.29, 0.62, 1.1); catcher(0.05, 0.25, 0.23, 0.34, 0.95)
}

/** Sukkur Barrage: a long row of arched gates with the Indus running through. */
function sukkur(k: Kit) {
  k.box(1.02, 0.035, 0.74, WATER, { z: 0.03 })
  k.box(1.14, 0.46, 0.17, P.white, { y: 0 }).box(1.2, 0.06, 0.24, P.turquoise, { y: 0.46 })
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.215
    k.arch(0.155, 0.36, P.cobalt, { x, y: 0.03, z: 0.076, bare: true })
    k.faces([[x - 0.06, 0.18, 0.1], [x - 0.06, 0.036, 0.32], [x + 0.06, 0.18, 0.1], [x + 0.06, 0.18, 0.1], [x - 0.06, 0.036, 0.32], [x + 0.06, 0.036, 0.32]], P.white, { bare: true })
  }
  for (let i = 0; i < 6; i++) k.box(0.045, 0.2, 0.1, P.white, { x: (i - 2.5) * 0.215, y: 0.52 })
  k.box(1.16, 0.06, 0.14, P.turquoise, { y: 0.72 })
  for (let i = 0; i < 5; i++) k.ball(0.03, LAMP, { x: (i - 2) * 0.215, y: 0.6, z: 0.06, lit: true })
}

/** Guddu: the great 500 kV junction, so it is a transmission tower, banded like the tall ones are. */
function guddu(k: Kit) {
  const w = (y: number) => (y < 0.85 ? 0.23 - y * 0.2 : 0.06), stops = [0.04, 0.32, 0.58, 0.85, 1.12], tone = (i: number) => (i % 2 ? P.white : P.azure)
  k.box(0.62, 0.04, 0.62, P.white)
  for (let i = 0; i < 4; i++) {
    const a = stops[i], b = stops[i + 1], p = w(a), q = w(b)
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.bar([x * p, a, z * p], [x * q, b, z * q], 0.05, tone(i))
    if (i < 3) for (const r of four) k.at(0, 0, r, () => k.bar([-p, a, p], [q, b, q], 0.026, tone(i), { bare: true }).bar([p, a, p], [-q, b, q], 0.026, tone(i), { bare: true }))
  }
  k.tube(0.002, 0.085, 0.26, P.azure, { y: 1.12, sides: 4, ry: Math.PI / 4 })
  for (const [y, len] of [[0.74, 0.46], [1.06, 0.33]]) for (const s of [-1, 1]) {
    k.bar([0, y, 0], [s * len, y + 0.02, 0], 0.045, P.azure).bar([0, y + 0.13, 0], [s * len, y + 0.03, 0], 0.028, P.azure)
    k.tube(0.03, 0.03, 0.1, LAMP, { x: s * len, y: y - 0.09, sides: 8, lit: true })
  }
}

/** An embankment dam: broad sloping face, spillways running white, the lake held behind it. */
function dam(k: Kit, o: { half: number; bend: number; chutes: number[]; hall: number }) {
  const n = 12, top = 0.62, line = (u: number, out: number) => { const a = (u - 0.5) * 2, x = a * o.half; return [x * (1 - out * 0.12), out + o.bend * (a * a) - 0.05] }
  const strip = (u0: number, u1: number, r0: number, y0: number, r1: number, y1: number) => {
    const [ax, az] = line(u0, r0), [bx, bz] = line(u1, r0), [cx, cz] = line(u0, r1), [dx, dz] = line(u1, r1)
    return [[ax, y0, az], [cx, y1, cz], [bx, y0, bz], [bx, y0, bz], [cx, y1, cz], [dx, y1, dz]]
  }
  const wall: number[][] = [], road: number[][] = [], back: number[][] = [], lake: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n
    road.push(...strip(a, b, -0.05, top, 0.05, top)); wall.push(...strip(a, b, 0.05, top, 0.2, 0.3), ...strip(a, b, 0.2, 0.3, 0.24, 0.3), ...strip(a, b, 0.24, 0.3, 0.38, 0)); back.push(...strip(a, b, -0.06, 0, -0.05, top))
  }
  for (const [u, s] of [[0, 1], [1, -1]]) { const q = [[-0.05, top], [0.05, top], [0.38, 0], [-0.06, 0]].map(([r, y]) => { const [x, z] = line(u, r); return [x, y, z] }); wall.push(...(s > 0 ? [q[0], q[3], q[2], q[0], q[2], q[1]] : [q[0], q[2], q[3], q[0], q[1], q[2]])) }
  k.faces([...wall, ...back], STONE).faces(road, P.cobalt)
  for (let i = 0; i <= n; i++) { const [x, z] = line(i / n, -0.04); lake.push([x * 0.98, -z]) }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; lake.push([Math.cos(a) * o.half * 0.98, 0.05 - o.bend + Math.sin(a) * 0.34]) }
  k.extrude(lake, 0.5, WATER, {})
  for (const u of o.chutes) {
    const d = 0.05
    k.faces([...strip(u - d, u + d, 0.02, top + 0.012, 0.07, top + 0.008), ...strip(u - d, u + d, 0.07, top + 0.008, 0.215, 0.315), ...strip(u - d, u + d, 0.215, 0.315, 0.255, 0.315), ...strip(u - d, u + d, 0.255, 0.315, 0.41, 0.012)], P.white, { bare: true })
    k.faces([...strip(u - d * 0.45, u + d * 0.45, 0.08, top - 0.005, 0.226, 0.325), ...strip(u - d * 0.45, u + d * 0.45, 0.264, 0.325, 0.41, 0.03)], P.azure, { bare: true })
    const [x, z] = line(u, 0.44); k.ball(0.055, P.white, { x: x - 0.04, y: 0.02, z }).ball(0.065, P.white, { x: x + 0.04, y: 0.02, z: z + 0.02 })
    for (const s of [-1, 1]) { const [tx, tz] = line(u + s * 0.075, 0); k.box(0.05, 0.16, 0.12, P.white, { x: tx, z: tz, y: top - 0.02 }) }
  }
  const [hx, hz] = line(o.hall, 0.42)
  k.box(0.26, 0.15, 0.13, P.white, { x: hx, z: hz }).box(0.29, 0.03, 0.16, P.magenta, { x: hx, z: hz, y: 0.15 })
  for (const s of [-1, 0, 1]) k.box(0.045, 0.08, 0.012, LAMP, { x: hx + s * 0.075, z: hz + 0.065, y: 0.035, lit: true })
}

/** Chashma: nuclear. The cooling tower is the sign everyone knows; the domed reactor building is what really stands there. */
function chashma(k: Kit) {
  const r = (y: number) => 0.185 + 0.42 * (y - 0.66) ** 2, ys = Array.from({ length: 13 }, (_, i) => (i / 12) * 0.9)
  const part = (a: number, b: number, paint: string | THREE.Color) => k.add(new THREE.LatheGeometry(ys.filter(y => y >= a - 1e-6 && y <= b + 1e-6).map(y => new THREE.Vector2(r(y), y + 0.05)), 26), paint, { flat: false })
  k.tube(0.5, 0.5, 0.05, P.white, { sides: 28 })
  part(0, 0.6, P.white); part(0.6, 0.75, P.magenta); part(0.75, 0.9, P.white)
  k.tube(r(0.9), r(0.9), 0.006, SHADE, { y: 0.94, sides: 26 })
  k.ball(0.1, P.white, { x: -0.03, y: 0.98 }).ball(0.13, P.white, { x: 0.07, y: 1.09, z: -0.02 }).ball(0.09, P.white, { x: 0.2, y: 1.2, z: -0.04 })
  k.at(0.36, 0.22, 0, () => { k.tube(0.135, 0.135, 0.26, P.azure, { y: 0.05, sides: 18 }).dome(0.135, 0.12, P.white, { y: 0.31 }).tube(0.139, 0.139, 0.045, P.white, { y: 0.22, sides: 18 }); for (const a of [-0.8, 0, 0.8]) k.at(0, 0, a, () => k.box(0.045, 0.1, 0.02, LAMP, { y: 0.08, z: 0.13, lit: true })) })
}

/** A coal station's chimney, banded for aircraft. */
function chimney(k: Kit, x: number, z: number, h: number, r: number, paint: string) {
  const n = 5, at = (i: number) => r * (1.35 - 0.5 * (i / n))
  k.at(x, z, 0, () => { for (let i = 0; i < n; i++) k.tube(at(i + 1), at(i), h / n, i % 2 ? paint : P.white, { y: (i * h) / n, sides: 16 }); k.tube(r * 1.02, r * 1.02, 0.04, paint, { y: h, sides: 16 }) })
}
function hall(k: Kit, x: number, z: number, w: number, h: number, d: number, paint: string | THREE.Color, roof: string, windows: number) {
  k.box(w, h, d, paint, { x, z }).box(w + 0.03, 0.035, d + 0.03, roof, { x, z, y: h })
  for (let i = 0; i < windows; i++) k.box((w / windows) * 0.55, h * 0.42, 0.012, LAMP, { x: x + ((i + 0.5) / windows - 0.5) * w, z: z + d / 2, y: h * 0.28, lit: true })
}
function sahiwal(k: Kit) {
  k.box(0.94, 0.045, 0.62, P.white, { z: 0.05 })
  chimney(k, 0, -0.08, 1.24, 0.07, P.magenta); chimney(k, 0.26, -0.08, 1.02, 0.065, P.magenta)
  hall(k, -0.27, -0.03, 0.27, 0.5, 0.28, P.azure, P.white, 2); hall(k, 0.03, 0.2, 0.78, 0.2, 0.2, P.white, P.turquoise, 6)
}
function thar(k: Kit) {
  k.box(0.98, 0.045, 0.6, P.white, { z: 0.04 })
  chimney(k, 0, -0.06, 1.4, 0.085, P.turquoise)
  hall(k, 0.27, -0.02, 0.32, 0.46, 0.3, P.white, P.azure, 3); hall(k, 0.1, 0.2, 0.5, 0.17, 0.17, P.turquoise, P.white, 4)
  k.bar([-0.45, 0.08, 0.16], [0.14, 0.52, -0.02], 0.065, P.cobalt)                                // the belt that brings coal up from the pit
  k.tube(0.002, 0.16, 0.2, mix(P.cobalt, P.white, 0.2), { x: -0.38, y: 0.045, z: 0.16, sides: 7 })
}
/** Gwadar: a quay crane at the deep-sea port. */
function gwadar(k: Kit) {
  k.box(0.8, 0.05, 0.4, P.white)
  for (const x of [-0.14, 0.14]) for (const z of [-0.12, 0.12]) k.bar([x, 0.05, z], [x * 0.8, 0.8, z], 0.05, P.azure)
  k.box(1.0, 0.07, 0.12, P.azure, { x: 0.12, y: 0.62 }).bar([0, 1.05, 0], [0.55, 0.68, 0], 0.03, P.azure).bar([-0.1, 0.7, 0], [0, 1.08, 0], 0.045, P.azure).box(0.14, 0.12, 0.14, LAMP, { x: 0.3, y: 0.48, lit: true })
  k.box(0.22, 0.12, 0.14, P.magenta, { x: 0.32, y: 0.05 }).box(0.22, 0.12, 0.14, P.marigold, { x: -0.32, y: 0.05 })
}

interface Site { make: (k: Kit) => void; size?: number; x?: number; z?: number; turn?: number; /** radians it leans without power. 0 means it stays upright at full height: places of worship and national monuments only lose their light */ lean: number }
export const SITE: Record<string, Site> = {
  karachi: { make: karachi, size: 0.92, x: 0.08, turn: 0.12, lean: 0 },
  lahore: { make: lahore, size: 1.08, lean: 0 },
  islamabad: { make: islamabad, size: 1.0, x: -0.1, z: 0.13, turn: 0.2, lean: 0 },
  multan: { make: multan, size: 0.98, lean: 0 },
  faisalabad: { make: faisalabad, size: 0.92, turn: 0.25, lean: 0 },
  peshawar: { make: peshawar, size: 0.95, turn: 0.1, lean: 0 },
  quetta: { make: quetta, size: 1.1, lean: 0 },
  hyderabad: { make: hyderabad, size: 1.0, lean: 0.16 },
  sukkur: { make: sukkur, size: 0.95, turn: 0.35, lean: 0.12 },
  guddu: { make: guddu, size: 1.05, turn: 0.2, lean: 0.24 },
  tarbela: { make: k => dam(k, { half: 0.56, bend: 0.14, chutes: [0.34, 0.5, 0.66], hall: 0.1 }), size: 1.15, x: -0.05, z: -0.47, lean: 0.1 },
  mangla: { make: k => dam(k, { half: 0.42, bend: 0, chutes: [0.62], hall: 0.24 }), size: 0.95, x: 0.16, z: 0.04, lean: 0.1 },
  chashma: { make: chashma, lean: 0.16 },
  sahiwal: { make: sahiwal, size: 0.95, lean: 0.18 },
  thar: { make: thar, lean: 0.18 },
  gwadar: { make: gwadar, lean: 0.18 },
}
export const landmark = (id: string) => { const k = new Kit(), s = SITE[id]; k.at(s.x ?? 0, s.z ?? 0, s.turn ?? 0, () => s.make(k)); return k.done().scale(s.size ?? 1, s.size ?? 1, s.size ?? 1) }

/** Graph view: a glazed bead set in a white plate. Power stations have a hexagonal plate, cities a round one. */
export function node(id: string, station: boolean) {
  const k = new Kit(), r = station ? 0.27 : 0.23, plate = r + 0.1
  const edge = ringOf(72).map(a => { const q = station ? (plate + 0.015) / Math.cos((a % (Math.PI / 3)) - Math.PI / 6) : plate; return [Math.cos(a) * q, Math.sin(a) * q] as [number, number] })
  k.extrude(edge.map(([x, y]) => [x * 1.085, y * 1.085]), 0.03, P.cobalt, { y: -0.165, bare: true }).extrude(edge, 0.05, P.white, { y: -0.16, bare: true })
  k.add(new THREE.SphereGeometry(r, 32, 22), PATCH[id], { flat: false })
  k.add(new THREE.SphereGeometry(r * 1.005, 20, 6, 0, Math.PI * 2, 0, 0.3), mix(PATCH[id], P.white, 0.72), { flat: false, rx: -0.42, rz: 0.42, lit: true })
  return k.done(true)
}

/** Rings that carry meaning, so each has its own shape as well as its own colour. */
export const rings = {
  /** being visited now: a turning ring in four heavy pieces, like a target */
  current: () => { const k = new Kit(); for (const a of ringOf(4)) k.add(new THREE.TorusGeometry(0.53, 0.075, 8, 14, Math.PI / 2 - 0.42).rotateX(Math.PI / 2).rotateY(a), P.white, { flat: false }); return k.done(true) },
  /** waiting in the queue: a string of beads */
  queued: () => { const k = new Kit(); for (const a of ringOf(10)) k.ball(0.095, P.white, { x: Math.sin(a) * 0.54, z: Math.cos(a) * 0.54 }); return k.done(true) },
  /** failure: a heavy double ring */
  critical: () => new Kit().add(new THREE.TorusGeometry(0.5, 0.065, 8, 56).rotateX(Math.PI / 2), P.white, { flat: false }).add(new THREE.TorusGeometry(0.65, 0.025, 6, 56).rotateX(Math.PI / 2), P.white, { flat: false }).done(true),
}
