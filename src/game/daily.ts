/** Delhi local dates are UTC+05:30 year-round. Rooms share one daily course. */
export const delhiDay = (ms: number) => Math.floor((ms + 330 * 60000) / 86400000)
export function dailyRoute(ms: number) {
  // A full cycle through the 26 x 26 x 100 codes before a course repeats.
  const n = (((delhiDay(ms) * 18731) % 67600) + 67600) % 67600
  const letters = Math.floor(n / 100)
  return (
    String.fromCharCode(65 + Math.floor(letters / 26), 65 + (letters % 26)) +
    String(n % 100).padStart(2, '0')
  )
}

export type Standing = { route: string; rank: number; tied: number; total: number; best: number }
export function standing(route: string, points: number, counts: number[]): Standing {
  const sum = (a: number, b: number) => a + b
  return {
    route,
    rank: 1 + counts.slice(points + 1).reduce(sum, 0),
    tied: counts[points],
    total: counts.reduce(sum, 0),
    best: counts.reduce((best, n, i) => (n > 0 ? i : best), 0),
  }
}
