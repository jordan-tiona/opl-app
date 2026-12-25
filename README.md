# CSOPL — Colorado Springs One Pocket League

A league-management web app for a real, weekly one-pocket pool league. Admins run the league from it; players use it to see their schedule, score their matches, and track their rating.

- **Live site:** https://www.csopl.com (requires a league account)
- **Try the demo:** https://csopl-demo-ui.fly.dev — read-only, seeded with sample data, no sign-in needed. Use **Try Admin** or **Try Player** at the top of the page.

## Screenshots

**Admin dashboard** — league-wide stats, disputed scores, dues waiting to be confirmed, and session leaders.

![Admin dashboard](docs/screenshots/admin-dashboard.png)

**Match management** — every match in a session, expandable to the game-by-game results with the rating change each game produced.

![Match management](docs/screenshots/admin-matches.png)

**Player home** — this week's match with the next thing to do, and the season so far.

![Player home](docs/screenshots/player-profile.png)

**On a phone** — the whole app is built mobile-first, since matches are played wherever there's a nine-foot table, not at a desk. The matches a player has played, with game-by-game results, rating changes, and receipts for dues:

<img src="docs/screenshots/player-matches-mobile.png" alt="Player match list on mobile" width="320">

## What it does

**For admins**
- Add players and group them into divisions
- Create sessions with an auto-generated round-robin schedule, set by the number of weeks
- Review and correct match scores, and manage league-wide messaging
- Get new sign-ups from the public join form and feedback from the contact form

**For players**
- Profile with rating history, match history, and upcoming matches
- Score matches in the app; one player sends the score and the other accepts it or enters their own, and disagreements go to a dispute flow
- Submit league dues after a match, which officially records the result and updates ratings and standings, and see a receipt once dues are confirmed
- Standings per division, a message center, and a chat with each opponent around their match week
- Email reminders for upcoming matches and unread messages, which players can turn off

**Rating and handicapping**
- Custom Elo-style rating; everyone starts at 600 and ratings move with every reported game
- The rating gap between two players sets the match handicap (8-8, 8-7, 9-7, 10-6, and so on), so mismatched players still get a fair match

League rules and how the rating weights work are in [about.md](about.md).

## Stack

| Layer | Tech |
|---|---|
| Frontend | React 19, TypeScript, React Router 7, Material UI, MUI X Charts, TanStack Query, Vite, Jest + Testing Library |
| Backend | Python 3.12, FastAPI, SQLModel, Alembic migrations, PyJWT, Google sign-in |
| Database | PostgreSQL |
| Hosting | Fly.io (separate prod and demo deployments), deployed from `main` via GitHub Actions |

Monorepo layout: `opl-ui/` is the frontend, `opl-api/` is the API.

## Development

### Running the API

```bash
cd opl-api
uv sync
cp .env.example .env   # first time only, then set JWT_SECRET in it
fastapi dev
```

The API won't start without a `JWT_SECRET`, here or on Fly. Make one with `openssl rand -base64 32`.

The API will be available at http://localhost:8000.

### Running the UI

```bash
cd opl-ui
yarn install
yarn dev
```

The UI will be available at http://localhost:5173.

### Shortcut script to start both
```bash
./start.sh                   # local API + local DB (scores auto-confirmed)
./start.sh --no-autoconfirm  # local API + local DB (real submission flow)
./start.sh --prod            # local API + prod DB (requires fly proxy)
./start.sh --prod-api        # prod API only, no local API started
```

On Windows, use the PowerShell version (needs Node.js, and uv from `winget install astral-sh.uv`):
```powershell
.\start.ps1                  # local API + local DB (scores auto-confirmed)
.\start.ps1 -NoAutoConfirm   # local API + local DB (real submission flow)
.\start.ps1 -Prod            # local API + prod DB (requires the fly CLI)
.\start.ps1 -ProdApi         # prod API only, no local API started
```
The local modes of `start.ps1` always use SQLite, even if `opl-api/.env` sets `DATABASE_URL`.

