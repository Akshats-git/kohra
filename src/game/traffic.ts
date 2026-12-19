/** The front bumpers move towards decreasing route metres on the other carriageway. */
export const trafficPosition = (van: boolean, elapsed: number) =>
  van ? 325 - 14 * elapsed : 121 - 16 * elapsed

// Follow the closer pass across the right of the cabin. Use the radial
// component of closing speed so the pitch falls smoothly through the pass.
export function passingSound(metres: number, elapsed: number, speed: number) {
  const car = trafficPosition(false, elapsed) - metres
  const van = trafficPosition(true, elapsed) - metres
  const nearVan = Math.abs(van) < Math.abs(car)
  const dz = nearVan ? van : car
  const distance = Math.hypot(10.25, dz)
  const closing = ((speed + (nearVan ? 14 : 16)) * dz) / distance
  return {
    pan: 9 / distance,
    gain: (nearVan ? 0.34 : 0.28) * Math.max(0, 104 / (distance * distance) - 0.03),
    frequency: ((nearVan ? 445 : 645) * 343) / (343 - closing),
  }
}
