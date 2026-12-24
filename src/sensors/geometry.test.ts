import { describe, expect, it } from 'vitest'
import signsData from '../content/signs.json'
import { angleDeg, distance, eyeCenters, faceWidth, mouthAspect, mouthCenter, yawFromMatrix } from './geometry'
import { faceFrame } from './testing'
import { SENSOR_SIGN_IDS } from './types'

/** A 4×4 transform as MediaPipe's flattened `Matrix.data` (column-major), from a 3×3 rotation. */
function columnMajor(r: number[][]): number[] {
  const m = [
    [r[0][0], r[0][1], r[0][2], 0],
    [r[1][0], r[1][1], r[1][2], 0],
    [r[2][0], r[2][1], r[2][2], 0],
    [0, 0, 0, 1],
  ]
  const data: number[] = []
  for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) data.push(m[row][col])
  return data
}

function rotationY(deg: number): number[][] {
  const a = (deg * Math.PI) / 180
  return [
    [Math.cos(a), 0, Math.sin(a)],
    [0, 1, 0],
    [-Math.sin(a), 0, Math.cos(a)],
  ]
}

describe('sensor sign ids', () => {
  it('all exist in signs.json', () => {
    const known = new Set(signsData.signs.map((s) => s.id))
    for (const id of SENSOR_SIGN_IDS) expect(known.has(id), id).toBe(true)
  })
})

describe('geometry', () => {
  it('measures 2D distance', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBeCloseTo(5)
  })

  it('measures the angle at a vertex', () => {
    expect(angleDeg({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 })).toBeCloseTo(180)
    expect(angleDeg({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 })).toBeCloseTo(90)
  })

  it('reads yaw from a transformation matrix', () => {
    expect(yawFromMatrix(columnMajor(rotationY(0)))).toBeCloseTo(0, 1)
    expect(Math.abs(yawFromMatrix(columnMajor(rotationY(30))) - 30)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(yawFromMatrix(columnMajor(rotationY(-30))) + 30)).toBeLessThanOrEqual(0.5)
  })

  it('finds the mouth, the eyes and the face width', () => {
    const face = faceFrame({}, { mouth: 'round' })
    expect(mouthCenter(face)).toEqual({ x: 0.5, y: 0.65 })
    const [right, left] = eyeCenters(face)
    expect(right.x).toBeCloseTo(0.42)
    expect(left.x).toBeCloseTo(0.58)
    expect(faceWidth(face)).toBeCloseTo(0.4)
    expect(mouthAspect(face)).toBeCloseTo(1)
    expect(mouthAspect(faceFrame({}, { mouth: 'closed' }))).toBeCloseTo(0)
  })
})
