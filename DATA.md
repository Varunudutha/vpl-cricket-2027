# Tournament data contract

The runtime definitions in shared/schema.js and transition checks in shared/engine.js are authoritative. The schemas directory contains machine-readable JSON Schemas for a match, a ball, a tournament, a stat line and a request. Run npm run schema to regenerate them. JSON Schema captures field types. Set membership, cross-record uniqueness, legal transitions and innings rules are also checked in JavaScript.

## Tournament scope

The original scorebook has the stable ID `main`. All original links and the original two tables keep their meaning. Other tournaments have unique UUIDs. A tournament is public on creation and starts with no teams, matches or inherited data. All tournaments use the same authenticated scorer account. Public names must be unique ignoring case.

Append `?cup=<uuid>` to the spectator, match, overlay and admin links, and to state, public, health, command and export requests. When there is already a query string, use `&cup=<uuid>`. Omission selects main. An unknown ID returns HTTP 404. A command for a new tournament must include the same cup ID in the JSON body and URL. State and public replies carry `cup`, a `cups` directory of IDs and titles, `state` and `admin`. A backup contains just the selected state. The Socket.IO handshake accepts `auth.cup` and sends changes only to that tournament. The `cups` event updates the shared directory after creation or renaming.

## Persistence and wire format

The hosted service uses PostgreSQL. It holds a current in-memory state on one Render instance and validates each edit against its revision. A database uniqueness constraint rejects a second commit at the same revision or with the same edit key. The server sends updates only after the database confirms the write.

```sql
CREATE TABLE vpl_checkpoint (
  id smallint PRIMARY KEY CHECK (id = 1),
  revision integer NOT NULL,
  data jsonb NOT NULL
);
CREATE TABLE vpl_journal (
  revision integer PRIMARY KEY,
  edit_key uuid UNIQUE NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now(),
  command jsonb NOT NULL
);
```

A fresh installation writes the initial tournament to the single checkpoint row. A structural command such as a draw writes the full state and the journal entry in one SQL statement. Ball events, undo and video commands normally append only the command. Revision multiples of 60 refresh the checkpoint. On restart, the app reads the checkpoint and subsequent commands together, validates the snapshot and replays the contiguous suffix. The random draw is recovered exactly from its saved state. For the current revision read /api/health or the scorebook export. The checkpoint alone can be up to 59 edits behind. Recovery from a portable backup starts a new journal at the next revision.

Additional tournaments follow the same checkpoint and replay rules, with a separate revision sequence and idempotency keys per competition. Startup adds these PostgreSQL tables if missing.

```sql
CREATE TABLE vpl_cups (
  id uuid PRIMARY KEY, revision integer NOT NULL, data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE vpl_cup_journal (
  cup_id uuid REFERENCES vpl_cups(id), revision integer NOT NULL,
  edit_key uuid NOT NULL, saved_at timestamptz NOT NULL DEFAULT now(),
  command jsonb NOT NULL, PRIMARY KEY(cup_id,revision), UNIQUE(cup_id,edit_key)
);
```

Local SQLite installations use the following tables. The tournament JSON is the current snapshot. The ordered journal records each accepted edit, including undo and the outcome of a random draw. No spectator credentials or password appear in the snapshot. Every squad name, match event and configured YouTube ID is readable from the public endpoint, including a saved video ID when the player is hidden. Use public display names and stream identifiers only.

```sql
CREATE TABLE vpl_cups (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE vpl_cup_journal (
  cup_id TEXT REFERENCES vpl_cups(id), revision INTEGER, key TEXT,
  time INTEGER, command TEXT NOT NULL, PRIMARY KEY(cup_id,revision), UNIQUE(cup_id,key)
);
CREATE TABLE state (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
CREATE TABLE journal (revision INTEGER PRIMARY KEY, key TEXT UNIQUE, time INTEGER, command TEXT NOT NULL);
```

