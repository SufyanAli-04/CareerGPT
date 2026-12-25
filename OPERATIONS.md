# Operations: tests, CI, monitoring, backups

## Tests
| What | Command | Needs |
|---|---|---|
| Server (unit + integration, 60+ checks) | `cd server && npm test` | a **local** MongoDB on port 27017 |
| Client (pricing, auth storage, token refresh, copy rules) | `cd client && npm test` | nothing |

- Server tests use `TEST_MONGO_URI` (default `mongodb://127.0.0.1:27017/careergpt_test`) and **refuse to run against anything that is not a local database ending in `_test`**. They replace every secret with a fake one, so they never touch Atlas, real API keys or Stripe.
- No local MongoDB? Start a throwaway one: `mongod --dbpath <empty folder> --port 27017`.
- GitHub Actions (`.github/workflows/ci.yml`) runs both suites, both builds and `npm audit` on every push and pull request, and every Monday (to catch newly published vulnerabilities). Dependabot (`.github/dependabot.yml`) opens weekly update pull requests.

## Error tracking
- **Always on:** every 5xx response prints one line such as `{"level":"error","event":"http.5xx","method":"PUT","route":"/api/notes/:id","status":500,...}`. In Vercel: backend project, Logs, search for `http.5xx`.
- **Optional Sentry** (free tier is enough): create two projects (Node.js and React), then set `SENTRY_DSN` on the backend project and `VITE_SENTRY_DSN` on the frontend project in Vercel and redeploy. Reports contain the error, its stack and the route pattern. Request bodies, headers, cookies, query strings, IPs and user details are removed before sending.
- Uptime: add the URL `https://<your-backend>/api/health` to a free monitor such as UptimeRobot. It alerts you by email when the API or the database is down.

## Backups
Atlas free (M0) clusters have no automatic backups, so take your own:

```
cd server
npm run backup            # saves server/backups/<date-time>/*.json   (reads MONGO_URI from server/.env)
```
Restore into an empty database (it skips collections that already have data, and needs `--yes`):
```
npx ts-node src/scripts/backup.ts --restore backups/<folder> --yes        # add --force to replace existing data
```
- Backups hold password hashes and personal data: the folder is git-ignored, keep it private.
- Résumé text, phone numbers, dates of birth and postcodes are stored encrypted, so a backup is readable only with `DATA_ENCRYPTION_KEY`. Keep that key in a password manager, **not** next to the backup.
- Login sessions are not backed up; everyone signs in again after a restore.
- Do not automate backups into GitHub Actions artifacts: on a public repository they would be downloadable.
