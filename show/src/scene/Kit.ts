import * as THREE from 'three'
import { PAINT, linear } from './look'

type Paint = string | THREE.Color
interface Part { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; flat?: boolean; lit?: boolean; /** a surface detail, drawn without its own ink line */ bare?: boolean; color?: (i: number) => Paint }
export const mix = (a: Paint, b: Paint, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t)
const euler = new THREE.Euler(), quat = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3()

/** Collects simple shapes into one mesh, so a whole landmark costs a single draw call. */
export class Kit {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private lit: number[] = []; private out: number[] = []
  /** Everything added inside `make` is moved together. */
  private frame = new THREE.Matrix4()
  at(x: number, z: number, ry: number, make: () => void, y = 0) {
    const old = this.frame.clone()
    this.frame.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); make(); this.frame = old
    return this
  }
  add(geometry: THREE.BufferGeometry, paint: Paint, o: Part = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(o.x ?? 0, o.y ?? 0, o.z ?? 0), quat.setFromEuler(euler.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), one).premultiply(this.frame))
    if (o.flat !== false) g.computeVertexNormals()
    const p = g.attributes.position.array, n = g.attributes.normal.array, c = new THREE.Color(paint)
    // corners share one outward direction, so the ink line stays closed around hard edges
    const sums = new Map<string, { v: THREE.Vector3; seen: Set<string> }>(), key = (i: number) => `${p[i].toFixed(3)},${p[i + 1].toFixed(3)},${p[i + 2].toFixed(3)}`
    for (let i = 0; i < p.length; i += 3) {
      const k = key(i), s = sums.get(k) ?? { v: new THREE.Vector3(), seen: new Set<string>() }, d = `${n[i].toFixed(1)},${n[i + 1].toFixed(1)},${n[i + 2].toFixed(1)}`
      if (!s.seen.has(d)) { s.seen.add(d); s.v.x += n[i]; s.v.y += n[i + 1]; s.v.z += n[i + 2] }
      sums.set(k, s)
    }
    sums.forEach(s => s.v.normalize())
    for (let i = 0; i < p.length; i += 3) {
      if (o.color && i % 9 === 0) c.set(o.color(i / 9))
      const s = o.bare || o.lit ? none : sums.get(key(i))!.v
      this.pos.push(p[i], p[i + 1], p[i + 2]); this.nor.push(n[i], n[i + 1], n[i + 2]); this.col.push(c.r, c.g, c.b); this.lit.push(o.lit ? 1 : 0); this.out.push(s.x, s.y, s.z)
    }
    return this
  }
  /** Box standing on y. `top` narrows the upper face. */
  box(w: number, h: number, d: number, paint: Paint, o: Part & { top?: number; topD?: number } = {}) {
    const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), p = g.attributes.position
    if (o.top !== undefined) for (let i = 0; i < p.count; i++) if (p.getY(i) > h / 2) { p.setX(i, p.getX(i) * o.top); p.setZ(i, p.getZ(i) * (o.topD ?? o.top)) }
    return this.add(g, paint, o)
  }
  tube(rTop: number, rBase: number, h: number, paint: Paint, o: Part & { sides?: number } = {}) {
    return this.add(new THREE.CylinderGeometry(rTop, rBase, h, o.sides ?? 20).translate(0, h / 2, 0), paint, { flat: (o.sides ?? 20) < 13, ...o })
  }
  /** Dome with a gently pointed crown. */
  dome(r: number, h: number, paint: Paint, o: Part = {}) {
    const pts = Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI / 2; return new THREE.Vector2(Math.max(0.0001, Math.cos(a) ** 0.92 * r), Math.sin(a) * h) })
    return this.add(new THREE.LatheGeometry(pts, 24), paint, { flat: false, ...o })
  }
  ball(r: number, paint: Paint, o: Part = {}) { return this.add(new THREE.SphereGeometry(r, 14, 10), paint, { flat: false, ...o }) }
  /** Pointed arch, standing on y, facing +z. */
  arch(w: number, h: number, paint: Paint, o: Part & { deep?: number } = {}) {
    const s = new THREE.Shape(), r = w / 2, spring = h - w * 0.62
    s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, spring); s.quadraticCurveTo(r, h - w * 0.2, 0, h); s.quadraticCurveTo(-r, h - w * 0.2, -r, spring)
    return this.add(new THREE.ExtrudeGeometry(s, { depth: o.deep ?? 0.015, bevelEnabled: false, curveSegments: 6 }), paint, o)
  }
  /** A straight bar between two points. */
  bar(a: number[], b: number[], thick: number, paint: Paint, o: Part = {}) {
    const from = new THREE.Vector3(...a as [number, number, number]), dir = new THREE.Vector3(...b as [number, number, number]).sub(from), len = dir.length()
    const g = new THREE.BoxGeometry(thick, len, thick).translate(0, len / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())).translate(from.x, from.y, from.z)
    return this.add(g, paint, o)
  }
  /** Loose triangles, for folded roofs and rock. */
  faces(tris: number[][], paint: Paint, o: Part = {}) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3)); g.computeVertexNormals()
    return this.add(g, paint, o)
  }
  extrude(points: [number, number][], h: number, paint: Paint, o: Part = {}) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2)
    return this.add(g, paint, o)
  }
  /** `rise` is where each point sits between the ground (0) and the top (1): colour drains along it. */
  done(level = false) {
    const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n)
    let top = 0.001; for (let i = 1; i < this.pos.length; i += 3) top = Math.max(top, this.pos[i])
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('out3', f(this.out, 3))
    g.setAttribute('lit', f(this.lit, 1)); g.setAttribute('rise', f(this.pos.filter((_, i) => i % 3 === 1).map(y => (level ? 0.5 : y / top)), 1))
    return g
  }
}

