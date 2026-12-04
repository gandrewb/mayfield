#!/usr/bin/env bash
# Deploy mayfieldsingers.org from git over FTP. See README.md.
#
#   ./deploy.sh            check for drift, show plan, ask, then upload
#   ./deploy.sh --dry-run  show what would be uploaded/deleted, change nothing
#   ./deploy.sh --check    only compare the live site against the last deploy
#   ./deploy.sh --force    deploy even if the live site has drifted
#
# Uploads only files changed in git since the last deployed commit, which is
# recorded on the server in mayfieldsingers.org/.deploy-rev (outside www/).
set -euo pipefail

FTP_HOST="usw3.jethosting.com"         # ftp.mayfieldsingers.org's TLS cert is issued for this name
FTP_USER="reed@mayfieldsingers.org"
KEYCHAIN_SERVICE="mayfield-ftp"
REMOTE_ROOT="mayfieldsingers.org/www"
REV_FILE="mayfieldsingers.org/.deploy-rev"

# Paths in git that never go to the server.
EXCLUDE_RE='^(dev/|tools/|deploy\.sh$|README\.md$|CLAUDE\.md$|\.gitignore$|\.gitattributes$)'
# Paths on the server that git doesn't track (ignored by the drift check).
SERVER_ONLY_RE='^(audio/.*\.(mp3|zip)|scripts/stripe_config\.php|\.well-known/.*|dev/.*|\.gitignore)$'

cd "$(dirname "$0")"
mode=deploy; force=0
for a in "$@"; do
  case "$a" in
    --dry-run) mode=dry ;;
    --check) mode=check ;;
    --force) force=1 ;;
    *) echo "unknown option: $a" >&2; exit 2 ;;
  esac
done

command -v lftp >/dev/null || { echo "lftp is required: brew install lftp" >&2; exit 1; }

if ! LFTP_PASSWORD="$(security find-generic-password -s "$KEYCHAIN_SERVICE" -w 2>/dev/null)"; then
  echo "No FTP password in Keychain. Copying it from 1Password (one time)..." >&2
  pw="$(op read 'op://claude/Mayfield FTP/password')"
  security add-generic-password -U -a "$FTP_USER" -s "$KEYCHAIN_SERVICE" -l "Mayfield Singers FTP" -w "$pw"
  LFTP_PASSWORD="$pw"
fi
export LFTP_PASSWORD

ftp() { lftp -c "set net:max-retries 2; set net:timeout 30; open --env-password -u \"$FTP_USER\" $FTP_HOST; $1"; }

# ---- what's deployed now? ------------------------------------------------
deployed_rev="$(ftp "cat $REV_FILE" 2>/dev/null | tr -d '[:space:]' || true)"
if [[ -z "$deployed_rev" ]]; then
  echo "No $REV_FILE on the server. Record the commit that matches the live site first:" >&2
  echo "  echo <commit> | lftp ... (see README.md, 'First-time setup')" >&2
  exit 1
fi
git cat-file -e "$deployed_rev^{commit}" 2>/dev/null || { echo "Server says $deployed_rev is deployed, but that commit isn't in this repo. git pull?" >&2; exit 1; }
echo "Live site is at commit $(git log -1 --format='%h %s' "$deployed_rev")"

# ---- drift check: does the server still match that commit? --------------
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
echo "Checking live site for changes made outside git..."
ftp "mirror --parallel=4 -X *.mp3 -X *.zip -X .well-known/ -X dev/ $REMOTE_ROOT $tmp/live" >/dev/null
mkdir -p "$tmp/git" && git archive "$deployed_rev" | tar -x -C "$tmp/git"
drift="$(python3 -I - "$tmp/live" "$tmp/git" "$SERVER_ONLY_RE" "$EXCLUDE_RE" <<'PY'
import hashlib, os, re, sys
live, git, server_only, exclude = sys.argv[1:5]
def tree(root):
    out = {}
    for d, _, files in os.walk(root):
        for f in files:
            p = os.path.join(d, f)
            out[os.path.relpath(p, root)] = hashlib.sha1(open(p, "rb").read()).hexdigest()
    return out
L, G = tree(live), tree(git)
for f in sorted(set(L) | set(G)):
    if f in L and f not in G:
        if not re.search(server_only, f): print("on server, not in git:", f)
    elif f in G and f not in L:
        if not re.search(exclude, f) and not re.search(server_only, f): print("in git, missing on server:", f)
    elif L[f] != G[f] and not re.search(exclude, f):
        print("changed on server:", f)
PY
)"
if [[ -n "$drift" ]]; then
  echo "The live site differs from commit ${deployed_rev:0:7}:"
  echo "$drift" | sed 's/^/  /'
  echo "Someone may have edited over FTP. Pull those changes into git (see README.md) before deploying."
  [[ "$mode" == check ]] && exit 1
  (( force )) || exit 1
  echo "--force given; continuing anyway."
else
  echo "No drift."
fi
[[ "$mode" == check ]] && exit 0

# ---- plan ----------------------------------------------------------------
[[ -z "$(git status --porcelain)" ]] || { echo "Working tree has uncommitted changes; commit them first." >&2; exit 1; }
branch="$(git rev-parse --abbrev-ref HEAD)"
[[ "$branch" == master ]] || { echo "On branch $branch; deploy from master." >&2; exit 1; }
head="$(git rev-parse HEAD)"
if [[ "$head" == "$deployed_rev" ]]; then echo "Nothing to deploy."; exit 0; fi

uploads=(); deletes=()
while IFS=$'\t' read -r status a b; do
  case "$status" in
    D) deletes+=("$a") ;;
    R*) deletes+=("$a"); uploads+=("$b") ;;
    *) uploads+=("$a") ;;
  esac
done < <(git diff --name-status --no-renames "$deployed_rev" "$head")
uploads=($(printf '%s\n' "${uploads[@]-}" | grep -v -E "$EXCLUDE_RE" | grep . || true))
deletes=($(printf '%s\n' "${deletes[@]-}" | grep -v -E "$EXCLUDE_RE" | grep . || true))

echo
echo "Deploying ${deployed_rev:0:7} -> ${head:0:7}:"
git log --oneline "$deployed_rev..$head" | sed 's/^/  /'
for f in "${uploads[@]-}"; do [[ -n "$f" ]] && echo "  upload  $f"; done
for f in "${deletes[@]-}"; do [[ -n "$f" ]] && echo "  DELETE  $f"; done
if (( ${#uploads[@]} + ${#deletes[@]} == 0 )); then echo "  (no site files changed; only updating $REV_FILE)"; fi

[[ "$mode" == dry ]] && exit 0
read -r -p "Proceed? [y/N] " ok; [[ "$ok" == y || "$ok" == Y ]] || exit 1

# ---- upload --------------------------------------------------------------
script="set cmd:fail-exit yes;"
for f in "${uploads[@]-}"; do
  [[ -z "$f" ]] && continue
  script+=" mkdir -p -f \"$REMOTE_ROOT/$(dirname "$f")\"; put \"$f\" -o \"$REMOTE_ROOT/$f\";"
done
for f in "${deletes[@]-}"; do
  [[ -z "$f" ]] && continue
  script+=" rm -f \"$REMOTE_ROOT/$f\";"
done
echo "$head" > "$tmp/rev"
script+=" put \"$tmp/rev\" -o \"$REV_FILE\";"
ftp "$script"
echo "Deployed ${head:0:7}. https://mayfieldsingers.org/"
