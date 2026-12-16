import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const assets = readdirSync('dist/assets')
  .filter((n) => n.endsWith('.js') || n.endsWith('.css') || n.endsWith('.woff2'))
  .map((n) => '/assets/' + n)
const sw = readFileSync('public/sw.js', 'utf8')
const version = createHash('sha256')
  .update(sw + assets.join('') + readFileSync('dist/index.html'))
  .digest('hex')
  .slice(0, 16)
writeFileSync(
  'dist/sw.js',
  sw
    .replace("'V1'", JSON.stringify(version))
    .replace("['/',", JSON.stringify(assets).slice(0, -1) + ", '/',"),
)
