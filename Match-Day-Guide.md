# Match-day guide

**January 2027 · Village Premier League**  
Ground scorer, organiser and streaming operator

[Open the public match centre](https://vpl-cricket-2027.vercel.app/) or [sign in to the scorer desk](https://vpl-cricket-2027.onrender.com/admin). For the scorer password see section 2. Anyone with the public link can view the scorebook without an account. Rehearse locally to avoid publishing test scores.

## Multiple tournaments and winners posters

Sign in to **Scorer desk**, select **New tournament**, enter a unique name, then choose **Create tournament**. This opens **Setup** with no teams or fixtures. Register each squad and its players there. The original tournament keeps its existing links. Use the tournament selector to change competitions and **Copy link** to send the right public page. Each competition has separate teams, players, fixtures, scoring, standings, awards, OBS links and backups. Check the tournament name before scoring and keep the whole OBS link including the query string.

All hosted tournaments are public, including any test competition. The same scorer login can manage every tournament. For private practice, use a local installation. Download a separate backup in **Setup** for each tournament. The recovery scripts restore one export into a fresh database as its default tournament.

For a knockout competition, mark the deciding fixture **Final** before starting. When the last scheduled final has a winner, open **Standings → Winners poster → Download PNG**. The finished final and **Setup** also offer the poster. A tied final needs a deciding final. For a league without playoffs, complete all fixtures and select **Setup → Confirm champions**. Every team must have played and the leader must be clear on points or net run rate. Use **Reopen league** to withdraw confirmation. Score, roster or fixture changes also reset league confirmation.

The 1080 × 1350 PNG is drawn locally. Awards use completed matches in the selected competition. Shared leaders are shown as tied when there are more than two. If you correct the result, download a fresh poster and replace any copies already shared.

## 1. Rehearse locally

1. Install [Node.js 24 LTS](https://nodejs.org/en/download) and extract the release ZIP. Open PowerShell or Terminal in the folder containing package.json.
2. Run the commands below one line at a time. Keep the password printed by setup private. On Windows, use npm.cmd if PowerShell blocks npm.ps1.

```sh
npm ci
npm run setup -- --demo
npm run build
npm test
npm start
```

3. On this computer open [the public view](http://localhost:3000/), [the scorer](http://localhost:3000/admin) and [the OBS view](http://localhost:3000/overlay/tigers-eagles) in separate tabs. Sign in on the scorer tab. Try a six, undo, a no ball, a wide and a wicket. Only a run out should be available on the free hit.
4. Stop with Ctrl+C. For a fresh local tournament change DEMO_SEED to 0 and DB_FILE to data/vpl.db in .env. Keep the practice database separate. The setup command refuses to overwrite an existing .env.

**Localhost works only on the computer running the server.** The public link comes from the next step. Never share your scorer password, .env, YouTube stream key or database.

## 2. Use the live deployment

| Role | Address |
| --- | --- |
| Spectators | [Vercel match centre](https://vpl-cricket-2027.vercel.app/) |
| Scoring and setup | [Scorer desk on Render](https://vpl-cricket-2027.onrender.com/admin) |
| Alternative public address | [Match centre on Render](https://vpl-cricket-2027.onrender.com/) |
| Health | [Server status and current revision](https://vpl-cricket-2027.onrender.com/api/health) |

**Start here.** Sign in at the [Render dashboard](https://dashboard.render.com/). Open **vpl-cricket-2027 → Environment**. Copy ADMIN_PASSWORD privately to your password manager. To change it, edit its value, save and deploy. Allow the service to return to Live. Give access only to the trusted scorer. Never share the Environment screen. Leave DATABASE_URL and VPL_CODE_PATCH unchanged. The public site is initially empty so that fictional results never enter the standings.

Render and Neon run in Singapore. Static files are delivered through Vercel. Scores go straight from Render to phones over Socket.IO. The scorer opens on Render to keep its secure session cookie on that site. Both public addresses use the same database and server. Both depend on the same live service.

**Free hosting limits.** Use Vercel Hobby only for an eligible personal, non-commercial project. Check Render's shared workspace hours, build minutes and bandwidth, Vercel usage, and Neon compute, storage and data transfer before the event. Render Free sleeps after 15 minutes without traffic and a cold start can take about a minute. Open the desk and spectator page well before the toss and again after long breaks. Use Test connection in the footer on each carrier. The number is the median of five socket round trips. Recording a delivery adds storage and screen processing time. For an end-to-end check, film the scorer tapping and a second phone updating in the same shot, then compare the frames. Keep a paper scorebook in case of service or network interruptions.

### Rebuild on the same free plans

1. Use the full source release with server/storage.js and vercel.json. Only commit the source, keeping all credentials, local databases, backups and .env files private. See DEPLOYMENT.md for the current deployment method. Use existing resources when updating.
2. In [Neon](https://console.neon.tech/) choose Free and create a PostgreSQL project in AWS Singapore. In Connect choose the direct connection and copy its TLS connection string to Render's private DATABASE_URL setting. Never store it in Vercel. A new database starts blank. Keep DEMO_SEED at 0.
3. Choose a single [Render](https://dashboard.render.com/) Free Node web service in Singapore or import the included render.yaml Blueprint. Use the updated source branch. Set NODE_VERSION to 24.24.0, TRUST_PROXY to 1 and ADMIN_PASSWORD to a unique random secret of at least 20 characters. Do not add a disk. Leave PUBLIC_ORIGIN unset for the default Render address. Set the build command to `npm ci --include=dev && npm run build && npm test`, the start command to `npm start` and the health check to /api/health. Disable auto-deploy for match day. Verify the service status, then visit /api/public.
4. In [Vercel](https://vercel.com/dashboard) use an eligible Hobby team, import the updated repository or connect the existing project, choose Node 24 and the Vite framework. Set VITE_RENDER_URL to the Render HTTPS origin. Use `npm ci --include=dev`, `npm run build:public` and the dist directory. Deploy to production. Confirm the public domain works in a signed-out browser. The first release used a direct static upload, so changing GitHub alone will not update it.
5. Verify two phones plus the OBS source. Back up registrations. Check that they remain after a service restart. Sign in again after every restart. Use a separate database for practice.

[Render Free](https://render.com/docs/free) · [Neon plans](https://neon.com/pricing) · [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [WebSockets](https://render.com/docs/websocket)

## 3. Register teams and schedule fixtures

1. Open **Scorer desk → Setup**. Set the tournament name. Register seven or eight teams, each with a unique short code, ward, colour, optional logo, 11–15 distinct display names, roles, captain and keeper. Use names you have permission to publish. Avoid collecting phone numbers or addresses.
2. Every team gets a distinct automatic crest. You can also select a free crest or upload an image. In **Setup → Players**, delete an unused player and save the squad. Choose a replacement if there are only eleven, and reassign the captain or keeper when needed.
3. Use **Scorer desk → Fixtures** to set each match manually. Choose the stage, teams, venue, overs and time. The audience can view **Matches** and **Bracket** under **Fixtures**.
4. **Delete team** lists affected scheduled fixtures and requires the team code. Teams with recorded play and everyone named in a saved XI are protected. Unused reserves can still be removed.
5. The points table uses every completed fixture, including knockouts. A win is worth two points and a tie one each. The Orange and Purple Caps track runs and credited wickets. MVP awards one point per run, 25 per wicket, and 10 per catch, stumping or run out.

## 4. Score at the ground

1. Open **Score**, select the correct fixture and choose the batting team after the toss. Expand both XIs. Select exactly eleven per side, including captain and keeper. Choose the two openers and opening bowler. Start the innings.
2. Tap **0, 1, 2, 3, 4 or 6** for regular deliveries. Use **More** for five or to distinguish a run four from a boundary. Wait for the total to change before tapping again.
3. **Extras** adds one automatically for a wide or no ball. Enter only the additional runs. For a no ball hit for four select No ball and 4 off the bat. The result is five. Use No ball + byes or No ball + leg byes if the batter did not hit it. Wides and no balls leave the legal ball count unchanged.
4. **Wicket** asks for the dismissal, fielder when relevant, dismissed batter for a run out, and replacement if play continues. For a run out add completed runs and indicate whether the pair crossed on the unfinished run. For a stumping off a wide select Wide before choosing Stumped.
5. The app rotates strike on odd runs and at over end. Select another bowler when prompted. **Swap strike** is a manual correction. **Undo** removes one most recent action, including a bowler selection, strike swap or innings opening. Repeat until the error is removed, then enter the correct play.
6. At the break, select the chasing openers and bowler. The target is the first total plus one. Play ends at the target, allotted balls or ten wickets. If the automatic penalty alone wins the match, enter just that penalty.
7. The organiser manages bowler limits and knockout tiebreaks. The scorer supports two equal-quota innings and the six listed dismissals. It does not apply DLS, super overs, retirements or abandoned-match points. Agree on those cases with captains before play.

**On a connection warning**, pause digital scoring and record deliveries on paper. The last saved public view can remain visible offline. Writes require connectivity. After reconnection, compare the final confirmed delivery before entering missing balls. If two scorers edit simultaneously, the later conflicting request is rejected.

## 5. Share and install

- Open the exact fixture, press **Share**, and choose **Share on WhatsApp**. Review the summary and link before sending. The link is specific to this match. Share the base URL for the tournament.
- Android Chrome and desktop Chrome or Edge can offer Install app in the browser menu. On iPhone, use Safari → Share → Add to Home Screen. Use HTTPS and load the app once while online.
- The video player loads only when the scorer enables it. Villagers may choose to press Play. The ball feed can lead the YouTube picture because of encoding and delivery latency.

## 6. Use the phone camera with OBS and YouTube

For an on-video score graphic, send the phone camera into OBS first. OBS combines the camera and transparent score source, then sends one video stream to YouTube. A second phone for scoring avoids interruptions.

1. **Prepare YouTube in advance.** Verify the channel and enable Live in [YouTube Studio](https://studio.youtube.com/). Allow at least 24 hours for first-time activation. Check current eligibility and restrictions. YouTube requires streamers to be at least 16. Schedule an unlisted test from Create → Go live using the encoder option and allow embedding.
2. **Connect the phone.** On Windows 11 with a supported Android 10+ phone, update Link to Windows, then open Settings → Bluetooth & devices → Mobile devices → Manage devices. Link the phone and enable Use as connected camera. On a supported Pixel phone you can alternatively connect with a USB data cable and choose Webcam in USB preferences. On Mac use Continuity Camera with a compatible iPhone. Confirm the camera appears before leaving for the ground.
3. **Prepare the scene.** Install [OBS Studio](https://obsproject.com/). Set the base canvas to 1920 × 1080 under Settings → Video. Start at 30 fps. Mount the phone horizontally on a tripod, connect power, select the rear camera and add a Video Capture Device source. Fit it to the canvas. Select one commentary microphone and check the audio meter.
4. **Add the score.** Start a test innings. On the deployed site select the fixture under Scorer desk → Broadcast and copy its Vercel overlay URL. Update the Browser Source link when switching matches. In OBS choose Sources → + → Browser. Leave Local file off. Paste the full HTTPS URL, set Width to 1920 and Height to 1080, and place the source above the camera. Preserve transparency and keep the browser source active. Lock both sources. The overlay stays blank until play starts and hides on a detected disconnection.
5. **Check sync.** Record a short local clip. Enter a boundary and a wicket. Confirm the lower third, player names and banner appear over the camera. If the camera is delayed, adjust the timing of the scoring operator or add a suitable delay to the score source. Test with the internet connection available at the ground.
6. **Go live.** In OBS Settings → Stream select YouTube, connect the intended channel or supply the private stream key in OBS only, and select the scheduled event. Start streaming. Verify the preview and stream health in YouTube Studio. Press Go live there if the event requires it. For the real event choose the intended public visibility.
7. **Turn on the in-app player.** Copy the audience watch URL or video ID. In Scorer desk → Broadcast paste it and enable Live video. Check on another signed-out phone. If playback fails check embedding, age restrictions, rights and visibility. The switch controls the player only. The score and OBS overlay work with the switch off.
8. **Finish.** Switch Live video off, end the stream in YouTube Studio and stop OBS. Verify the final scorecard, download the tournament snapshot and sign out.

**Phone-only alternative.** In the YouTube mobile app, eligible channels can select Create → Live. Mobile streaming typically requires at least 50 subscribers, channel verification and no live restrictions in the last 90 days. First activation can take 24 hours. Paste the public watch URL into the scorer console. The native YouTube camera stream will show the scoreboard separately on the website. To burn the score into the picture, use OBS or an encoder that supports a transparent web source. Check the specific mobile app or StreamYard plan before relying on browser layers.

[YouTube eligibility](https://support.google.com/youtube/answer/2474026?hl=en) · [Mobile streaming](https://support.google.com/youtube/answer/9228390?hl=en) · [Encoder workflow](https://support.google.com/youtube/answer/2907883?hl=en) · [OBS Browser Source](https://obsproject.com/kb/browser-source) · [Android and Windows](https://support.microsoft.com/en-us/windows/apps/phonelink/use-your-mobile-device-s-camera) · [Pixel USB](https://support.google.com/pixelcamera/answer/14274129) · [iPhone and Mac](https://support.apple.com/en-in/102546)

## 7. Run a final field test

- **One week before** confirm hosting costs, the public URL, database persistence, channel eligibility, camera and power. Check match rules and captain names.
- **One day before** complete an unlisted stream. On separate mobile networks open the scorer, two spectator views and the OBS source. Film the scorer tap and spectator displays together at 60 fps. A 300 ms delay is 18 frames. Try 30 balls and check the slowest results. Record delays separately from YouTube video lag.
- **One hour before** sign in again for a fresh 12-hour session, charge phones, lock the OBS sources, silence notifications, check upload stability, pack a spare hotspot and prepare the paper scorebook. Verify the first fixture link and the stream preview.
- **After each match** use Setup → Download backup. Keep each snapshot under a distinct date and match name. Record any tiebreak ruling separately.

## 8. Recover a tournament

Keep the original database untouched. Stop scoring. Download the newest export available and compare its last delivery to the paper scorebook. To recover on another computer, use the project directory with dependencies installed. Supply the actual backup filename and a new unused destination.

```sh
npm run restore -- vpl-backup.json data/recovered.db
```

The command above creates a new local SQLite file. To use it for local inspection, stop the local server, unset DATABASE_URL, set DB_FILE to the recovered file and restart. The local file is independent of the live tournament.

**Recover the hosted tournament.** Pause scoring. Keep the original database intact. Create a fresh empty PostgreSQL database in the same Neon project. In a trusted local terminal, set RESTORE_DATABASE_URL to the new direct connection string using a private environment setting. With Node 24 and dependencies installed, run the following command.

```sh
node scripts/restore-postgres.js vpl-backup.json
```

The tool checks player IDs, replays the matches and verifies the new snapshot. It refuses to replace a different scorebook. Clear the local recovery secret. Once the printed revision matches the export, change only DATABASE_URL in Render to point to the new database and deploy. Verify active ends, bowler, score and last delivery before resuming. Enter any subsequent deliveries from the paper record. Keep the original journal in the old database. A portable snapshot contains only the active tournament.
