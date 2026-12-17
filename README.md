# Village Premier League 2027

[Open the match centre](https://vpl-cricket-2027.vercel.app/) · [Scorer sign-in](https://vpl-cricket-2027.onrender.com/admin) · [Deployment instructions](DEPLOYMENT.md)

Vercel serves the public React PWA. Render hosts the scorer interface, a second public viewer and the Express and Socket.IO service. Neon PostgreSQL stores the tournament and edit journal. SQLite supports local rehearsal. The scorer, match centre and transparent stream graphic share one scoring engine. The crests and branding are original.

## Multiple tournaments and winners posters

Sign in to **Scorer desk**, select **New tournament**, enter a unique name, then choose **Create tournament**. This opens **Setup** with no teams or fixtures. Register each squad and its players there. The original tournament keeps its existing links. Use the tournament selector to change competitions and **Copy link** to send the right public page. Each competition has separate teams, players, fixtures, scoring, standings, awards, OBS links and backups. Check the tournament name before scoring and keep the whole OBS link including the query string.

All hosted tournaments are public, including any test competition. The same scorer login can manage every tournament. For private practice, use a local installation. Download a separate backup in **Setup** for each tournament. The recovery scripts restore one export into a fresh database as its default tournament.

For a knockout competition, mark the deciding fixture **Final** before starting. When the last scheduled final has a winner, open **Standings → Winners poster → Download PNG**. The finished final and **Setup** also offer the poster. A tied final needs a deciding final. For a league without playoffs, complete all fixtures and select **Setup → Confirm champions**. Every team must have played and the leader must be clear on points or net run rate. Use **Reopen league** to withdraw confirmation. Score, roster or fixture changes also reset league confirmation.

The 1080 × 1350 PNG is drawn locally. Awards use completed matches in the selected competition. Shared leaders are shown as tied when there are more than two. If you correct the result, download a fresh poster and replace any copies already shared.

## Start on Windows, macOS or Linux

Use Node.js 24 LTS (24.13 or later in the 24.x series) with npm. In the directory containing this file, run the following once. Windows PowerShell users can use npm.cmd if npm.ps1 is blocked.

```sh
npm ci
npm run setup -- --demo
npm run build
npm test
npm start
```

Save the generated scorer password privately. The setup command writes .env only if it does not exist. Open [the match centre](http://localhost:3000), [the scoring desk](http://localhost:3000/admin) and [the demo overlay](http://localhost:3000/overlay/tigers-eagles) on that computer. Use the exact localhost address to match the origin setting. Press Ctrl+C to stop. For a blank first installation run npm run setup without the demo argument. Use New tournament to start a separate competition in the same installation. The bootstrap switch only affects a new database. Do not reuse a practice database for real results.

Read **Match-Day-Guide.html** for hosting, YouTube, OBS, rules and recovery. See **DATA.md** for the exact event format and formulas. No package manager, account or login is required on spectator phones.

## Files and responsibilities

| Path | Purpose |
| --- | --- |
| index.html, vite.config.js, package.json, package-lock.json | React entry, Tailwind build and locked dependency tree |
| src/main.jsx, src/live.js | Navigation, public routes, local last-known view, ordered socket updates and scorer session |
| src/Match.jsx, src/ui.jsx, src/style.css | Live card, video player, charts, scorecards, commentary, WhatsApp text, overlay and motion graphics |
| src/Tournament.jsx, src/Admin.jsx, src/Scorer.jsx | Tournament views, squad management, manual fixtures, scoring controls and broadcast settings |
| shared/engine.js, shared/schema.js | Authoritative transition rules, replay, standings, stat rollups and runtime validation |
| shared/commentary.js, shared/demo.js | Factual play descriptions and fictional fixtures generated as delivery histories |
| server/index.js, server/storage.js | HTTP routes, authentication, PostgreSQL and SQLite transactions and Socket.IO fan-out |
| public/ | PWA manifest, service worker, icons, artwork and font licences |
| scripts/ | Local bootstrap, precache generation, schema export, loopback timing, career aggregation and recovery |
| schemas/ | Draft 2020-12 JSON Schemas for data and commands |
| tests/ | Engine, HTTP, sockets, restart and recovery tests |
| render.yaml, vercel.json, Dockerfile, .dockerignore | Single-instance production hosting options |

## Operations

- npm run build:public builds the Vercel spectator PWA. Set VITE_RENDER_URL in the build environment. No credentials are required for this build.
- For integration testing only, set TEST_DATABASE_URL, HTTP_TEST_DATABASE_URL and MEASURE_DATABASE_URL to fresh disposable local PostgreSQL databases on 127.0.0.1 named vpl_test, vpl_http and vpl_measure respectively. For the multiple tournament integration test, point CUPS_TEST_DATABASE_URL to a disposable local vpl_cups database. Run npm test and npm run measure. Never supply the live database for these checks.
- To restore PostgreSQL, set RESTORE_DATABASE_URL to an empty database and run node scripts/restore-postgres.js vpl-backup.json. The script verifies the recovered scorebook. See section 8 of the guide.

- npm run build writes dist and a versioned cache of hashed assets. npm start serves dist. Serve from the origin root.
- npm run dev is the optional Vite UI on port 5173. In a separate terminal run npm start with PUBLIC_ORIGIN set to http://localhost:5173 to use its proxy. Restore the original origin for standalone use.
- npm run practice builds a separate browser-only rehearsal bundle in dist-practice. It runs without server authentication and keeps edits on that browser. Never deploy this directory as the match-day service.
- npm run measure creates an isolated loopback server, 50 spectator sockets and a temporary database. It measures 30 deliveries with undo between them. It prints request-to-slowest-receiver timings. It never contacts the public service.
- npm run schema regenerates the six schemas. npm run stats -- season1.json season2.json prints aggregate data. Supply one final export per distinct tournament with stable player IDs.
- npm run restore -- vpl-backup.json data/recovered.db validates a snapshot and creates a fresh database. It refuses to overwrite a file. Stop scoring before switching the database path.
- npm test uses disposable local databases. The test for frontend routes additionally runs when dist exists. npm audit --omit=dev checks production dependencies against the registry.

## Configuration

| Variable | Meaning |
| --- | --- |
| ADMIN_PASSWORD | Required secret, 12–128 characters. Use a password manager and a unique high-entropy value. Server only. |
| PUBLIC_ORIGIN | Exact HTTPS scheme and hostname without a trailing slash. Defaults to RENDER_EXTERNAL_URL on Render, otherwise http://localhost:3000 with the selected port. Use the same address for sign-in and sockets. |
| DATABASE_URL | Direct TLS PostgreSQL connection string. Required on Render. Server only. |
| VITE_RENDER_URL | Public HTTPS origin ending in .onrender.com. Used only by the spectator build. |
| DB_FILE | Local SQLite file when DATABASE_URL is absent. Defaults to data/vpl.db. |
| PORT, HOST | Default 3000 and loopback locally. Binds all interfaces on Render or with an HTTPS origin. Use an HTTPS reverse proxy for remote access. |
| TRUST_PROXY | Number of trusted proxy hops, normally 0 locally and 1 behind the supplied Render setup. Match the actual ingress. |
| DEMO_SEED | 1 seeds fictional teams and matches on first boot. Leave at 0 for the tournament. |

For Docker, build with docker build -t vpl-2027 . and run with docker run --rm --env-file .env -p 127.0.0.1:3000:3000 -v vpl-data:/app/data vpl-2027. Set DB_FILE=/app/data/vpl.db in the container environment. Terminate HTTPS at the reverse proxy, pass through WebSocket upgrades, and configure PUBLIC_ORIGIN and TRUST_PROXY accordingly. Keep secrets and databases out of Git. This setup supports one writer service and multiple competitions in one database. Never start a cluster against this file.

## Acceptance checks

The local tests cover the six dismissals, extras, ball counts, milestones, free hits, all-out NRR, strike, chases, ties, invalid XIs, draw sizes, manual overrides, undo, credential checks, concurrent version conflicts, duplicate requests, streaming updates, sockets, restart and snapshot recovery. Rehearse using the actual phones, carrier, host and YouTube channel. A local timing result excludes internet, browser rendering and YouTube delay.
