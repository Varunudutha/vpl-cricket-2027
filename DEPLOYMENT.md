# January 2027 tournament deployment

[Public match centre](https://vpl-cricket-2027.vercel.app/) · [Scorer desk](https://vpl-cricket-2027.onrender.com/admin) · [Read-only health check](https://vpl-cricket-2027.onrender.com/api/health)

The Vercel site is a static spectator PWA. Its only back-end setting is the public Render origin. The scorer desk runs on Render to keep login cookies on the same origin. Render and Neon Postgres use Singapore. Spectators subscribe to Socket.IO on Render, with polling fallback. The server commits changes before sending them. Audio and video traffic goes directly to YouTube.

## Operate the current deployment

1. Sign in to your Render dashboard. Select **vpl-cricket-2027 → Environment**. Copy the existing **ADMIN_PASSWORD** into a password manager or replace it with a unique random password and save and deploy. Password rotation and restarts end existing sessions. Keep DATABASE_URL private.
2. On the scorer desk sign in, open **Setup**, add teams and download a backup. Set up the fixtures and use the Broadcast tab to obtain the exact OBS browser source URL. The transparent graphic appears after play begins.
3. Share the Vercel address. Open it on a second phone. Press **Test connection** in the footer to measure five socket round trips. The median excludes database and screen rendering time. Compare scorer and spectator screens during a real rehearsal to measure actual scoring delay.
4. Open the service before registrations and before the toss. Free hosting can sleep during breaks. Check your workspace quota, including your other services. Use one scorer at a time. Confirm **Connected** before scoring. Reconcile the last ball after any interruption. Maintain a paper record and export a fresh backup after each innings.

## Rebuild from the full source release

Check that the source contains **server/storage.js**, **vercel.json**, the pg dependency and the build:public script. The earlier SQLite-only release is unsuitable for free ephemeral hosting. Never provision a paid disk for this configuration.

- Render uses a single free Node instance with manual deploys. Use Node 24, set DATABASE_URL to the direct Neon TLS connection string, ADMIN_PASSWORD to a separate secret, TRUST_PROXY to 1 and DEMO_SEED to 0. Build with `npm ci --include=dev && npm run build && npm test`. Start with `npm start`. The health path is /api/health.
- The initial deployment supports the original repository by applying a checksum-verified runtime patch during the build when server/storage.js is absent. Once the complete source has been committed and verified on main, use the normal build command above. Only then remove VPL_CODE_PATCH. Keep database and password settings intact.
- For Vercel, use Node 24, VITE_RENDER_URL set to https://vpl-cricket-2027.onrender.com, install with `npm ci --include=dev`, run `npm run build:public` and publish dist. The first deployment was uploaded directly. Future Git pushes will only deploy to Vercel after linking this repository under the existing project's Git settings. Verify the production alias after each release.
- Keep secrets out of source control and all VITE_ variables. Test changes against an isolated database. Never enable demonstration mode in the tournament database.

[Render Free](https://render.com/docs/free) · [Neon plans](https://neon.com/pricing) · [Vercel Hobby](https://vercel.com/docs/plans/hobby)
