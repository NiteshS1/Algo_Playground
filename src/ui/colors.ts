import * as THREE from 'three'

/** Plasma-like ramp: deep violet → magenta → coral → gold. */
const STOPS = ['#2d1b69', '#6a2c91', '#b23a8f', '#e8566a', '#ff8a4c', '#ffd166'].map((c) => new THREE.Color(c))

export function ramp(t: number, out = new THREE.Color()) {
  const x = Math.min(0.9999, Math.max(0, t)) * (STOPS.length - 1)
  const i = Math.floor(x)
  return out.copy(STOPS[i]).lerp(STOPS[i + 1], x - i)
}

export function rampCss(t: number) {
  return `#${ramp(t).getHexString()}`
}

export const HOT = {
  compare: new THREE.Color('#ffffff'),
  swap: new THREE.Color('#5ef3ff'),
  pivot: new THREE.Color('#9dff8a'),
  path: new THREE.Color('#5ef3ff'),
  start: new THREE.Color('#5ef3ff'),
  end: new THREE.Color('#ff4fa3'),
}
