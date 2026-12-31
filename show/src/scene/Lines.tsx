import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { lineKey } from '../engine/grid'
import { clock, currentStep, getState } from '../show/director'
import { DIRECT, SHOWN_LINES } from '../show/view'
import { PAINT, POS, damp, glsl, linear } from './look'

const vertex = `
  uniform vec3 uA, uB; uniform float uArc, uBow, uRadius, uCut, uGrow;
  varying float vU; varying vec3 vN; varying float vLen;
  vec3 along(float u) {
    vec3 dir = normalize(uB - uA); vec3 side = vec3(-dir.z, 0.0, dir.x);
    float hump = 4.0 * u * (1.0 - u);
    vec3 p = mix(uA, uB, u) + vec3(0.0, uArc * hump, 0.0) + side * uBow * hump;
    float mid = 1.0 - abs(u - 0.5) * 2.0;           // broken ends fall to the ground
    p.y = mix(p.y, mix(uA.y, uB.y, u) + 0.02, uCut * smoothstep(0.0, 0.85, mid));
    return p;
  }
  void main() {
    float u = position.x;
    vec3 p = along(u), q = along(min(u + 0.01, 1.0)), o = along(max(u - 0.01, 0.0));
    vec3 t = normalize(q - o), s = normalize(cross(t, vec3(0.0, 1.0, 0.0))), up = cross(s, t);
    vN = s * position.y + up * position.z; vU = u; vLen = distance(uA, uB);
    gl_Position = projectionMatrix * viewMatrix * vec4(p + vN * uRadius, 1.0);
  }`
const fragment = /* glsl */ `
  uniform vec3 uPaint; uniform float uCut, uGrow, uLive, uPhase, uPulse, uFlash, uSnap, uCase;
  varying float vU; varying vec3 vN; varying float vLen;
  void main() {
    if (vU > uGrow) discard;
    float gap = abs(vU - 0.5) * vLen;
    float jag = 0.10 * sin(atan(vN.y, vN.x) * 3.0);
    float edge = uCut * min(0.55, vLen * 0.2) + (uCut > 0.02 ? jag * uCut : 0.0);
    if (gap < edge) discard;
    if (uCase > 0.5) { gl_FragColor = vec4(1.0); return; }   // the white outline behind every line
    float light = 0.80 + 0.26 * clamp(dot(normalize(vN), normalize(vec3(0.3, 1.0, 0.45))), 0.0, 1.0);
    float beat = fract(vU * max(1.0, floor(vLen / 0.95)) - uPhase);
    float bead = smoothstep(0.0, 0.05, beat) * (1.0 - smoothstep(0.16, 0.22, beat));
    vec3 col = mix(uPaint * light, ${glsl('#ffc23d')}, bead * uLive * uPulse);
    vec3 hurt = ${glsl(PAINT.vermilion)};
    col = mix(col, hurt, uSnap * (1.0 - step(edge + 0.34, gap)));      // broken ends keep a red tip
    col = mix(col, uFlash > 0.55 ? vec3(1.0) : hurt, smoothstep(0.0, 0.25, uFlash));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`

function tube(segments = 56, around = 8) {
  const g = new THREE.BufferGeometry(), p: number[] = [], idx: number[] = []
  for (let i = 0; i <= segments; i++) for (let j = 0; j < around; j++) {
    const a = (j / around) * Math.PI * 2
    p.push(i / segments, Math.cos(a), Math.sin(a))
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < around; j++) {
    const a = i * around + j, b = i * around + ((j + 1) % around)
    idx.push(a, a + around, b, b, a + around, b + around)
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx)
  return g
}

const C = { on: linear(PAINT.cobalt), over: linear(PAINT.vermilion), cut: linear('#5d6685'), idle: linear('#7782a3'), fresh: linear(PAINT.parrot), dim: linear('#8c9bd8') }
/** Sideways bend, so lines that share a corridor stay apart in the flat graph. */
const bow = (k: string) => (k === DIRECT ? 0.95 : k === 'karachi|sukkur' ? -0.7 : k === 'multan|sukkur' ? -0.35 : k === 'faisalabad|tarbela' ? 0.45 : k === 'multan|thar' ? 0.25 : 0)
export const arcOf = (len: number) => 0.42 + len * 0.17

export const lineShape = SHOWN_LINES.map(l => {
  const k = lineKey(l), a = POS[l.a], b = POS[l.b]
  return { l, k, a, b, len: a.distanceTo(b), bow: bow(k) }
})

const CLEAR: Record<string, number> = { karachi: 0.56, multan: 0.56, lahore: 0.5 }

