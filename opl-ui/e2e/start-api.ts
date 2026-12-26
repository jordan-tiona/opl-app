// Starts a throwaway API for the browser tests: a freshly seeded SQLite database, then the
// server. Run by playwright.config.ts, which passes the settings below.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const { E2E_API_PORT, E2E_DB_PATH, E2E_JWT_SECRET, E2E_PLAYER_EMAIL, E2E_UI_URL, E2E_USERS_FILE } =
    process.env

if (
    !E2E_API_PORT ||
    !E2E_DB_PATH ||
    !E2E_JWT_SECRET ||
    !E2E_PLAYER_EMAIL ||
    !E2E_UI_URL ||
    !E2E_USERS_FILE
) {
    console.error('Run this through Playwright: yarn e2e')
    process.exit(1)
}

const apiDir = resolve(import.meta.dirname, '../../opl-api')
const python = [join(apiDir, '.venv/Scripts/python.exe'), join(apiDir, '.venv/bin/python')].find(
    existsSync,
)

if (!python) {
    console.error('No opl-api/.venv. Run "uv sync" in opl-api first.')
    process.exit(1)
}

const env = {
    ...process.env,
    // Every setting the API would otherwise take from opl-api/.env, which can point at a
    // deployed database and real accounts. Variables set here, even empty, always win.
    DATABASE_URL: `sqlite:///${E2E_DB_PATH.replaceAll('\\', '/')}`,
    JWT_SECRET: E2E_JWT_SECRET,
    DEMO_MODE: '',
    AUTO_CONFIRM_SCORES: '',
    DEMO_PLAYER_EMAIL: E2E_PLAYER_EMAIL,
    CORS_ORIGINS: E2E_UI_URL,
    UI_URL: E2E_UI_URL,
    CSOPL_SMTP_PASSWORD: '',
    OPL_GOOGLE_CLIENT_ID: '',
    RECAPTCHA_SECRET_KEY: '',
    CASHAPP_HANDLE: 'E2ECash',
    VENMO_HANDLE: 'E2E-Venmo',
    ZELLE_INFO: 'e2e@example.com',
    PYTHONUTF8: '1',
}

// Windows Python can't read a zone name like America/Denver from TZ, so it keeps the system's
if (process.platform === 'win32') {
    delete env.TZ
}

const run = (args: string[]): void => {
    const result = spawnSync(python, args, { cwd: apiDir, env, stdio: 'inherit' })

    if (result.status !== 0) {
        process.exit(result.status ?? 1)
    }
}

rmSync(E2E_DB_PATH, { force: true })
run(['scripts/init_test_db.py', '--player-email', E2E_PLAYER_EMAIL])

// Seeded players have all agreed to the league rules. Clear it for one, outside the demo
// player's division so no other test plays them, to test being asked.
run([
    '-c',
    `import sqlite3, sys
db = sqlite3.connect(sys.argv[1])
db.execute("""update users set rules_accepted_at = null where user_id = (
    select u.user_id from users u join division_players dp on dp.player_id = u.player_id
    where dp.division_id not in (
        select d.division_id from division_players d join users me on me.player_id = d.player_id
        where me.email = ?)
    order by u.user_id limit 1)""", (sys.argv[2],))
db.commit()`,
    E2E_DB_PATH,
    E2E_PLAYER_EMAIL,
])

// Everyone has paid their buy-in too. Take it back for one other player, to test paying it.
run([
    '-c',
    `import sqlite3, sys
db = sqlite3.connect(sys.argv[1])
db.execute("""delete from buy_ins where player_id = (
    select u.player_id from users u join division_players dp on dp.player_id = u.player_id
    where u.rules_accepted_at is not null and dp.division_id not in (
        select d.division_id from division_players d join users me on me.player_id = d.player_id
        where me.email = ?)
    order by u.user_id limit 1)""", (sys.argv[2],))
db.commit()`,
    E2E_DB_PATH,
    E2E_PLAYER_EMAIL,
])

// Someone who has signed up but isn't in a division yet, to test paying before there's a session
run([
    '-c',
    `import sqlite3, sys
db = sqlite3.connect(sys.argv[1])
db.row_factory = sqlite3.Row
player = dict(db.execute("select * from players where not deleted limit 1").fetchone())
player.update(player_id=None, first_name='Early', last_name='Bird', email='early@example.com',
    phone='', venmo_name='@early-bird', games_played=0)
user = dict(db.execute("select * from users where player_id is not null and rules_accepted_at is not null limit 1").fetchone())
def insert(table, row):
    marks = ','.join('?' * len(row))
    return db.execute(f"insert into {table} ({','.join(row)}) values ({marks})", tuple(row.values())).lastrowid
user.update(user_id=None, email=player['email'], name='Early Bird', player_id=insert('players', player))
insert('users', user)
db.commit()`,
    E2E_DB_PATH,
])

// The tests sign in by making their own tokens, so they need each user's id
run([
    '-c',
    `import json, sqlite3, sys
rows = sqlite3.connect(sys.argv[1]).execute(
    "select u.user_id, u.email, u.is_admin, u.player_id, p.first_name || ' ' || p.last_name,"
    " u.rules_accepted_at"
    " from users u left join players p on p.player_id = u.player_id").fetchall()
keys = ('user_id', 'email', 'is_admin', 'player_id', 'name', 'rules_accepted_at')
json.dump([dict(zip(keys, r)) for r in rows], open(sys.argv[2], 'w'))`,
    E2E_DB_PATH,
    E2E_USERS_FILE,
])

const server = spawn(python, ['-m', 'uvicorn', 'main:app', '--port', E2E_API_PORT], {
    cwd: apiDir,
    env,
    stdio: 'inherit',
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => server.kill(signal))
}

server.on('exit', (code) => process.exit(code ?? 0))
