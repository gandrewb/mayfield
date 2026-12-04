# Notes for Claude

Read README.md first. It's the runbook for edits, programs and deploys.

- `master` == the live site. Deploy only with `./deploy.sh`, and only when Reed
  asks; it uploads to production. Use `./deploy.sh --dry-run` / `--check` freely.
- If `deploy.sh` reports drift, someone edited over FTP. Pull those files into
  git and commit before deploying. Never `--force` without asking.
- FTP password: `security find-generic-password -s mayfield-ftp -w` (Keychain).
  Don't print it. Connect to `usw3.jethosting.com`, not ftp.mayfieldsingers.org
  (TLS cert mismatch); never disable certificate verification.
- The FTP login is the whole cPanel home (mail, ssl, etc.). Stay inside
  `mayfieldsingers.org/www/` plus the `mayfieldsingers.org/.deploy-rev` marker.
- Never commit `scripts/stripe_config.php` or audio MP3/ZIP files.
- Edit `index.html` and `programs/*.html` by hand, keeping the tab indentation.
  Regenerate singers/alumni with `tools/update_roster.py`, not by hand.
- `audio/library.json` is hand-formatted. Insert entries as text rather than
  re-serializing the whole file.
- `dev/` sources are stale relative to `*.built.css/js`. Don't run the gulp
  build.
