import { z } from 'zod'
import { mascots } from './mascots.js'
const id = z
  .string()
  .regex(/^[a-zA-Z0-9-]{1,64}$/)
  .refine((x) => !(x in Object.prototype))
const name = z.string().trim().min(1).max(50)
const unique = (x) => new Set(x).size === x.length
const ids = z.array(id).length(11).refine(unique)
export const roles = ['Batter', 'Bowler', 'All-Rounder', 'WK']
export const stages = ['League', 'Quarterfinal', 'Semifinal', 'Final']
export const outs = ['Bowled', 'Caught', 'LBW', 'Run Out', 'Stumped', 'Hit Wicket']
export const player = z.strictObject({ id, name, role: z.enum(roles) })
export const team = z
  .strictObject({
    id,
    name,
    code: z.string().regex(/^[A-Z0-9]{2,5}$/),
    ward: name,
    color: z.string().regex(/^#[a-f0-9]{6}$/i),
    logo: z.union([
      z.literal(''),
      z.enum(Object.keys(mascots)),
      z
        .string()
        .max(45000)
        .regex(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/),
    ]),
    players: z.array(player).min(11).max(15),
    captain: id,
    keeper: id,
  })
  .refine(
    (t) =>
      unique(t.players.map((p) => p.id)) &&
      unique(t.players.map((p) => p.name.toLowerCase())) &&
      [t.captain, t.keeper].every((key) => t.players.some((p) => p.id === key)),
    'Choose a captain and keeper and use distinct players.',
  )
const overs = z.number().int().min(1).max(50)
const when = z
  .string()
  .regex(/^20\d\d-\d\d-\d\dT[0-2]\d:[0-5]\d$/)
  .refine((x) => Number.isFinite(Date.parse(x + '+05:30')))
const pair = { id, a: id, b: id, overs, stage: z.enum(stages), venue: name, when }
export const fixture = z.strictObject(pair)
const kind = (k) => z.literal(k)
export const start = z.strictObject({
  type: kind('start'),
  bat: id,
  xiA: ids,
  xiB: ids,
  on: id,
  off: id,
  bowler: id,
})
export const ball = z.strictObject({
  type: kind('ball'),
  bat: z.number().int().min(0).max(6),
  extra: z.enum(['', 'wd', 'nb', 'b', 'lb', 'nb+b', 'nb+lb']),
  runs: z.number().int().min(0).max(6),
  out: z.enum(['', ...outs]),
  fielder: id.nullable(),
  victim: id.nullable(),
  next: id.nullable(),
  crossed: z.boolean(),
  boundary: z.boolean(),
})
export const event = z.discriminatedUnion('type', [
  start,
  ball,
  z.strictObject({ type: kind('swap') }),
  z.strictObject({ type: kind('bowler'), bowler: id }),
])
export const video = z.strictObject({ on: z.boolean(), youtube: z.string().regex(/^([\w-]{11})?$/) })
export const match = fixture.extend({ events: z.array(event), video })
export const draw = z.strictObject({
  order: z.array(id).min(7).max(8),
  matches: z.array(id),
  bye: id.nullable(),
  at: z.number().int(),
})
export const tournament = z.strictObject({
  title: name,
  teams: z.array(team).max(8),
  matches: z.array(match),
  draw: draw.nullable(),
  revision: z.number().int().min(0),
  demo: z.boolean(),
  leagueClosed: z.literal(true).optional(),
})
const n = z.number().int().nonnegative()
export const stats = z.strictObject({
  player: id,
  team: id,
  matches: n,
  innings: n,
  runs: n,
  balls: n,
  fours: n,
  sixes: n,
  outs: n,
  legal: n,
  conceded: n,
  maidens: n,
  wickets: n,
  catches: n,
  stumpings: n,
  runOuts: n,
  mvp: n,
})
export const command = z.discriminatedUnion('op', [
  z.strictObject({ op: kind('league'), closed: z.boolean() }),
  z.strictObject({ op: kind('title'), title: name }),
  z.strictObject({ op: kind('team'), team }),
  z.strictObject({ op: kind('removeTeam'), id, fixtures: z.array(id).refine(unique).optional() }),
  z.strictObject({ op: kind('removeReserve'), id, player: id }),
  z.strictObject({ op: kind('fixture'), fixture }),
  z.strictObject({ op: kind('cancel'), id }),
  z.strictObject({ op: kind('draw'), overs, venue: name, when }),
  z.strictObject({ op: kind('event'), id, event }),
  z.strictObject({ op: kind('undo'), id }),
  z.strictObject({ op: kind('video'), id, video }),
  z.strictObject({ op: kind('clearDemo') }),
])
export const newTournament = z.strictObject({ id: z.uuid().toLowerCase(), title: name })
export const request = z.strictObject({
  cup: z.union([z.literal('main'), z.uuid()]).optional(),
  revision: n,
  key: z.uuid(),
  command,
})
