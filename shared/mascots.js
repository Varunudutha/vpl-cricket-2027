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
  const reserved = new Set()
  const pending = []
  for (const team of teams) {
    if (team.logo && !reserved.has(team.logo)) reserved.add(team.logo)
    else pending.push(team)
  }
  const pool = Object.keys(mascots).filter((name) => !reserved.has(name))
  const assigned = new Map()
  for (const team of pending) {
    pool.sort((a, b) => distance(team.color, mascots[a]) - distance(team.color, mascots[b]))
    assigned.set(team.id, pool.shift())
  }
  return assigned
}

export function nextCrest(teams, team) {
  const current = autoCrests(teams)
  const rest = teams
    .filter((t) => t.id !== team.id)
    .map((t) => ({ ...t, logo: current.get(t.id) || t.logo }))
  return autoCrests([...rest, { ...team, logo: '' }]).get(team.id)
}
