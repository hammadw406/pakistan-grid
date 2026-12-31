import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { breakThing, currentStep, getState, painted, setHover, tick, useShow } from '../show/director'
import { Cities } from './Cities'
import { COAST, Land } from './Land'
import { Lines } from './Lines'
import { Rig } from './Rig'
import { DAWN, PAINT, POS, damp, glsl } from './look'
import { pick, placeLabels } from './Labels'

function Director() {
  useFrame(() => tick(), -2)
  useFrame(({ camera, size }) => placeLabels(camera, size.width, size.height))
  return null
}

const WHITE = new THREE.Color('#ffffff')
/** A foggy January sunrise lying on still water. The sun is in the east, low on the right, so the country throws its shadow west. */
function Sea() {
  const m = useRef<THREE.ShaderMaterial>(null!)
  useFrame(({ scene, gl }, dt) => {
    const u = m.current.uniforms, { view } = getState(), all = Object.values(view.cities), off = all.filter(s => s === 'off').length
    u.t.value += dt; u.uPainted.value = painted()
    u.lost.value = damp(u.lost.value, currentStep().flat ? 0 : off / Math.max(1, all.filter(s => s !== 'hidden').length), 1.6, dt)
    u.lift.value = damp(u.lift.value, currentStep().stage === 'map' ? (currentStep().flat ? 0.22 : 1) : 0, 3, dt)
    u.coast.value = damp(u.coast.value, currentStep().stage === 'map' && !currentStep().land ? 0 : 1, 3, dt)   // no country, no shadow
    gl.getDrawingBufferSize(u.res.value)
    u.white.value = 1 - THREE.MathUtils.smoothstep(painted(), 0.6, 9)       // the blank page slowly becomes the sea
    ;(scene.background as THREE.Color).copy(u.top.value).lerp(WHITE, u.white.value)
  })
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.32} renderOrder={-2}>
      <planeGeometry args={[160, 160]} />
      <shaderMaterial ref={m} depthWrite={false} uniforms={{ t: { value: 0 }, white: { value: 0 }, lost: { value: 0 }, lift: { value: 1 }, coast: { value: 1 }, uPainted: { value: 99 }, uStart: { value: new THREE.Vector2(POS.karachi.x, -POS.karachi.z) }, uCoast: { value: COAST.map }, res: { value: new THREE.Vector2(1, 1) }, top: { value: new THREE.Color(DAWN.top) } }}
        vertexShader="varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }"
        fragmentShader={`varying vec2 p; uniform float t, white, lost, lift, coast, uPainted; uniform vec2 res, uStart; uniform vec3 top; uniform sampler2D uCoast;
          float shore(vec2 q) { return texture2D(uCoast, ${COAST.glsl}).r; }
          float pow2(float x) { return x * x; }
          void main(){ vec2 s = gl_FragCoord.xy / res;
          // the sky slopes: clear blue in the west, warm in the south, with the sun itself low in the east
          float y = clamp(s.y + (0.5 - s.x) * 0.22, 0.0, 1.0);
          vec3 sky = mix(${glsl(DAWN.low)}, ${glsl(DAWN.mid)}, smoothstep(0.0, 0.42, y));
          sky = mix(sky, ${glsl(DAWN.haze)}, smoothstep(0.34, 0.66, y)); sky = mix(sky, top, smoothstep(0.58, 1.0, y));
          vec2 toSun = (s - vec2(0.97, 0.30)) * vec2(1.35, 1.0);
          sky = mix(sky, ${glsl(DAWN.sun)}, 0.92 / (1.0 + dot(toSun, toSun) * 7.0 + pow2(dot(toSun, toSun) * 4.0)));
          // banks of winter fog, drifting slowly
          float bank = sin(s.y * 17.0 + sin(s.x * 3.1 + t * 0.03) * 1.6) * sin(s.x * 2.3 - t * 0.02 + s.y * 5.0);
          sky = mix(sky, vec3(1.0), 0.16 * smoothstep(0.1, 0.9, bank));
          float reach = smoothstep(0.0, 1.2, uPainted - distance(p, uStart)) * coast;
          float d = shore(p);
          sky = mix(sky, vec3(1.0), 0.50 / (1.0 + pow2(max(d, 0.0) * 1.5)) * reach);               // bright shallows
          float under = shore(p + vec2(0.62, -0.42) * lift);
          sky = mix(sky, ${glsl(DAWN.shade)}, 0.50 * smoothstep(0.34, -0.42, under) * reach * (0.35 + 0.65 * lift));
          sky = mix(sky, vec3(0.91, 0.925, 0.96), 0.28 * lost);                    // the warmth leaves with the power
          gl_FragColor = vec4(mix(sky, vec3(1.0), white), 1.0);
          #include <colorspace_fragment>
          }`} />
    </mesh>
  )
}

function Shadow() {
  const { lite } = useShow(), gl = useThree(s => s.gl)
  useEffect(() => { gl.setPixelRatio(lite ? 0.75 : Math.min(window.devicePixelRatio, +(new URLSearchParams(location.search).get('dpr') ?? 1.5))) }, [lite, gl])
  return (
    <directionalLight position={[11, 16, 8]} color="#fffaf0" intensity={2.05} castShadow={!lite} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.03}
      shadow-camera-left={-13} shadow-camera-right={13} shadow-camera-top={13} shadow-camera-bottom={-13} shadow-camera-far={45} />
  )
}

export function Scene() {
  const manual = new URLSearchParams(location.search).has('capture')
  return (
    <Canvas flat shadows={{ type: THREE.PCFShadowMap }} frameloop={manual ? 'never' : 'always'} camera={{ fov: 32, near: 0.5, far: 160 }} gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: manual }}
      onCreated={s => { s.scene.background = new THREE.Color(DAWN.top); (window as any).__r3f = s }}
      onPointerMove={e => getState().free && setHover(pick(e.clientX, e.clientY)?.id ?? null)}
      onClick={e => { const h = pick(e.clientX, e.clientY); if (h) breakThing(h.kind, h.id) }}>
      <hemisphereLight args={['#ffffff', '#fff1ea', 1.85]} />
      <Shadow />
      <Rig /><Director /><Sea /><Land /><Lines /><Cities />
    </Canvas>
  )
}
export const SKY = PAINT.sky