The local SQLite server uses WAL, synchronous FULL and a single write transaction per edit. The client supplies the revision it has seen and a UUID per intended change. An accepted command increments revision. Repeating its UUID returns a duplicate acknowledgement. A new command against an older revision returns HTTP 409. The score is computed on the server before saving. Socket.IO emits change only after commit. Ball, undo and stream edits carry a small command. Structural edits carry a replacement snapshot. Every client fetches the current snapshot on reconnect or a revision gap.

| Path | Access and contract |
| --- | --- |
| GET /api/public | Anonymous cross-origin snapshot. Always returns admin false. |
| GET /api/state | Anonymous. Returns state and an admin boolean for the requesting session. |
| GET /api/health | Anonymous. Returns ok and revision. |
| POST /api/login | JSON password. On success issues an HttpOnly SameSite=Strict session cookie, Secure for HTTPS. Ten failed attempts per IP in ten minutes. |
| POST /api/logout | Empty JSON object. Revokes the session. |
| POST /api/tournaments | Authenticated. Send a UUID id and title as defined by newTournament.schema.json. Returns the registered ID and name. |
| POST /api/command | Authenticated. Body follows request.schema.json. Commands include league, title, team, removeTeam, removeReserve, fixture, cancel, draw, event, undo, video and clearDemo. |
| GET /api/export | Authenticated. Downloads the portable JSON snapshot. The audit journal stays in the source database. |

All writes require the exact configured Origin and application/json. The scorer password is read only by the server. Session tokens expire after 12 hours or a service restart. Use a single trusted ground scorer at a time.

## IDs, teams and matches

An ID is a 1–64 character alphanumeric or hyphen string, excluding Object prototype keys. New registrations use UUIDs. Players retain their ID when edited. Both sides supply 11 unique participants selected from 11–15 registered players. The captain and designated keeper must be included. The keeper designation is separate from the preferred playing role.

- Tournament contains title, revision, demo, teams, matches and nullable draw. The draw stores order, matches (fixture IDs), bye (team ID or null) and at (Unix milliseconds).
- A team contains id, name, uppercase code of 2–5 letters or digits, ward, hex color, logo, players, captain and keeper. The logo is an empty string, one of eight built-in crest keys (tiger, eagle, lion, cobra, bull, wolf, elephant and phoenix), or a PNG, JPEG or WebP data URL of at most 45,000 characters.
- A player contains id, name and role. Roles are Batter, Bowler, All-Rounder or WK.
- A match contains id, a, b, stage, overs, venue, when, events and video. Team references a and b remain fixed after play starts. Stages are League, Quarterfinal, Semifinal or Final. Overs per side are an integer from 1 through 50. The local timestamp uses YYYY-MM-DDTHH:mm in Asia/Kolkata. Video contains on and youtube, an 11-character ID or an empty string while disabled.
- Every match has its own ordered active event array. The event index plus match ID identifies position in the active scorebook. The journal revision and request UUID identify a permanent edit. Undo removes the most recent active event, so later scoring may reuse a position.
- The computed match status is Scheduled, Live, Innings break or Complete. The result, current ends, strike, overs, partnerships, wickets, graphs and leaderboard entries are derived by replay. Edits cannot supply calculated totals.

## Delivery example

A no ball struck for four adds five runs, one ball faced, zero legal balls and a free hit. The full record also identifies the actors through the preceding start, swap, wicket and bowler events.

```json
{
  "type": "ball",
  "bat": 4,
  "extra": "nb",
  "runs": 0,
  "out": "",
  "fielder": null,
  "victim": null,
  "next": null,
  "crossed": false,
  "boundary": true
}
```

| Field | Meaning |
| --- | --- |
| type | start, bowler, swap or ball |
| start | bat (team ID), xiA and xiB (arrays of 11 IDs), on and off (distinct batters) and bowler. The chase reverses sides and retains both XIs. |
| bowler | bowler is a playing member of the fielding side, different from the last over. |
| swap | No additional fields. |
| bat | Integer 0–6 off the bat. Allowed on regular balls and no balls. |
| extra | Empty, wd, nb, b, lb, nb+b or nb+lb. |
| runs | Integer 0–6 completed or awarded additional wides, byes or leg byes. Exclude the mandatory one. |
| out | Empty, Bowled, Caught, LBW, Run Out, Stumped or Hit Wicket. |
| fielder | Required for a catch, run out or stumping. Otherwise null. |
| victim | Either active batter for a run out, the striker for all other dismissals, otherwise null. |
| next | Unused playing batter when the wicket leaves play open, otherwise null. |
| crossed | True only when batters crossed on an unfinished run out attempt. Completed runs are handled separately. |
| boundary | Indicates an actual four or six off the bat. False for completed runs, extras and wickets. |

