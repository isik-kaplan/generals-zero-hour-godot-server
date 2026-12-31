# Matches, ratings and replays

What the game sends here after a match, what counts, and how the match server learns who somebody is. The app is
`coldwake/apps/matches`, the pages are `/leaderboard`, `/matches`, `/maps`, `/players/<id>` and `/statistics`.

## How it works

- **Signing in from the game**: the game is an OAuth application like any other, registered by
  `manage.py register_game_client`, which every start runs once there is a superuser. It has no secret, uses PKCE, and
  returns to `http://127.0.0.1:<any port>/callback`. http is allowed only for an application whose http addresses are all
  this computer's own.
- **A match counts when every signed-in player's game says the same.** Until then nobody sees it. Reports that differ make
  it disputed, which moves no rating. A missing report is taken for a day.
- **Ratings** are Elo, from 1500, by 32 points a match at most, and only **quick matches** move them: the game's own search
  made the match, one against one, both players signed in, with a winner. Hosted matches of any kind count in the
  statistics alone. Each rating names its kind, so another kind could have one of its own later; there is just this one.
  One rating runs over all time and one a quarter, such as `2027-Q1`.
- **Leaving**: whoever leaves loses, once the match has run for half a minute. The earliest end any report names decides
  that, since whoever stayed could name a later one.
- **The same two players** move their ratings three times in 24 hours. Their further matches are kept and not rated.
- **Disputed matches** stand under Disputed matches in the admin, with what each game claimed.
- **Statistics** (promotions, powers, builders destroyed, income) are one game's claim. They are shown and never used.
- **The course of a match** is no claim: it is worked out from the replay, below.
- **Files**: one replay a match, the longest that comes within a day, and one view for each player: their camera, mouse and
  clicks. Packed with gzip, 4 MB at most and 32 MB unpacked. The server unpacks them only to count and to see how they
  start. They go through [the storage](storage.md), under names made here.
- **One download**: a match's replay with every view in it (`one_file.py`). Views are stored apart and put in only when
  somebody asks, so one that is deleted is in no file any more. A view must say the seat of whoever sends it, and a replay
  that brings views of its own is refused. A replay of the original game's format has no place for views and is sent as it is.
- **Lists and filters**: every filter is in the address and answered by the database (`match_filters.py`). `/statistics` is
  counted once for everybody and kept ten minutes (`match_statistics.py`); a win rate needs ten matches somebody won.
- **Tickets**: `POST /v0/match-tickets/` gives the game a signed note with the player's id, name and an expiry in five
  minutes, good only for the connection the game named. The match server checks it with the public key alone.
- **The match server** is the compose service `match`: one public key, no volume, its own network, one UDP port.

## Settings

- `COLDWAKE__MATCHES__TICKET_KEY`: what signs the tickets. `manage.py match_ticket_public_key` prints the half for the
  match server. Empty, no tickets are issued.
- `COLDWAKE__MATCHES__TICKET_PUBLIC_KEY`: that half. Empty, the match server knows only guests.
- `COLDWAKE__MATCHES__KEEP_UNRATED_DAYS`: how long a match that changed no rating stays, files and all. Staff set it under
  Settings; 90 days to begin with, 0 for good. Rated matches stay.
- `COLDWAKE__MATCHES__REPLAY_DOWNLOADS`: off to begin with. Uploads are kept and their headers checked either way, but no
  page or address offers one. Turn it on once the game checks the orders inside a replay itself: until then a crafted
  file could attack whoever opens it.
- `COLDWAKE__MATCHES__WATCHING_OPEN`: whether everybody may watch here, signed in or not. On to begin with. Off, only
  accounts staff gave the feature may.
- `COLDWAKE__GAME_PICTURES_FOLDER`: the folder on the server with the pictures of the game.
- `COLDWAKE__GAME_PICTURES`: whether the site shows them. They are mounted at `public/game-pictures`, and the folder is
  not part of this project. Off to begin with; our own pixel art and a map's initials stand in. The pictures are Electronic
  Arts', whose published terms don't allow them on a website: look at that before turning it on in public.
