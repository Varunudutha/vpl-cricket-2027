import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
const password = randomBytes(18).toString('base64url')
const demo = process.argv.includes('--demo')
writeFileSync(
  '.env',
  `ADMIN_PASSWORD=${password}
PORT=3000
PUBLIC_ORIGIN=http://localhost:3000
DEMO_SEED=${+demo}
DB_FILE=data/${demo ? 'practice' : 'vpl'}.db
`,
  { flag: 'wx', mode: 0o600 },
)
console.log('Local scorer password (keep private):', password)
