import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { clock, currentStep, getState, painted } from '../show/director'
import { SHOWN_CITIES } from '../show/view'
import { ink, screen, skin } from './Kit'
import { SITE, landmark, node, rings } from './Landmarks'
import { CLOTH, PAINT, POS, damp, glsl, linear } from './look'

const PAPER = linear(CLOTH.side)

/** Light on the ground. Sparks shoot outwards when power arrives and are pulled back in when it leaves. */
const rays = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uAge: { value: 1 }, uIn: { value: 0 } },
  vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 p; uniform float uAge, uIn;
    void main(){
      float r = length(p), a = atan(p.y, p.x) * 8.0 / 3.14159265, aa = fwidth(r) * 1.2;
      float go = uIn > 0.5 ? 1.0 - uAge * uAge : 1.0 - pow(1.0 - uAge, 3.0);
      float head = 0.42 + 0.85 * go, len = 0.4 * sin(3.14159 * min(1.0, uAge * 0.92 + 0.08));
      float along = (head - r) / max(len, 0.001);
      if (along < 0.0 || along > 1.0) discard;
      float across = abs(fract(a) - 0.5) * r * 0.3927;
      float w = 0.022;
      float k = 1.0 - smoothstep(w - aa, w, across), core = 1.0 - smoothstep(w * 0.6 - aa, w * 0.6, across);
      gl_FragColor = vec4(mix(vec3(1.0), ${glsl(PAINT.marigold)}, core), k);
      #include <colorspace_fragment>
    }`,
})
/** A soft shadow for the opening, when the first landmark stands on a blank page with no ground to catch one. */
const softShadow = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uK: { value: 0 } },
  vertexShader: 'varying vec2 p; void main(){ p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 p; uniform float uK; void main(){ float d = 1.0 - smoothstep(0.3, 1.0, length(p)); gl_FragColor = vec4(${glsl(PAINT.cobalt)}, d * 0.24 * uK); 
    #include <colorspace_fragment>
  }`,
})

/** On the map every place is a small landmark. In graph view it becomes a node. */
function build(id: string, station: boolean, ringShapes: Record<string, THREE.BufferGeometry>) {
  const root = new THREE.Group(), power = { value: 0 }, paint = skin(power, PAPER), line = ink(power, 1.2)
  const drawn = (g: THREE.BufferGeometry) => { const a = new THREE.Mesh(g, paint), b = new THREE.Mesh(g, line); a.castShadow = true; return new THREE.Group().add(a, b) }
  const tower = drawn(landmark(id)), ball = drawn(node(id, station))
  const haloPaint = new THREE.MeshBasicMaterial({ color: PAINT.vermilion }), haloLine = ink({ value: 1 }, 2.4, linear(PAINT.white), linear(PAINT.white))
  const halo = new THREE.Group().add(new THREE.Mesh(ringShapes.critical, haloPaint), new THREE.Mesh(ringShapes.critical, haloLine))
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), rays()); glow.position.y = 0.03; glow.renderOrder = 1
  root.add(tower, ball, halo, glow)
  let shade: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null
  if (id === 'karachi') { shade = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.75).rotateX(-Math.PI / 2).translate(0.2, 0, -0.06), softShadow()); root.add(shade) }
  root.position.copy(POS[id])
  return { id, root, tower, ball, halo, haloPaint, glow, shade, powered: power, was: 'hidden', age: 1, power: 0, show: 0, flat: 0, mark: 0, line, haloLine, lean: (id.length % 2 ? 1 : -1) * SITE[id].lean }
}

export function Cities() {
  const items = useMemo(() => {
    const shapes = Object.fromEntries(Object.entries(rings).map(([k, f]) => [k, f()]))
    return SHOWN_CITIES.map(c => ({ ...build(c.id, c.gen >= 1000, shapes), shapes }))
  }, [])
  useFrame(({ gl, camera }, dt) => {
    const { view, hover } = getState(), step = currentStep(), t = clock.now()
    gl.getDrawingBufferSize(screen.value)
    for (const it of items) {
      const s = view.cities[it.id], mark = view.marks[it.id]
      if (s !== it.was) {
        if (s !== 'hidden' && !(it.was === 'hidden' && s === 'off')) { it.age = 0; it.glow.material.uniforms.uIn.value = s === 'off' ? 1 : 0 }
        it.was = s
      }
      it.age = Math.min(1, it.age + dt / 1.1)
      it.show = damp(it.show, s === 'hidden' ? 0 : 1, 5, dt)
      it.power = damp(it.power, s === 'on' ? 1 : 0, 5, dt)
      it.flat = damp(it.flat, step.flat, 4, dt)
      it.mark = damp(it.mark, mark ? 1 : 0, 9, dt)
      it.powered.value = it.power
      it.root.visible = it.show > 0.01
      const up = it.show * (1 - it.flat)
      it.glow.visible = it.age < 1 && up > 0.3
      it.glow.material.uniforms.uAge.value = it.age
      it.tower.visible = up > 0.01
      it.tower.scale.set(up, up * (it.lean ? 0.38 + 0.62 * it.power : 1), up)   // without power it sinks, unless it is a monument
      it.tower.rotation.z = (1 - it.power) * it.lean                       // and leans
      const lost = 0.62 + 0.38 * Math.max(it.power, it.mark)
      const size = it.show * it.flat * lost * (hover === it.id ? 1.25 : 1) + it.mark * 0.18
      it.ball.visible = it.flat > 0.02
      it.ball.scale.setScalar(Math.max(0.001, size))
      it.ball.position.y = 0.17 * size; it.halo.position.y = 0.14           // the plate always rests on the ground
      it.halo.visible = it.mark > 0.02
      const busy = mark === 'current' || mark === 'critical'
      it.halo.scale.setScalar(Math.max(0.001, it.mark * (busy ? 1.05 + 0.07 * Math.sin(t * 6) : 0.92)))
      it.halo.rotation.y = mark === 'current' ? t * 0.7 : 0
      if (mark) {
        const shape = it.shapes[mark === 'queued' || mark === 'current' ? mark : 'critical']
        for (const m of it.halo.children as THREE.Mesh[]) m.geometry = shape
        it.haloLine.uniforms.uOn.value.set(mark === 'queued' ? PAINT.cobalt : PAINT.white); it.haloLine.uniforms.uPx.value = mark === 'queued' ? 1.4 : 2.4
        it.haloPaint.color.set(mark === 'queued' ? PAINT.marigold : mark === 'current' ? PAINT.violet : PAINT.vermilion)
      }
      if (hover === it.id && !step.flat) it.tower.scale.multiplyScalar(1.18)
      if (it.shade) {                                                      // close up, stand behind the name instead of under it
        const blank = 1 - THREE.MathUtils.smoothstep(painted(), 0.05, 1.6), near = 1 - THREE.MathUtils.smoothstep(camera.position.distanceTo(it.root.position), 7, 20)
        it.tower.position.z = it.shade.position.z = -0.52 * blank; it.tower.position.x = it.shade.position.x = 0.1 * blank; it.line.uniforms.uPx.value = 1.2 + 0.8 * near
        it.shade.visible = blank > 0.01 && up > 0.01; it.shade.scale.setScalar(Math.max(0.001, up)); it.shade.material.uniforms.uK.value = blank * it.power
      }
    }
  })
  return <>{items.map(it => <primitive key={it.id} object={it.root} />)}</>
}