By default, `start.sh` sets `AUTO_CONFIRM_SCORES=true` so you can test the post-match payment flow without needing two accounts. Use `--no-autoconfirm` to test the full scoring flow where the opponent accepts the score or enters their own.

### Scripts

#### Initialize Test Database

Populate the database with fake test data:

```bash
cd opl-api
uv run python scripts/init_test_db.py
```

**Options:**
- `--num-players <N>` — Number of players to create (default: 20, minimum 10)
- `--start-date YYYY-MM-DD` — Schedule start date (default: nine weeks before this Monday)
- `--player-email <email> [email ...]` — Create additional test players with the specified emails (useful for testing with your Google accounts)

**Examples:**
```bash
# Create 16 players starting on March 1st
uv run python scripts/init_test_db.py --num-players 16 --start-date 2026-03-01

# Create default players plus test players linked to your Google accounts
uv run python scripts/init_test_db.py --player-email you@gmail.com friend@gmail.com
```

This script will drop and recreate all tables, create fake players, and schedule round-robin matches. It plays every match up to today, with confirmed dues, and leaves a few at each stage (such as a score or dues still pending) so every part of the app has something to show.

The scripts in `opl-api/scripts` refuse to run against anything but SQLite unless you pass `--allow-remote-db`.

### Tests

```bash
cd opl-api && uv run pytest tests -q   # API tests
cd opl-ui && yarn typecheck && yarn lint && yarn test   # UI types, lint and unit tests
cd opl-ui && yarn e2e                  # browser tests
```

All of these run on every pull request, and before every deploy.

The browser tests (`opl-ui/e2e`) build the UI and run it against a local API with a freshly seeded SQLite database in the temp folder. They sign in by making their own tokens with a test-only secret, so they need no Google account, and they set every API setting themselves, so `opl-api/.env` can't point them at a real database or mail server. They need `opl-api/.venv` (`uv sync` in `opl-api`) and a browser: `npx playwright install chromium`, or `PW_CHANNEL=msedge yarn e2e` to use Edge.

They check that each page loads as a signed-out visitor, a player on a phone and an admin, with no errors, and walk one match through its week: one player sends the score, the other accepts it, both report their dues, and the admin confirms them.

### Fly.io Deployment

Both apps are deployed from the repo root using separate config files.

On Windows, `winget install Fly-io.flyctl` installs the CLI as `flyctl` only, so type that instead of `fly` in the commands below. The scripts accept either name.

#### API Secrets

```bash
fly secrets set -a csopl-api \
  DATABASE_URL="your-database-url" \
  JWT_SECRET="$(openssl rand -base64 32)" \
  OPL_GOOGLE_CLIENT_ID="your-google-client-id" \
  CORS_ORIGINS="https://www.csopl.com" \
  RECAPTCHA_SECRET_KEY="your-recaptcha-secret-key"
```

`RECAPTCHA_SECRET_KEY` is the reCAPTCHA v3 secret the join and contact forms are checked with. Its site key goes in the UI build as `VITE_RECAPTCHA_SITE_KEY`.

The accounts players send dues to are secrets too. The API shows them only to signed-in members, so keep them out of the repo and the UI build, which are public. Leave one out to hide that payment method. Use single quotes, because of the `$`:

```bash
fly secrets set -a csopl-api \
  CASHAPP_HANDLE='$your-cashtag' \
  VENMO_HANDLE='your-venmo-username' \
  ZELLE_INFO='your-zelle-email-or-phone'
```

Emails to players (welcomes, match reminders, unread chat messages and announcements) need the mail password as a secret. `CSOPL_SMTP_USER`, `CSOPL_SMTP_HOST` and `CSOPL_SMTP_PORT` have defaults in `services/email_service.py`, and links in emails go to `UI_URL` (default `https://www.csopl.com`). Without the password, and always on the demo, reminders and chat emails are not sent:

```bash
fly secrets set -a csopl-api CSOPL_SMTP_PASSWORD='your-mail-password'
```