const LEVEL = 'smoothstep(-0.12, 0.12, uPower * 1.26 - 0.13 - vRise)'
/** Painted surface. Colour drains from the top down; lit openings glow while there is power. */
export function skin(power: THREE.IUniform<number>, paper: THREE.Color) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = s => {
    s.uniforms.uPower = power; s.uniforms.uPaper = { value: paper }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit, rise; varying float vLit, vRise;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit; vRise = rise;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit, vRise; uniform float uPower; uniform vec3 uPaper;')
      .replace('#include <color_fragment>', `
        float on = ${LEVEL};
        vec3 ghost = mix(uPaper, vec3(1.0), 0.8 * dot(vColor.rgb, vec3(0.3, 0.5, 0.2)));   // unpowered, but the form can still be read
        diffuseColor.rgb = mix(ghost, vColor.rgb, on);`)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vColor.rgb, vLit * on);\n#include <opaque_fragment>')
  }
  return m
}

export const screen = { value: new THREE.Vector2(1920, 1080) }
/** A thin drawn contour, the same width on screen at any distance. */
export function ink(power: THREE.IUniform<number>, px: number, on = linear(PAINT.cobalt), off = mix(PAINT.cobalt, PAINT.paper, 0.42)) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uPower: power, uPx: { value: px }, uRes: screen, uOn: { value: on }, uOff: { value: off } },
    vertexShader: `attribute vec3 out3; attribute float rise; varying float vRise; uniform float uPx; uniform vec2 uRes;
      void main(){ vRise = rise; mat4 m = projectionMatrix * modelViewMatrix; vec4 p = m * vec4(position, 1.0);
      vec2 d = (m * vec4(out3, 0.0)).xy * uRes; d /= max(length(d), 1e-5); if (dot(out3, out3) < 0.1) d *= 0.0;
      p.xy += d * uPx * (uRes.y / 1080.0) * 2.0 / uRes * p.w; p.z += 0.00003 * p.w; gl_Position = p; }`,
    fragmentShader: `varying float vRise; uniform float uPower; uniform vec3 uOn, uOff;
      void main(){ gl_FragColor = vec4(mix(uOff, uOn, ${LEVEL}), 1.0);
      #include <colorspace_fragment>
      }`,
  })
}
