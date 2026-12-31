import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import land from '../data/land.json'
import { currentStep, getState, painted } from '../show/director'
import { SHOWN_CITIES } from '../show/view'
import { CLOTH, DAWN, JUNAGADH, PATCH, POS, TOP, damp, glsl, linear } from './look'

const N = SHOWN_CITIES.length

/* ---- The coast, measured once: how far every point of the sea or land is from the edge ---- */
const SIZE = 300, X0 = -10.2, Y0 = -12, SPAN = 22
/** Distance to the outline in map units, negative on land. The sea uses it for the shadow and the shallows. */
export const COAST = (() => {
  const far = new Float32Array(SIZE * SIZE), half = new Uint16Array(SIZE * SIZE)
  const seg = Float64Array.from(land.rings.flatMap(r => r.flatMap(([x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return [x, y, u - x, v - y, 1 / ((u - x) ** 2 + (v - y) ** 2 || 1)] })))
  const count = seg.length / 5, near = new Float64Array(count), BLOCK = 10, unit = SPAN / SIZE, radius = BLOCK * unit * 0.71
  const reach = (k: number, px: number, py: number) => {            // squared distance to one piece of the outline
    const dx = seg[k + 2], dy = seg[k + 3], ox = px - seg[k], oy = py - seg[k + 1]
    let t = (ox * dx + oy * dy) * seg[k + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t
    return (ox - dx * t) ** 2 + (oy - dy * t) ** 2
  }
  const within = (px: number, py: number) => {
    let inside = false
    for (let k = 0; k < seg.length; k += 5) { const dy = seg[k + 3], oy = py - seg[k + 1]; if ((oy < 0) !== (oy - dy < 0) && px - seg[k] < seg[k + 2] * oy / dy) inside = !inside }
    return inside
  }
  // work in blocks: only the few pieces that could be nearest to a block are measured for each of its points
  for (let bj = 0; bj < SIZE; bj += BLOCK) for (let bi = 0; bi < SIZE; bi += BLOCK) {
    const cx = X0 + (bi + BLOCK / 2) * unit, cy = Y0 + (bj + BLOCK / 2) * unit
    let least = 1e9
    for (let n = 0; n < count; n++) { near[n] = Math.sqrt(reach(n * 5, cx, cy)); if (near[n] < least) least = near[n] }
    const few: number[] = []; for (let n = 0; n < count; n++) if (near[n] <= least + 2 * radius) few.push(n * 5)
    const edge = least <= radius, side = within(cx, cy)
    for (let j = bj; j < bj + BLOCK; j++) for (let i = bi; i < bi + BLOCK; i++) {
      const px = X0 + (i + 0.5) * unit, py = Y0 + (j + 0.5) * unit, at = j * SIZE + i
      let best = 1e9; for (const k of few) { const d = reach(k, px, py); if (d < best) best = d }
      far[at] = Math.sqrt(best) * ((edge ? within(px, py) : side) ? -1 : 1); half[at] = THREE.DataUtils.toHalfFloat(far[at])
    }
  }
  const map = new THREE.DataTexture(half, SIZE, SIZE, THREE.RedFormat, THREE.HalfFloatType)
  map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true
  return { map, far, glsl: `vec2((q.x - (${X0.toFixed(1)})) / ${SPAN.toFixed(1)}, (q.y - (${Y0.toFixed(1)})) / ${SPAN.toFixed(1)})` }
})()

/** Closed loops that follow the coast at a fixed distance. */
function loops(level: number) {
  const { far } = COAST, spot = new Map<number, [number, number]>(), join = new Map<number, number[]>()
  const cross = (a: number, b: number) => {                                  // where the loop passes between two neighbouring samples
    const va = far[a] - level, vb = far[b] - level
    if (va < 0 === vb < 0) return -1
    const k = a * 2 + (b - a === 1 ? 0 : 1), t = va / (va - vb), x = (a % SIZE) + (b - a === 1 ? t : 0), y = Math.floor(a / SIZE) + (b - a === 1 ? 0 : t)
    spot.set(k, [X0 + (x + 0.5) / SIZE * SPAN, Y0 + (y + 0.5) / SIZE * SPAN]); return k
  }
  for (let j = 0; j < SIZE - 1; j++) for (let i = 0; i < SIZE - 1; i++) {
    const a = j * SIZE + i, low = far[a] < level
    if (low === far[a + 1] < level && low === far[a + SIZE] < level && low === far[a + SIZE + 1] < level) continue
    const hits = [cross(a, a + 1), cross(a, a + SIZE), cross(a + 1, a + 1 + SIZE), cross(a + SIZE, a + SIZE + 1)].filter(k => k >= 0)
    for (let h = 0; h + 1 < hits.length; h += 2) for (const [p, q] of [[hits[h], hits[h + 1]], [hits[h + 1], hits[h]]]) join.set(p, [...(join.get(p) ?? []), q])
  }
  const seen = new Set<number>(), out: [number, number][][] = []
  for (const first of spot.keys()) {
    if (seen.has(first)) continue
    let k: number | undefined = first, path: [number, number][] = []
    while (k !== undefined) { seen.add(k); path.push(spot.get(k)!); k = join.get(k)?.find(x => !seen.has(x)) }
    for (let pass = 0; pass < 5; pass++) path = path.map((p, i) => { const a = path.at(i - 1)!, b = path[(i + 1) % path.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4] })
    out.push(path)
  }
  return out
}

/** Running stitch, sewn along the coast. Each stitch is one small quad that knows its nearest city and its row. */
function stitches(rows: { level: number; width: number; step: number; fade: number }[]) {
  const pos: number[] = [], tag: number[] = [], idx: number[] = []
  for (const { level, width, step, fade } of rows) for (const path of loops(level)) {
    const at = [0]
    for (let i = 1; i <= path.length; i++) at.push(at[i - 1] + Math.hypot(path[i % path.length][0] - path[i - 1][0], path[i % path.length][1] - path[i - 1][1]))
    const total = at[path.length], count = Math.round(total / step)
    if (count < 8) continue
    let i = 1
    const point = (s: number) => { while (i < path.length && at[i] < s) i++; const a = path[i - 1], b = path[i % path.length], t = (s - at[i - 1]) / (at[i] - at[i - 1] || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }
    for (let n = 0; n < count; n++) {
      const a = point(n * total / count), b = point((n + 0.58) * total / count), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const sx = -(b[1] - a[1]) / len * width / 2, sy = (b[0] - a[0]) / len * width / 2, o = pos.length / 3
      let city = 0, best = 1e9
      SHOWN_CITIES.forEach((c, k) => { const d = Math.hypot(POS[c.id].x - a[0], -POS[c.id].z - a[1]); if (c.id !== 'gwadar' && d < best) { best = d; city = k } })
      pos.push(a[0] + sx, a[1] + sy, 0, a[0] - sx, a[1] - sy, 0, b[0] + sx * 0.7, b[1] + sy * 0.7, 0, b[0] - sx * 0.7, b[1] - sy * 0.7, 0)
      for (let v = 0; v < 4; v++) tag.push(city, fade)
      idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tag', new THREE.Float32BufferAttribute(tag, 2)); g.setIndex(idx)
  return g
}

/** The country as a ralli quilt: every city owns a patch, block-printed and hand stitched. A failed patch drains to undyed cotton. */
export function Land() {
  const mesh = useRef<THREE.Mesh>(null!), echo = useRef<THREE.Mesh>(null!)
  const uniforms = useMemo(() => ({
    uCity: { value: SHOWN_CITIES.map(c => new THREE.Vector2(POS[c.id].x, -POS[c.id].z)) },
    uPaint: { value: SHOWN_CITIES.map(c => linear(PATCH[c.id])) },
    uPower: { value: SHOWN_CITIES.map(() => 0) },
    uShow: { value: SHOWN_CITIES.map(() => 0) },
    uFlat: { value: 0 }, uPainted: { value: 99 }, uStart: { value: new THREE.Vector2(POS.karachi.x, -POS.karachi.z) }, uCoast: { value: COAST.map }, uSea: { value: 0 }, uClear: { value: 1 },
  }), [])

  const geometry = useMemo(() => {
    const shapes = land.rings.map(r => new THREE.Shape(r.map(([x, y]) => new THREE.Vector2(x, y))))
    const g = new THREE.ExtrudeGeometry(shapes, { depth: TOP, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(0, 0, -0.05)
    // how far along the outline each corner sits, so the border pattern can run around the country
    const dots = land.rings.flatMap(r => { let s = 0; return r.map(([x, y], i) => { if (i) s += Math.hypot(x - r[i - 1][0], y - r[i - 1][1]); return [x, y, s] }) })
    const p = g.attributes.position, run = new Float32Array(p.count), known = new Map<string, number>()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), k = `${x.toFixed(3)},${y.toFixed(3)}`
      if (!known.has(k)) { let best = 1e9, s = 0; for (const d of dots) { const e = (d[0] - x) ** 2 + (d[1] - y) ** 2; if (e < best) { best = e; s = d[2] } } known.set(k, s) }
      run[i] = known.get(k)!
    }
    g.setAttribute('run', new THREE.BufferAttribute(run, 1))
    return g
  }, [])

  const material = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ transparent: true })
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float run; varying vec3 vAt; varying vec3 vFace; varying float vRun;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vFace = normal; vRun = run;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt; varying vec3 vFace; varying float vRun;
        uniform vec2 uCity[${N}]; uniform vec3 uPaint[${N}]; uniform float uPower[${N}]; uniform float uShow[${N}]; uniform float uFlat, uPainted; uniform vec2 uStart; uniform sampler2D uCoast;
        // lighten the way paint does: mixing in display space keeps blue from drifting to lavender
        vec3 tint(vec3 c, float k) { vec3 g = mix(sqrt(c), vec3(1.0), k); return g * g; }
        // three printing blocks: ajrak star, interlaced circles, ralli diamonds. 1 = printed, 0 = bare
        float block(vec2 q, float kind) {
          vec2 g = abs(fract(q) - 0.5); float aa = length(fwidth(q)) * 0.6;
          if (kind < 0.5) {
            float star = min(max(g.x, g.y), (g.x + g.y) * 0.7071);
            float cross = min(max(0.5 - g.x, 0.5 - g.y), (1.0 - g.x - g.y) * 0.7071);
            return max(smoothstep(aa, -aa, abs(star - 0.27) - 0.034), max(smoothstep(aa, -aa, length(g) - 0.10), smoothstep(aa, -aa, cross - 0.12)));
          }
          if (kind < 1.5) {
            float a = length(g - vec2(0.5, 0.5)), b = length(g + vec2(0.5, -0.5)), c = length(g + vec2(-0.5, 0.5));
            float petal = min(max(a, b), max(a, c)) - 0.655;
            return max(smoothstep(aa, -aa, petal), smoothstep(aa, -aa, length(g) - 0.07));
          }
          float d = g.x + g.y;
          return max(smoothstep(aa, -aa, abs(d - 0.36) - 0.045), max(smoothstep(aa, -aa, d - 0.15), smoothstep(aa, -aa, 0.86 - d)));
        }`)
        .replace('#include <color_fragment>', `
        vec2 p = vAt.xy; vec2 fromStart = p - uStart;
        float brush = 0.0;
        if (uPainted < 90.0) {                                                  // only while the opening scene paints the country
          brush = length(fromStart) + 0.12 * uPainted / (1.0 + uPainted * 0.35) * abs(sin(atan(fromStart.y, fromStart.x) * 9.0));
          if (brush > uPainted) discard;
        }
        vec2 cut = p + 0.045 * vec2(sin(p.y * 2.7 + 0.6), sin(p.x * 2.3));       // scissors, not a ruler
        float d1 = 1e5, d2 = 1e5, pw = 0.0, kind = 0.0; vec2 c = vec2(0.0), c2 = vec2(50.0); vec3 paint = vec3(1.0);
        for (int i = 0; i < ${N}; i++) {
          if (uShow[i] < 0.01) continue;
          vec2 to = cut - uCity[i]; float d = dot(to, to) + (1.0 - uShow[i]) * 120.0;   // squared, which is all the border needs
          if (d < d1) { d2 = d1; c2 = c; d1 = d; c = uCity[i]; paint = uPaint[i]; pw = uPower[i]; kind = mod(float(i), 3.0); }
          else if (d < d2) { d2 = d; c2 = uCity[i]; }
        }
        vec2 rel = p - c; float r = length(rel); float a = r < 0.8 ? atan(rel.y, rel.x) : 0.0;                            // the angle only matters inside the medallion
        float aa = fwidth(r) * 1.2 + 0.004;
        float edge = (d2 - d1) / max(0.01, 2.0 * distance(c, c2));  // true distance to the border
        vec2 q = p; float coast = -texture2D(uCoast, ${COAST.glsl}).r;
        // the printed cloth, quiet near the city so names and lines stay clear
        float print = block(p * 1.7, kind) * smoothstep(0.75, 1.5, r);
        vec3 deep = paint * paint * 0.72;
        vec3 col = paint * (0.96 + 0.05 * sin(p.x * 0.9 + p.y * 0.6));
        col = mix(col, tint(paint, 0.30), print * 0.8);
        // a painted medallion under each city
        float hex = cos(mod(a, 1.0471976) - 0.5235988), bloom = 0.60 / hex;
        col = mix(col, tint(paint, 0.34), 1.0 - smoothstep(-aa, aa, r - bloom));
        float heart = 1.0 - smoothstep(-aa, aa, r - 0.37 / hex);
        col = mix(col, ${glsl('#fffaf2')}, heart);
        // seam: a white join, a deep fold, then one row of running stitch
        vec2 across = normalize(c2 - c); float along = dot(p - c, vec2(-across.y, across.x));
        float thread = (1.0 - smoothstep(0.011, 0.011 + aa, abs(edge - 0.155))) * (1.0 - smoothstep(0.26, 0.26 + aa * 5.0, abs(fract(along * 6.0) - 0.5))) * step(0.20, coast);
        float seam = 1.0 - smoothstep(0.034, 0.034 + aa, edge);
        float hem = 1.0 - smoothstep(0.040, 0.040 + aa, coast);
        col = mix(col, deep, 1.0 - smoothstep(0.085, 0.085 + aa, edge));
        col = mix(col, vec3(1.0), max(max(seam, hem), thread * 0.85));
        float reach = pw * 9.5;
        float on = smoothstep(-0.18, 0.18, reach - r - 0.2) * step(0.004, pw);
        vec3 paper = ${glsl(CLOTH.top)}; vec3 ink = ${glsl(CLOTH.thread)};
        paper = mix(paper, ink, 0.20 * print + 0.5 * thread);
        paper = mix(paper, vec3(1.0), 0.85 * max(max(heart, hem), seam));
        col = mix(paper, col, on);
        col = mix(vec3(1.0), col, smoothstep(0.0, 0.10, uPainted - brush));
        // a bright rim runs ahead of the colour while it is moving
        col = mix(col, vec3(1.0), (1.0 - smoothstep(0.0, 0.16, abs(reach - r - 0.2))) * step(0.01, pw) * step(pw, 0.97) * 0.8);
        bool apart = abs(p.x - ${JUNAGADH.x.toFixed(3)}) < 1.5 && abs(p.y - ${JUNAGADH.y.toFixed(3)}) < 1.0;
        if (apart) { col = mix(${glsl(CLOTH.apart)}, vec3(1.0), hem); on = 0.0; }
        if (vFace.z < 0.5) {                                                    // the edge: painted truck-body trim
          float h = clamp((vAt.z + 0.1) / ${(TOP + 0.1).toFixed(2)}, 0.0, 1.0), ah = fwidth(h) + 0.01;
          float tooth = abs(fract(vRun * 3.2) - 0.5) * 2.0;
          vec3 side = mix(${glsl(CLOTH.trimDeep)}, ${glsl(CLOTH.trim)}, smoothstep(-ah, ah, 0.12 + tooth * 0.52 - h));
          side = mix(side, ${glsl(CLOTH.piping)}, smoothstep(-ah, ah, h - 0.76) );
          vec3 bare = mix(${glsl(CLOTH.side)}, ${glsl(CLOTH.top)}, smoothstep(-ah, ah, h - 0.76) * 0.6);
          col = mix(apart ? mix(${glsl(CLOTH.apartSide)}, vec3(1.0), smoothstep(-ah, ah, h - 0.76)) : bare, side, on);
          col = mix(col, vec3(1.0), uFlat);
        }
        col = tint(col, uFlat * (apart ? 0.5 : mix(0.12, 0.62, on)));
        diffuseColor.rgb = col;`)
    }
    return m
  }, [uniforms])

  /* the stitches that follow the coast: one row on the land, three echoing out over the water */
  const thread = useMemo(() => {
    const make = (sea: number) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, side: THREE.DoubleSide, uniforms: { ...uniforms, uSea: { value: sea } },
      vertexShader: `attribute vec2 tag; uniform float uPower[${N}]; varying vec2 vP; varying float vOn, vFade;
        void main() { vP = position.xy; vOn = uPower[int(tag.x + 0.5)]; vFade = tag.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec2 uStart; uniform float uPainted, uFlat, uSea, uClear; varying vec2 vP; varying float vOn, vFade;
        void main() { if (distance(vP, uStart) > uPainted - 0.3) discard;
          vec3 col = uSea > 0.5 ? ${glsl(DAWN.thread)} : mix(${glsl(CLOTH.thread)}, vec3(1.0), vOn);
          gl_FragColor = vec4(col, vFade * uClear * (uSea > 0.5 ? 1.0 : 1.0 - 0.3 * uFlat));
          #include <colorspace_fragment>
        }`,
    })
    return {
      inner: stitches([{ level: -0.15, width: 0.036, step: 0.19, fade: 1 }]), innerPaint: make(0),
      outer: stitches([{ level: 0.30, width: 0.055, step: 0.30, fade: 0.95 }, { level: 0.62, width: 0.05, step: 0.30, fade: 0.6 }, { level: 0.94, width: 0.045, step: 0.30, fade: 0.32 }]), outerPaint: make(1),
    }
  }, [uniforms])

  useFrame((_, dt) => {
    const { view } = getState(), step = currentStep()
    SHOWN_CITIES.forEach((c, i) => {
      const s = view.cities[c.id]
      uniforms.uShow.value[i] = damp(uniforms.uShow.value[i], s === 'hidden' ? 0 : 1, 5, dt)
      uniforms.uPower.value[i] = damp(uniforms.uPower.value[i], s === 'on' ? 1 : 0, s === 'on' ? 1.7 : 3.2, dt)
    })
    uniforms.uPainted.value = painted()
    uniforms.uFlat.value = damp(uniforms.uFlat.value, step.flat, 3, dt)
    const m = mesh.current
    m.scale.z = damp(m.scale.z, step.flat ? 0.12 : 1, 3, dt)
    m.position.y = TOP * (1 - m.scale.z)
    material.opacity = damp(material.opacity, step.land, 2, dt)
    uniforms.uClear.value = material.opacity
    m.visible = echo.current.visible = step.stage === 'map'
  })
  return <>
    <mesh ref={echo} geometry={thread.outer} material={thread.outerPaint} rotation-x={-Math.PI / 2} position-y={-0.3} renderOrder={-1} />
    <mesh ref={mesh} geometry={geometry} material={material} rotation-x={-Math.PI / 2} receiveShadow castShadow>
      <mesh geometry={thread.inner} material={thread.innerPaint} position-z={TOP + 0.004} renderOrder={1} />
    </mesh>
  </>
}
