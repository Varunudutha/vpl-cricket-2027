import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { dirname } from 'node:path'
import { tournament } from '../shared/schema.js'
import { score, get } from '../shared/engine.js'

const [, , backup, destination] = process.argv
if (!backup || !destination) throw Error('Supply a JSON export and a new database file name.')
const state = tournament.parse(JSON.parse(readFileSync(backup, 'utf8')))
const teams = state.teams
for (const items of [teams, state.matches, teams.flatMap((t) => t.players)]) {
  if (new Set(items.map((x) => x.id)).size !== items.length) throw Error('Duplicate IDs.')
}
for (const m of state.matches) {
  if (m.a === m.b || !get(teams, m.a) || !get(teams, m.b)) throw Error('Missing team.')
  score(state, m)
}
if (state.draw?.order.some((id) => !get(teams, id))) throw Error('Missing drawn team.')
mkdirSync(dirname(destination), { recursive: true })
writeFileSync(destination, '', { flag: 'wx', mode: 0o600 })
const db = new DatabaseSync(destination)
db.exec('CREATE TABLE state (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL)')
db.prepare('INSERT INTO state VALUES(1,?)').run(JSON.stringify(state))
db.close()
console.log('Restored revision', state.revision, 'to', destination)
