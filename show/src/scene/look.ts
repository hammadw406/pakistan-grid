import * as THREE from 'three'
import land from '../data/land.json'
import { SHOWN_CITIES } from '../show/view'

/**
 * A ralli quilt at a January sunrise. One family leads (azure and turquoise, over half of the land), rose and butter are the accents,
 * and the sky is their warm opposite. Vermilion, violet and green never appear on the land, so a failure or a visit always stands out.
 */
export const PAINT = {
  cobalt: '#22309c', magenta: '#ff4f88', marigold: '#ffb51f', turquoise: '#0fc0c4',
  parrot: '#0fa85a', vermilion: '#ff4a26', violet: '#8158ff', azure: '#3a97ff', coral: '#ff7d55',
  sky: '#cfeaff', paper: '#dfe3ef', white: '#ffffff', aqua: '#96ebe2', butter: '#ffd84f', blush: '#ffb9cc',
}
/** Clear blue in the west, haze, then gold and rose near the ground. `shade` is the country's shadow on the water. */
export const DAWN = { top: '#aedcff', haze: '#fdf8f0', mid: '#ffe6bf', low: '#ffb9ab', sun: '#fff3d0', shade: '#e8857f', thread: '#ffffff' }
/** Undyed cotton for failed patches, and the painted trim around the country. */
export const CLOTH = { top: '#dfe3ef', thread: '#98a2bf', side: '#a3abc6', apart: '#fbeeea', apartSide: '#e3b9b6', trim: '#2f9be8', trimDeep: '#22309c', piping: '#ffc93c' }
/** No two patches that touch share a colour or a colour family. */
export const PATCH: Record<string, string> = {
  tarbela: PAINT.aqua, mangla: PAINT.magenta, chashma: PAINT.turquoise, sahiwal: PAINT.magenta,
  peshawar: PAINT.magenta, islamabad: PAINT.azure, lahore: PAINT.turquoise, faisalabad: PAINT.azure,
  multan: PAINT.butter, quetta: PAINT.azure, guddu: PAINT.turquoise, sukkur: PAINT.blush,
  hyderabad: PAINT.azure, karachi: PAINT.turquoise, thar: PAINT.butter, gwadar: PAINT.magenta,
}
export const TOP = 0.55
export const place = (lon: number, lat: number) => new THREE.Vector2((lon - land.lon0) * land.k, lat - land.lat0)
/** Junagadh is part of Pakistan's official map but not of this grid, so it is drawn quietly and never loses power. */
export const JUNAGADH = place(70.7, 21.25)
export const POS = Object.fromEntries(SHOWN_CITIES.map(c => { const p = place(c.lon, c.lat); return [c.id, new THREE.Vector3(p.x, TOP, -p.y)] })) as Record<string, THREE.Vector3>
export const damp = (a: number, b: number, speed: number, dt: number) => THREE.MathUtils.damp(a, b, speed, dt)
export const linear = (hex: string) => new THREE.Color(hex)
/** A colour written straight into shader code, in the renderer's working (linear) space. */
export const glsl = (hex: string) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})` }