export function Lines() {
  const geometry = useMemo(() => tube(), [])
  const items = useMemo(() => lineShape.map(s => {
    const uniforms: Record<string, THREE.IUniform> = {
        uA: { value: s.a.clone() }, uB: { value: s.b.clone() }, uArc: { value: arcOf(s.len) }, uBow: { value: 0 }, uRadius: { value: 0.05 },
        uCut: { value: 0 }, uGrow: { value: 0 }, uLive: { value: 0 }, uPhase: { value: 0 }, uPulse: { value: 1 }, uPaint: { value: C.on.clone() },
        uFlash: { value: 0 }, uSnap: { value: 0 }, uCase: { value: 0 },
    }
    const shader = { vertexShader: vertex, fragmentShader: fragment }
    return {
      ...s, phase: 0, was: 'hidden' as string,
      material: new THREE.ShaderMaterial({ ...shader, side: THREE.DoubleSide, uniforms }),
      outline: new THREE.ShaderMaterial({ ...shader, side: THREE.BackSide, uniforms: { ...uniforms, uCase: { value: 1 }, uRadius: { value: 0.09 } } }),
    }
  }), [])

  useFrame((_, dt) => {
    const { view, hover } = getState(), step = currentStep(), blink = 0.5 + 0.5 * Math.sin(clock.now() * 11)
    for (const it of items) {
      const v = view.lines[it.k], u = it.material.uniforms, live = v.s === 'on' || v.s === 'over'
      const load = Math.abs(v.flow) / it.l.cap
      u.uGrow.value = damp(u.uGrow.value, v.s === 'hidden' ? -0.05 : 1.02, 3.4, dt)
      if (v.s === 'cut' && (it.was === 'on' || it.was === 'over')) u.uFlash.value = 1
      it.was = v.s
      u.uFlash.value = Math.max(0, u.uFlash.value - dt * 2.4)
      u.uSnap.value = damp(u.uSnap.value, v.s === 'cut' ? 1 : 0, 8, dt)
      u.uCut.value = damp(u.uCut.value, v.s === 'cut' && u.uFlash.value < 0.6 ? 1 : 0, 9, dt)
      u.uLive.value = damp(u.uLive.value, live ? 1 : 0, 6, dt)
      const lift = step.flat ? 0 : 1
      u.uArc.value = damp(u.uArc.value, arcOf(it.len) * lift + (step.flat && it.k === DIRECT ? 0.1 : 0), 3, dt)
      u.uBow.value = damp(u.uBow.value, it.bow * (step.flat ? 1 : 0.35), 3, dt)
      // cables stop at the edge of a monument instead of running through it
      const off = (id: string) => (step.flat ? 0 : CLEAR[id] ?? 0), high = (id: string) => (step.flat ? 0.12 : CLEAR[id] ? 0.14 : 0.62)
      const dx = (it.b.x - it.a.x) / it.len, dz = (it.b.z - it.a.z) / it.len, A = u.uA.value, B = u.uB.value
      A.x = damp(A.x, it.a.x + dx * off(it.l.a), 3, dt); A.z = damp(A.z, it.a.z + dz * off(it.l.a), 3, dt); A.y = damp(A.y, it.a.y + high(it.l.a), 3, dt)
      B.x = damp(B.x, it.b.x - dx * off(it.l.b), 3, dt); B.z = damp(B.z, it.b.z - dz * off(it.l.b), 3, dt); B.y = damp(B.y, it.b.y + high(it.l.b), 3, dt)
      const width = v.s === 'over' ? 0.12 + 0.045 * blink : v.hot || hover === it.k ? 0.105 : view.dim && live ? 0.045 : live || v.s === 'cut' ? 0.055 + Math.min(load, 1) * 0.03 : 0.045
      u.uRadius.value = damp(u.uRadius.value, width, 9, dt)
      it.outline.uniforms.uRadius.value = u.uRadius.value + (v.hot ? 0.055 : 0.032)
      const paint = v.s === 'over' ? C.over : v.s === 'cut' ? C.cut : v.s === 'idle' ? C.idle : hover === it.k ? C.over : v.fresh ? C.fresh : view.dim && !v.hot ? C.dim : C.on
      u.uPaint.value.lerp(paint, 1 - Math.exp(-8 * dt))
      const toB = (v.flow >= 0 ? 1 : -1)
      it.phase += dt * toB * (0.35 + Math.min(1.8, load) * 0.95)
      u.uPhase.value = it.phase
    }
  })
  return <>{items.map(it => <group key={it.k}><mesh geometry={geometry} material={it.outline} frustumCulled={false} /><mesh geometry={geometry} material={it.material} frustumCulled={false} /></group>)}</>
}
