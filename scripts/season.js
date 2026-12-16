import fs from 'node:fs'
import { metrics, career } from '../shared/engine.js'
import { tournament, stats } from '../shared/schema.js'
const files = process.argv.slice(2)
if (!files.length) throw Error('Supply one full JSON export per tournament.')
const seasons = files.map(
  (path) => metrics(tournament.parse(JSON.parse(fs.readFileSync(path, 'utf8')))).players,
)
const lines = career(seasons)
lines.forEach((line) => stats.parse(line))
console.log(JSON.stringify(lines, null, 2))
