/**
 * A point on the earth, as the ledger stores it: microdegrees, integers, no float anywhere. A phone
 * hands out degrees, so the pair is rounded once on the way in and read back as a number the browser
 * can use — a metre is 0.000009°, so microdegrees resolve about eleven centimetres, which is finer
 * than the GPS that produced it.
 */
export type Point = { latE6: number; lngE6: number }

const EARTH_RADIUS_M = 6_371_000
const RAD = Math.PI / 180

export const metresToMicro = (metres: number): number => Math.round(metres)

/** A fixes' coordinates as the pair the API takes, rounded, or undefined when it is not a number. */
export function pointOf(position: {
  coords: { latitude: number; longitude: number }
}): Point | undefined {
  const { latitude, longitude } = position.coords

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return undefined
  }

  return {
    latE6: Math.round(latitude * 1e6),
    lngE6: Math.round(longitude * 1e6),
  }
}

/**
 * Great-circle distance in metres. Haversine rather than a flat approximation: a ledger is used
 * across a city, and a shop 40 m away must not read as 60 m because the arithmetic assumed a plane.
 */
export function distanceMetres(a: Point, b: Point): number {
  const lat1 = (a.latE6 / 1e6) * RAD
  const lat2 = (b.latE6 / 1e6) * RAD
  const deltaLat = lat2 - lat1
  const deltaLng = ((b.lngE6 - a.lngE6) / 1e6) * RAD

  const h =
    Math.sin(deltaLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2

  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

export type Placed = { ref: string; latE6: number; lngE6: number }

/**
 * The places nearest a point, closest first, cut at a radius. A place exactly on the edge counts:
 * the person is standing in the shop, and the shop is what they want to tap.
 */
export function nearest<T extends Placed>(places: readonly T[], at: Point, within = 150): T[] {
  return places
    .map((place) => ({ place, away: distanceMetres(at, place) }))
    .filter(({ away }) => away <= within)
    .toSorted((a, b) => a.away - b.away)
    .map(({ place }) => place)
}

/** A distance a person reads: "40 m", "1.2 km". Never a raw number of metres above a kilometre. */
export function distanceLabel(metres: number): string {
  if (metres < 1000) {
    return `${String(metresToMicro(metres))} m`
  }

  return `${(metres / 1000).toFixed(1)} km`
}
