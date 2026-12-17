const render = 'https://vpl-cricket-2027.onrender.com'
const spectator = 'https://vpl-cricket-2027.vercel.app'
const selected = new URLSearchParams(globalThis.location?.search).getAll('cup')
export const activeCup = selected.length > 1 ? '' : (selected[0] ?? 'main')
export function withCup(path, cup = activeCup) {
  return cup === 'main' ? path : path + (path.includes('?') ? '&' : '?') + 'cup=' + encodeURIComponent(cup)
}
export const tournamentLink = (origin, cup = activeCup) =>
  withCup((origin === render ? spectator : origin) + '/', cup)
export function publicLink(origin, id, kind = 'match', practice = false, cup = activeCup) {
  const path = encodeURIComponent(id)
  if (practice) return withCup(origin + '/?' + kind + '=' + path, cup)
  return withCup((origin === render ? spectator : origin) + '/' + kind + '/' + path, cup)
}
