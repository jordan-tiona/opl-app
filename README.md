# CSOPL — Colorado Springs One Pocket League

A league-management web app for a real, weekly one-pocket pool league. Admins run the league from it; players use it to see their schedule, score their matches, and track their rating.

- **Live site:** https://www.csopl.com (requires a league account)
- **Try the demo:** https://csopl-demo-ui.fly.dev — read-only, seeded with sample data, no sign-in needed. Use **Try Admin** or **Try Player** on the login screen.

## Screenshots

**Admin dashboard** — league-wide stats, session leaders, and top-rated players.

![Admin dashboard](docs/screenshots/admin-dashboard.png)

**Match management** — every match in a session, expandable to the game-by-game results with the rating change each game produced.

![Match management](docs/screenshots/admin-matches.png)

**Player profile** — rating history, record, and upcoming matches from the player's side.

![Player profile](docs/screenshots/player-profile.png)

**On a phone** — the whole app is built mobile-first, since league night happens at a pool hall, not at a desk. The player's match list, with game-by-game results and rating changes:

<img src="docs/screenshots/player-matches-mobile.png" alt="Player match list on mobile" width="320">

## What it does

**For admins**
- Add players and group them into divisions
- Create sessions with an auto-generated double round-robin schedule
- Review and correct match scores, and manage league-wide messaging

**For players**
- Profile with rating history, match history, and upcoming matches
- Score matches in the app; both players submit independently and disagreements go to a dispute flow
- Submit league dues after a match, which officially records the result and updates ratings and standings
- Standings per division and a message center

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
fastapi dev
```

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

By default, `start.sh` sets `AUTO_CONFIRM_SCORES=true` so you can test the post-match payment flow without needing two accounts. Use `--no-autoconfirm` to test the full scoring flow where both players submit independently and scores are compared.

### Scripts

#### Initialize Test Database

Populate the database with fake test data:

```bash
cd opl-api
uv run python scripts/init_test_db.py
```

**Options:**
- `--num-players <N>` — Number of players to create (default: 20)
- `--start-date YYYY-MM-DD` — Schedule start date (default: today)
- `--player-email <email> [email ...]` — Create additional test players with the specified emails (useful for testing with your Google accounts)

**Examples:**
```bash
# Create 16 players starting on March 1st
uv run python scripts/init_test_db.py --num-players 16 --start-date 2026-03-01

# Create default players plus test players linked to your Google accounts
uv run python scripts/init_test_db.py --player-email you@gmail.com friend@gmail.com
```

This script will drop and recreate all tables, create fake players, schedule round-robin matches, and generate games for the earliest half of matches.

The scripts in `opl-api/scripts` refuse to run against anything but SQLite unless you pass `--allow-remote-db`.

### Fly.io Deployment

Both apps are deployed from the repo root using separate config files.

On Windows, `winget install Fly-io.flyctl` installs the CLI as `flyctl` only, so type that instead of `fly` in the commands below. The scripts accept either name.

#### API Secrets

```bash
fly secrets set -a csopl-api \
  DATABASE_URL="your-database-url" \
  JWT_SECRET="your-jwt-secret" \
  OPL_GOOGLE_CLIENT_ID="your-google-client-id" \
  CORS_ORIGINS="https://csopl-ui.fly.dev"
```

The accounts players send dues to are secrets too. The API shows them only to signed-in members, so keep them out of the repo and the UI build, which are public. Leave one out to hide that payment method. Use single quotes, because of the `$`:

```bash
fly secrets set -a csopl-api \
  CASHAPP_HANDLE='$your-cashtag' \
  VENMO_HANDLE='your-venmo-username' \
  ZELLE_INFO='your-zelle-email-or-phone'
```

Emails to players (match reminders, unread chat messages and announcements) need the mail password as a secret. `CSOPL_SMTP_USER`, `CSOPL_SMTP_HOST` and `CSOPL_SMTP_PORT` have defaults in `services/email_service.py`, and links in emails go to `UI_URL` (default `https://www.csopl.com`). Without the password, and always on the demo, reminders and chat emails are not sent:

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

#### Seed Database on Fly.io

Use `seed-db.sh` to seed a deployed database. This temporarily scales the machine to 1GB RAM, runs the seed script, then scales back to 256MB.

```bash
./seed-db.sh demo                                    # seeds demo DB (defaults to --player-email demo@csopl.com)
./seed-db.sh demo --player-email custom@example.com  # seeds demo DB with custom email
./seed-db.sh prod --player-email you@gmail.com       # seeds prod DB with specified email
```

The demo is reseeded every Monday by the `Reseed demo` workflow, so its dates stay current. To do it at any other time, run that workflow from the Actions tab.

### Demo Mode

A read-only demo instance allows potential employers to explore the app without Google OAuth. It runs as a separate Fly.io deployment with its own database.

- **Demo UI:** https://csopl-demo-ui.fly.dev
- **Demo API:** https://csopl-demo-api.fly.dev

#### How It Works

- When `DEMO_MODE=true` is set on the API, a `POST /auth/demo-login` endpoint is available that returns a JWT for a demo admin or player account without Google auth
- All non-GET requests (except `/auth/*`) are blocked with `403 "Demo mode: read-only"` for authenticated users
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
fly postgres create --name csopl-demo-db --region dfw --vm-size shared-cpu-1x --initial-cluster-size 1 --volume-size 1
fly postgres attach csopl-demo-db --app csopl-demo-api

# Set secrets
fly secrets set --app csopl-demo-api \
  JWT_SECRET="$(openssl rand -base64 32)" \
  CORS_ORIGINS="https://csopl-demo-ui.fly.dev"

# Deploy and seed
./deploy.sh demo all
./seed-db.sh demo
```
