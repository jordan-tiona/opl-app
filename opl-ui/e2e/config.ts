import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const API_URL = 'http://localhost:8001'
export const UI_URL = 'http://localhost:5174'
/** Signs tokens for the throwaway API these tests start, and nothing else. */
export const JWT_SECRET = 'csopl-e2e-only-secret-used-nowhere-else'
export const DB_PATH = join(tmpdir(), 'csopl-e2e.db')
/** Where the API launcher lists the seeded users, so tests can sign in as them. */
export const USERS_FILE = join(tmpdir(), 'csopl-e2e-users.json')
export const PLAYER_EMAIL = 'demo@csopl.com'
