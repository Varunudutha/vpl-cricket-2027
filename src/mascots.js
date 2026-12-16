// Prefer the registered colour, using the remaining crests in registration order.
export const mascots = {
  tiger: '#ff5300',
  eagle: '#06b6d4',
  lion: '#8534d7',
  cobra: '#27bd30',
  bull: '#dc1532',
  wolf: '#ffbc12',
  elephant: '#1362e0',
  phoenix: '#ed4091',
}
function distance(a, b) {
  return [1, 3, 5].reduce(
    (d, k) => d + (parseInt(a.slice(k, k + 2), 16) - parseInt(b.slice(k, k + 2), 16)) ** 2,
    0,
  )
}
export function autoCrests(teams) {
  const pool = Object.keys(mascots).filter((name) => !teams.some((team) => team.logo === name))
  const assigned = new Map()
  for (const team of teams) {
    if (team.logo) continue
    pool.sort((a, b) => distance(team.color, mascots[a]) - distance(team.color, mascots[b]))
    assigned.set(team.id, pool.shift())
  }
  return assigned
}