A legal ball increments the over count. Wides and no balls carry one automatic penalty. The bowler concedes bat runs, wides and no-ball penalties. Byes and leg byes do not count against the bowler. Batter balls faced exclude wides. Partnership balls use legal deliveries. A free hit continues through another illegal delivery. For the dismissal types supported, only run out can dismiss on a free hit or no ball. The bowler receives no run-out wicket. A hat-trick uses three consecutive credited wickets for the same bowler, including across overs. A run out or a wicketless delivery by that bowler resets the sequence.

## Statistics and ranking

Each stat line has player and team IDs and nonnegative integer matches, innings, runs, balls, fours, sixes, outs, legal, conceded, maidens, wickets, catches, stumpings, runOuts and mvp. The awards include matches in progress. Use the stats script on separate tournament exports to sum the counters for the same ID, with the last team retained. Recreating a player generates a different ID. The script performs no fuzzy name matching.

- Strike rate is 100 × runs / balls faced. Economy is 6 × conceded / legal balls bowled. CRR is 6 × team runs / legal balls. RRR is 6 × runs still needed / legal balls remaining.
- Orange Cap ranks runs and Purple Cap ranks credited wickets. The local MVP formula is runs + 25 × wickets + 10 × (catches + stumpings + runOuts). Fielding points go to the named fielder. Equal award totals retain registration order.
- All completed fixtures count toward this village table, including knockouts. Win 2, tie 1 each, loss 0. Equal points sort by unrounded NRR. No completed match or no denominator displays a dash. A missing NRR uses zero only for sorting.
- For every completed innings, effective balls equal the full quota if all ten wickets fell. Otherwise use actual legal balls. A successful chase uses balls actually faced. Sum runs and effective balls across fixtures before dividing. NRR = 6 × total runs scored / total effective balls faced − 6 × total runs conceded / total effective balls bowled. Only the displayed result is rounded to three decimals. For example, 16.3 is 99 balls. A team all out for 120 in 16.3 of a 20-over game is assessed at 120 balls. Conceding 121 in 18.2 (110 balls) gives 6.000 − 6.600 = −0.600.
- removeTeam accepts the team id and an optional fixtures array. The IDs must exactly match its unstarted fixtures. Started teams cannot be removed. removeReserve accepts a team id and player ID in player, and preserves recorded XIs, designated roles and the minimum squad size.
- Legacy draw records are retained for compatibility. Fixtures are now scheduled manually in the app. The original draw uses Fisher–Yates with cryptographic random integers and rejection sampling. Seven teams produce three quarterfinals and one bye. Eight produce four. The original draw is retained if an unstarted fixture is changed. Later rounds are scheduled manually so the organiser controls pairing, time and venue.

## Rule boundaries

Two innings, six legal balls per over, 11 per side and equal quotas. Organisers enforce bowler allotments. There is no DLS calculation, abandoned-match points, retirement, penalty-run adjudication or automatic super over. A tied knockout stays tied. Arrange the deciding fixture or agreed tiebreak and choose the advancing side in the fixture builder. Reference for the aggregate all-out rule — [ICC result and net run rate](https://www.icc-cricket.com/news/mens-odi-match-clause-16-the-result).


## Result images

An outright winner in the latest scheduled Final determines the champion. The other finalist is the runner-up. If there is no knockout round, the scorer can use `{"op":"league","closed":true}` to confirm the points leader after every registered team has played, all league fixtures have finished and any first-place points tie is broken by NRR. Confirmation sets optional `leagueClosed` to true. A false command reopens the league. A roster, fixture or scoring change also removes the flag. The image includes only completed matches for player awards. The browser renders from the selected tournament and never stores image blobs in the database.
