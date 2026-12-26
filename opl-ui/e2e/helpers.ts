import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { type APIRequestContext, test as base, expect, type Page } from '@playwright/test'

import { API_URL, JWT_SECRET, PLAYER_EMAIL, UI_URL, USERS_FILE } from './config'

export interface E2EUser {
    user_id: number
    email: string
    is_admin: number
    player_id: number | null
    name: string | null
    rules_accepted_at: string | null
}

const users = (): E2EUser[] => JSON.parse(readFileSync(USERS_FILE, 'utf8'))

const find = (match: (user: E2EUser) => boolean, what: string): E2EUser => {
    const user = users().find(match)

    if (!user) {
        throw new Error(`No seeded user for ${what}`)
    }

    return user
}

export const admin = (): E2EUser => find((u) => !!u.is_admin, 'the admin')
export const demoPlayer = (): E2EUser => find((u) => u.email === PLAYER_EMAIL, PLAYER_EMAIL)
/** The one seeded player who hasn't agreed to the league rules yet */
export const newPlayer = (): E2EUser =>
    find((u) => u.player_id !== null && !u.rules_accepted_at, 'a player new to the rules')
/** The one seeded player who isn't in a division yet */
export const playerWithoutDivision = (): E2EUser =>
    find((u) => u.name === 'Early Bird', 'a player without a division')
export const userForPlayer = (playerId: number): E2EUser =>
    find((u) => u.player_id === playerId, `player ${playerId}`)

const base64url = (value: string): string => Buffer.from(value).toString('base64url')

/** A token like the API's own after a Google sign-in, signed with the test-only secret. */
const tokenFor = (user: E2EUser): string => {
    const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    const payload = base64url(
        JSON.stringify({
            user_id: user.user_id,
            email: user.email,
            is_admin: !!user.is_admin,
            exp: Math.floor(Date.now() / 1000) + 60 * 60,
        }),
    )
    const signature = createHmac('sha256', JWT_SECRET)
        .update(`${header}.${payload}`)
        .digest('base64url')

    return `${header}.${payload}.${signature}`
}

/** Signs the page in as the user, before its first load. */
export const signIn = async (page: Page, user: E2EUser): Promise<void> => {
    await page.context().clearCookies()
    await page.addInitScript(
        (token) => localStorage.setItem('opl_auth_token', token),
        tokenFor(user),
    )
}

/** Asks the API directly, for setting up a test or checking its result. */
export const apiGet = async <T>(
    request: APIRequestContext,
    user: E2EUser,
    path: string,
): Promise<T> => {
    const response = await request.get(`${API_URL}${path}`, {
        headers: { Authorization: `Bearer ${tokenFor(user)}` },
    })

    expect(response.ok(), `GET ${path}`).toBe(true)

    return response.json()
}

const isOurs = (url: string): boolean => !url || url.startsWith(UI_URL) || url.startsWith(API_URL)

/**
 * Every test fails on an uncaught error, a console error or a failed API call. Other sites
 * (Google sign-in, reCAPTCHA) are blocked, so the tests don't depend on them.
 */
export const test = base.extend<{ pageErrors: string[] }>({
    pageErrors: [
        async ({ page }, use) => {
            const errors: string[] = []

            await page.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.abort())
            page.on('pageerror', (error) => errors.push(`Uncaught: ${error.message}`))
            page.on('console', (message) => {
                if (message.type() === 'error' && isOurs(message.location().url)) {
                    errors.push(`Console: ${message.text()} (${message.location().url})`)
                }
            })
            await use(errors)
            expect(errors, 'errors on the page').toEqual([])
        },
        { auto: true },
    ],
})

export { expect }
