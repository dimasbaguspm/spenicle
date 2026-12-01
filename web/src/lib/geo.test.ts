import { describe, expect, it } from 'vitest'

import { distanceLabel, distanceMetres, nearest, pointOf, type Point } from './geo'

/** Monas, Jakarta: a landmark with a real coordinate to check against. */
const monas: Point = { latE6: -6_175_400, lngE6: 106_827_200 }

const away = (metres: number): Point => ({
  // a hundredth of a degree of latitude is 1113 m, so a metre is 0.000009°
  latE6: monas.latE6 + Math.round((metres / 111_320) * 1e6),
  lngE6: monas.lngE6,
})

describe('distanceMetres', () => {
  it('is zero for the same point', () => {
    expect(distanceMetres(monas, monas)).toBe(0)
  })

  it.each([
    { metres: 10, tolerance: 1 },
    { metres: 100, tolerance: 1 },
    { metres: 900, tolerance: 2 },
  ])('reads $metres m of latitude as $metres m', ({ metres, tolerance }) => {
    expect(Math.abs(distanceMetres(monas, away(metres)) - metres)).toBeLessThanOrEqual(tolerance)
  })

  it('agrees with the great circle between two cities', () => {
    // Jakarta to Bandung is about 120 km
    const bandung: Point = { latE6: -6_917_500, lngE6: 107_619_200 }

    expect(distanceMetres(monas, bandung) / 1000).toBeGreaterThan(115)
    expect(distanceMetres(monas, bandung) / 1000).toBeLessThan(125)
  })
})

describe('nearest', () => {
  const places = [
    { ref: 'far', ...away(400) },
    { ref: 'next-door', ...away(12) },
    { ref: 'across-the-road', ...away(60) },
  ]

  it('answers closest first, inside the radius', () => {
    expect(nearest(places, monas, 500).map((place) => place.ref)).toEqual([
      'next-door',
      'across-the-road',
      'far',
    ])
  })

  it('drops what is past the radius, and the default is a doorstep', () => {
    expect(nearest(places, monas, 50).map((place) => place.ref)).toEqual(['next-door'])
    expect(nearest(places, monas).map((place) => place.ref)).not.toContain('far')
  })

  it('keeps a place exactly on the edge', () => {
    const edge = [{ ref: 'edge', ...away(50) }]

    expect(nearest(edge, monas, 50).map((place) => place.ref)).toEqual(['edge'])
  })

  it('has nothing to say when every place is far', () => {
    expect(nearest(places, { latE6: 0, lngE6: 0 })).toEqual([])
  })
})

describe('pointOf', () => {
  it('rounds degrees to the microdegrees the ledger stores', () => {
    expect(pointOf({ coords: { latitude: -6.1754, longitude: 106.8272 } })).toEqual(monas)
  })

  it('refuses a coordinate that is not a number', () => {
    expect(pointOf({ coords: { latitude: Number.NaN, longitude: 1 } })).toBeUndefined()
  })
})

describe('distanceLabel', () => {
  it.each([
    { metres: 12, want: '12 m' },
    { metres: 999, want: '999 m' },
    { metres: 1200, want: '1.2 km' },
  ])('reads $metres as $want', ({ metres, want }) => {
    expect(distanceLabel(metres)).toBe(want)
  })
})
