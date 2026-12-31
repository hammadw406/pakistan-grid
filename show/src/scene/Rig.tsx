import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Cam } from '../show/steps'
import { LONE_TOWER } from '../show/steps'
import { currentStep, useShow } from '../show/director'
import { POS } from './look'

/** x, z: point looked at. dist, tilt (0 is straight down), turn. sx, sy: shift of the picture on screen. */
const SHOTS: Record<Cam, { x: number; z: number; dist: number; tilt: number; turn: number; sx: number; sy: number }> = {
  dot: { x: POS.karachi.x, z: POS.karachi.z, dist: 7, tilt: 0.9, turn: -0.3, sx: 0, sy: 0 },
  country: { x: 0.2, z: 1.0, dist: 31, tilt: 0.56, turn: -0.1, sx: -0.025, sy: 0.012 },
  countryLeft: { x: 0.2, z: 1.0, dist: 31, tilt: 0.56, turn: -0.1, sx: 0.052, sy: 0.002 },
  hero: { x: 0.2, z: 1.0, dist: 30, tilt: 0.6, turn: -0.16, sx: -0.14, sy: 0.015 },
  corridor: { x: 0.5, z: 0.45, dist: 28.2, tilt: 0.76, turn: -0.3, sx: -0.035, sy: 0.0 },
  graph: { x: 0.6, z: 1.2, dist: 31, tilt: 0.1, turn: 0, sx: -0.015, sy: 0.0 },
  graphLeft: { x: 0.6, z: 1.2, dist: 31, tilt: 0.1, turn: 0, sx: 0.045, sy: 0.0 },
  closing: { x: 0.4, z: 0.2, dist: 32, tilt: 0.86, turn: 0.2, sx: -0.15, sy: -0.02 },
}

export function Rig() {
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera
  const size = useThree(s => s.size)
  const { index, free, run } = useShow()
  const shot = useMemo(() => ({ ...SHOTS.dot }), [])
  useEffect(() => {
    const step = currentStep()
    if (step.stage !== 'map') { gsap.killTweensOf(shot); Object.assign(shot, SHOTS.dot); return }
    if (step.id === 'birth') Object.assign(shot, SHOTS.dot)
    if (step.id === 'close') {                       // settle, then keep drifting slowly while the last line is read
      gsap.killTweensOf(shot)
      gsap.timeline().to(shot, { ...SHOTS.closing, duration: 2.8, ease: 'power3.inOut' }).to(shot, { dist: SHOTS.closing.dist * 0.94, turn: 0.08, duration: 14, ease: 'sine.inOut' }); return
    }
    gsap.to(shot, { ...SHOTS[step.cam], duration: step.id === 'birth' ? 7.5 : 2.4, delay: step.id === 'birth' ? LONE_TOWER - 0.2 : 0, ease: step.id === 'birth' ? 'power2.inOut' : 'power3.inOut', overwrite: true })
  }, [index, free, run, shot])
  useFrame(() => {
    const wide = Math.max(1, 1.7 / (size.width / size.height)), d = shot.dist * wide
    camera.position.set(shot.x + Math.sin(shot.turn) * Math.sin(shot.tilt) * d, Math.cos(shot.tilt) * d, shot.z + Math.cos(shot.turn) * Math.sin(shot.tilt) * d)
    camera.lookAt(shot.x, 0.3, shot.z)
    camera.setViewOffset(size.width, size.height, shot.sx * size.width, shot.sy * size.height, size.width, size.height)
    camera.updateMatrixWorld()
  }, -1)
  return null
}