- `COLDWAKE__MATCHES__UDP_PORT`: the match server's port. It runs with `match-server` in `COMPOSE_PROFILES`.
- `COLDWAKE__MATCHES__GAME_FILES`: the folder below.
- `COLDWAKE__MATCHES__PLAYER_RULES`: the rules numbers it has a player for. The match page says so for every other replay.
- `COLDWAKE__MATCHES__PLAYER_MAPS`: the maps whose files lie in it. For any other map the match page says so too.

## Watching a replay in the browser

The match page shows **Watch the match** to whoever may: `ReplayPlayer` puts the browser player in a frame and steers it
by messages (`useReplayPlayer`). The player is not part of this project: it lies in the folder below, its page at
`player/<rules>/index.html`, the packed game files under `game/`. A replay plays the same only under the rules it was
recorded with, so each number of the rules has a player of its own, and the page says so when there is none.

The frame has an origin of its own (`sandbox="allow-scripts"`, and nginx says the same in its policy), so a stranger's
replay that takes the player over reaches no cookie, no account and no other server. The page fetches the replay, the
views in it, and hands over its bytes; the player says whose eyes there are. It works while downloads are off.

The game's files are **not ours to publish**:

- They stay in a folder of the server that only nginx reads, outside the project, the images and the tests.
- `POST /v0/watch-passes/` gives whoever may watch two addresses that work for ten minutes: the folder and one match's
  replay. That is everybody unless `COLDWAKE__MATCHES__WATCHING_OPEN` is off; then only holders of the feature **Watch
  replays in the browser**. It is asked again at every file.
- **Open to everybody, the game's files can be loaded by anybody with a script.** The limits below slow that down, they
  don't prevent it. The files are packed and encrypted, and the player must hold the key to read them.
- How much one account or address gets is under [Rate limits](rate-limits.md).

The page keeps the packed files in the visitor's browser, up to 600 MB, so the next viewing starts sooner. They stay
encrypted there, and the key and the index are never kept. They are deleted when the visitor unticks them on
`/docs/storage`, opens a match while they may not watch, or is refused a pass, and begun anew when they are full.

## The course of a match

The charts on a match's page show what everybody had every ten seconds. Only the game can tell, by playing the replay
again without a picture, so the server hands the work out (`courses.py`):

- `manage.py match_course missing <rules>...` lists the replays without a course, for the rules your game plays.
- `manage.py match_course replay <id>` writes a replay to the output, `manage.py match_course keep <id>` reads the course
  as JSON from the input and checks it. `GET /v0/matches/<id>/course/` gives it to anybody.
- A course goes with its replay. When a longer replay takes the place of a shorter one, the old course is no longer shown
  and the replay is listed as missing again.

No service of this project does the work itself yet. **The game that does it reads a stranger's file**, so run it without
network, secrets or access to the database, and hand over only the two files. Drop its result when the game says the match
did not follow the recording.

Without a course, the page shows the income a player's game claims, and says so.

## What the ratings can't see

- **A loser who never reports.** The match then waits and counts for nobody. The winner's word alone can't settle it: this
  site can't tell a real match's key from an invented one.
- **Two accounts that work together.** They can report matches nobody played. Three a day between the same two, and fewer
  points the further they are apart, slow that down and don't prevent it.

Both need the match server to sign what it saw: the match's key, who sat where, who left and when. Today it only passes
the players' data on.

## Watch out for

- Every player's internet address stands in a replay as the game writes it. It is blanked before the file is kept; one that
  cannot be read for that is refused.
- A replay holds the names of everybody in the match, so it is deleted when one of them deletes their account.
- A player's name is 3 to 20 of `A-Z a-z 0-9 _ -`: the game's fonts and the ticket hold nothing else.
- Changing the ticket's layout takes a new version number and a match server that knows it.