#### Deploy API

```bash
fly deploy -c fly.api.toml --remote-only --depot=false
```

#### Deploy UI

The UI requires build args since Vite embeds environment variables at build time:

```bash
fly deploy -c fly.ui.toml \
  --build-arg VITE_API_BASE_URL="https://csopl-api.fly.dev" \
  --build-arg VITE_OPL_CLIENT_ID="your-google-client-id" \
  --build-arg VITE_RECAPTCHA_SITE_KEY="your-recaptcha-site-key" \
  --remote-only \
  --depot=false
```

These are also configured in `fly.ui.toml` under `[build.args]`.

#### Deploy Script

Use `deploy.sh` to deploy either environment:

```bash
./deploy.sh prod api    # deploy prod API only
./deploy.sh prod ui     # deploy prod UI only
./deploy.sh prod all    # deploy both prod API and UI
./deploy.sh demo api    # deploy demo API only
./deploy.sh demo all    # deploy both demo API and UI
```

Pushes to `main` automatically deploy both prod and demo via GitHub Actions.

#### Seed the Demo Database on Fly.io

Use `seed-db.sh` to wipe and reseed the demo database. It can't be used on prod, where it would delete the league. This temporarily scales the machine to 1GB RAM, runs the seed script, then scales back to 256MB.

```bash
./seed-db.sh demo                                    # seeds demo DB (defaults to --player-email demo@csopl.com)
./seed-db.sh demo --player-email custom@example.com  # seeds demo DB with custom email
```

The demo is reseeded every Monday by the `Reseed demo` workflow, so its dates stay current. To do it at any other time, run that workflow from the Actions tab.

### Demo Mode

A read-only demo instance allows potential employers to explore the app without Google OAuth. It runs as a separate Fly.io deployment with its own database.

- **Demo UI:** https://csopl-demo-ui.fly.dev
- **Demo API:** https://csopl-demo-api.fly.dev

#### How It Works

- When `DEMO_MODE=true` is set on the API, a `POST /auth/demo-login` endpoint is available that returns a JWT for a demo admin or player account without Google auth
- All non-GET requests (except `/auth/*`) are blocked with `403 "This is a demo, so changes can't be saved."` for authenticated users, which the UI shows as an error message
- When `VITE_DEMO_MODE=true` is set on the UI, "Try Admin" and "Try Player" buttons replace the Google Sign In, and a persistent banner indicates data is read-only
- The demo player account is controlled by the `DEMO_PLAYER_EMAIL` env var (defaults to `demo@csopl.com`)

#### Environment Variables

| Variable | Where | Purpose |
|---|---|---|
| `DEMO_MODE` | API (`fly.demo-api.toml`) | Enables demo login endpoint and read-only middleware |
| `DEMO_PLAYER_EMAIL` | API (`fly.demo-api.toml`) | Email of the demo player account (default: `demo@csopl.com`) |
| `VITE_DEMO_MODE` | UI (`fly.demo-ui.toml`) | Shows demo login buttons and read-only banner |

#### Initial Setup

```bash
# Create Fly apps
fly apps create csopl-demo-api
fly apps create csopl-demo-ui

# Create and attach a demo database
fly postgres create --name csopl-demo-db-sjc --region sjc --vm-size shared-cpu-1x --initial-cluster-size 1 --volume-size 1
fly postgres attach csopl-demo-db-sjc --app csopl-demo-api

# Set secrets
fly secrets set --app csopl-demo-api \
  JWT_SECRET="$(openssl rand -base64 32)" \
  CORS_ORIGINS="https://csopl-demo-ui.fly.dev"

# Deploy and seed
./deploy.sh demo all
./seed-db.sh demo
```

## License

Copyright (c) 2026 Jordan Tiona. All rights reserved.

The source is public so it can be read, but it is not open source: you may not use, copy, modify, deploy or run it without written permission. See [LICENSE](LICENSE). To ask about licensing, contact the repository owner through GitHub.
