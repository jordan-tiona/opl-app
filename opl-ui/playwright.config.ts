import { defineConfig } from '@playwright/test'

import { API_URL, DB_PATH, JWT_SECRET, PLAYER_EMAIL, UI_URL, USERS_FILE } from './e2e/config'

// The league's time zone, which the API counts match weeks in. The tests pick this week's
// match, so on a server in UTC they'd disagree with the API late on Sunday evenings.
process.env.TZ = 'America/Denver'

// Browser tests against the production build, with a freshly seeded local API.
// Run with: yarn e2e (PW_CHANNEL=msedge yarn e2e uses an installed Edge instead)
export default defineConfig({
    testDir: './e2e',
    // The tests share one database, and some of them change it
    workers: 1,
    retries: 0,
    forbidOnly: !!process.env.CI,
    timeout: 60_000,
    // A busy GitHub runner can stall for a few seconds, and a failure there holds up a deploy
    expect: { timeout: 15_000 },
    reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
    use: {
        baseURL: UI_URL,
        channel: process.env.PW_CHANNEL,
        timezoneId: 'America/Denver',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    webServer: [
        {
            command: 'node e2e/start-api.ts',
            // Answers 401 or 403 without a token, which counts as up
            url: `${API_URL}/auth/me`,
            timeout: 180_000,
            env: {
                E2E_API_PORT: new URL(API_URL).port,
                E2E_DB_PATH: DB_PATH,
                E2E_JWT_SECRET: JWT_SECRET,
                E2E_PLAYER_EMAIL: PLAYER_EMAIL,
                E2E_UI_URL: UI_URL,
                E2E_USERS_FILE: USERS_FILE,
            },
        },
        {
            command: 'yarn build && yarn start',
            url: UI_URL,
            timeout: 180_000,
            env: {
                VITE_API_BASE_URL: API_URL,
                VITE_DEMO_MODE: 'false',
                PORT: new URL(UI_URL).port,
            },
        },
    ],
})
