# mayfieldsingers.org

Static site for the Mayfield Singers. Plain HTML/CSS/JS served by Apache on a
cPanel host (JetHosting). There's no build step for day-to-day updates: edit
HTML, commit, run `./deploy.sh`.

`master` is what's live. `./deploy.sh` records the deployed commit on the
server and refuses to deploy if someone has changed the site over FTP since.

## Layout

| Path | What it is |
|---|---|
| `index.html` | The whole homepage: upcoming events, singers, alumni, footer |
| `programs/YYYY_season.html` | Concert programs (printed and linked from the site) |
| `audio/library.json` | Concert list for the "Past Concerts" section: each concert's songs, program, photo, video, and "what we sang" for concerts without recordings |
| `audio/<concert>/*.mp3, *.zip` | Recordings. **On the server only, not in git** (2 GB) |
| `imgs/`, `styles/`, `scripts/` | Assets. `*.built.css/js` are the served files |
| `styles/past-concerts.css`, `scripts/past-concerts.js` | The Past Concerts section (year index, concert card, mini-player). Hand-written, not part of the gulp build. Bump the `?v=` on both in `index.html` when you change them |
| `scripts/stripe*.php` | Donation form backend. `stripe_config.php` holds the Stripe key and exists **only on the server** |
| `dev/` | Andy's 2016–17 Sass/JS sources and gulp build. Stale: the `.built` files were edited after it, so don't rebuild from it without diffing first. Never deployed |
| `tools/update_roster.py` | Regenerates The Singers and Alumni on `index.html` from the programs |
| `tools/build_repertoire.py` | Copies song titles and composers from a program into `library.json` for concerts without recordings |
| `deploy.sh` | FTP deploy (see below) |

## Preview locally

```sh
python3 -m http.server 8000      # from this directory
open http://localhost:8000/
```

The Past Concerts section loads `/audio/library.json`. Songs stream from the
live site (`https://mayfieldsingers.org/audio/`), so playback works locally
too, as long as the recordings are already uploaded. Link to a concert with
`/#past-concerts/<id>` (the folder name, e.g. `2019_spring`).

## Deploy

```sh
./deploy.sh --dry-run   # show what would change
./deploy.sh             # drift check, show plan, confirm, upload
./deploy.sh --check     # only check that the live site matches git
```

The script:

1. Reads the deployed commit from `mayfieldsingers.org/.deploy-rev` on the server.
2. Downloads the live site (minus audio) and compares it with that commit. If
   anything differs, someone edited over FTP. It stops and lists the files
   (see *Pulling FTP edits into git* below).
3. Uploads files changed in git since that commit, deletes files removed in
   git, and records the new commit. It never touches the MP3s,
   `stripe_config.php` or `.well-known/`.

Requirements: `brew install lftp` (and `brew install poppler` for the roster
tool). The FTP password lives in the macOS Keychain as `mayfield-ftp`. On first
run on a new machine, the script copies it there from 1Password
(`op://claude/Mayfield FTP/password`).

FTP details: host `usw3.jethosting.com` (that's the name on the TLS
certificate; `ftp.mayfieldsingers.org` points to the same server but fails
certificate checks), user `reed@mayfieldsingers.org`. The login lands in the
cPanel home directory. The site is `mayfieldsingers.org/www/`.

### Uploading recordings

Recordings aren't in git. Upload a concert's folder directly:

```sh
LFTP_PASSWORD="$(security find-generic-password -s mayfield-ftp -w)" \
  lftp -c 'open --env-password -u reed@mayfieldsingers.org usw3.jethosting.com;
           mirror -R ~/path/to/2026_christmas mayfieldsingers.org/www/audio/2026_christmas'
```

Then add the concert to `audio/library.json` with its songs (copy an existing
entry; `"make_public": true` shows a song) and deploy.

### Pulling FTP edits into git

If `deploy.sh` reports drift, download the changed files into the repo, look
at the diff, and commit:

```sh
LFTP_PASSWORD="$(security find-generic-password -s mayfield-ftp -w)" \
  lftp -c 'open --env-password -u reed@mayfieldsingers.org usw3.jethosting.com;
           get mayfieldsingers.org/www/index.html -o index.html'
git diff && git commit -am "Pull FTP edits to index.html"
```

Then record that commit as deployed (it matches the server), so the next deploy
starts from it:

```sh
git rev-parse HEAD > /tmp/rev && LFTP_PASSWORD="$(security find-generic-password -s mayfield-ftp -w)" \
  lftp -c 'open --env-password -u reed@mayfieldsingers.org usw3.jethosting.com;
           put /tmp/rev -o mayfieldsingers.org/.deploy-rev'
```

## Each season

### Announce the concert

In `index.html`, under `section-events`, update the `.event` block: title,
`<time datetime="YYYY-MM-DD">Sun 13 Dec 2026 – 7:30pm</time>`, venue link.
Also bump the year in the footer copyright.

### Make the program

1. Copy last year's: `cp programs/2026_christmas.html programs/2027_christmas.html`.
2. Edit the `<title>`, the `<h1>` date (`datetime` and text), the intro
   paragraph (directors, accompanist), the song sets, and the roster table at
   the bottom (`class="roster"`: one row per voice part, names comma-separated).
3. Preview at `http://localhost:8000/programs/2027_christmas.html`. Print from
   the browser for the paper copy. `styles/programs.built.css` has the print
   styles.
4. Door sign: make the QR code, then open
   `http://localhost:8000/programs/door.html?program=2027_christmas` and print
   (one black & white letter page).

   ```sh
   qrencode -t SVG -l M -m 0 --svg-path -o imgs/qr/2027_christmas.svg \
     "https://mayfieldsingers.org/programs/2027_christmas.html"
   sed -i '' -E -e 's/width="[0-9.]+cm" height="[0-9.]+cm" /shape-rendering="crispEdges" /' \
     -e 's/preserveAspectRatio="none"/preserveAspectRatio="xMidYMid meet"/' imgs/qr/2027_christmas.svg
   ```

### Update the singers and alumni

Once the new program's roster is right:

```sh
python3 tools/update_roster.py --dry-run   # review
python3 tools/update_roster.py
```

The newest program's roster becomes The Singers. Everyone else who has sung in
any program becomes an alum, with tenure years taken from the programs plus
whatever was already on the site. If someone appears under two spellings
(maiden name, nickname), add them to `ALIAS` in the script. If the choir skips
a year, add it to `HIATUS_YEARS` so tenures don't get split.

### After the concert

Add the concert to the top of `audio/library.json`, with
`"program": "2027_christmas.html"` and `"songs": []` if there are no
recordings yet. Then run

```sh
python3 tools/build_repertoire.py
```

which copies the program's song list into the entry, so its card in Past
Concerts shows what we sang plus a Program button. Once recordings are
uploaded, fill in `"folder"` and `"songs"`; the card switches to playable
songs.
