const render = 'https://vpl-cricket-2027.onrender.com'
const spectator = 'https://vpl-cricket-2027.vercel.app'

export function publicLink(origin, id, kind = 'match', practice = false) {
  const path = encodeURIComponent(id)
  if (practice) return origin + '/?' + kind + '=' + path
  return (origin === render ? spectator : origin) + '/' + kind + '/' + path
}
