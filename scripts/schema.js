import fs from 'node:fs'
import { z } from 'zod'
import { ball, match, stats, tournament, request, newTournament } from '../shared/schema.js'
for (const [name, type] of Object.entries({ ball, match, stats, tournament, request, newTournament })) {
  fs.mkdirSync('schemas', { recursive: true })
  fs.writeFileSync('schemas/' + name + '.schema.json', JSON.stringify(z.toJSONSchema(type), null, 2) + '\n')
}
