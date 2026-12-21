import type { Division, Match, MatchChat, MatchChatSummary, Player, Session } from '../app/lib'
import { recentMatches } from '../app/lib/division-matches'

import { admin, apiGet, demoPlayer, expect, newPlayer, signIn, test } from './helpers'

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }

test.describe('signed out', () => {
    const pages = [
        ['/', 'Colorado Springs One Pocket League'],
        ['/about', 'About CSOPL'],
        ['/help', 'How to Use the App'],
        ['/join', 'Join CSOPL'],
    ]

    for (const [path, heading] of pages) {
        test(`shows ${path}`, async ({ page }) => {
            await page.goto(path)
            await expect(page.getByRole('heading', { name: heading })).toBeVisible()
        })
    }
})

test.describe('player on a phone', () => {
    test.use(PHONE)
    test.beforeEach(({ page }) => signIn(page, demoPlayer()))

    test('shows their profile in tabs', async ({ page }) => {
        await page.goto('/profile')
        await expect(page.getByRole('heading', { name: 'My Profile' })).toBeVisible()
        await expect(page.getByRole('heading', { name: 'Upcoming' })).toBeVisible()

        await page.getByRole('tab', { name: 'Upcoming' }).click()
        await expect(page).toHaveURL(/tab=upcoming/)
        await page.getByRole('tab', { name: 'Completed' }).click()
        await expect(page).toHaveURL(/tab=completed/)

        // Coming back keeps the tab
        await page.reload()
        await expect(page.getByRole('tab', { name: 'Completed' })).toHaveAttribute(
            'aria-selected',
            'true',
        )
    })

    for (const [path, heading] of [
        ['/messages', 'Messages'],
        ['/standings', 'Standings'],
        ['/help', 'How to Use the App'],
    ]) {
        test(`shows ${path}`, async ({ page }) => {
            await page.goto(path)
            await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
        })
    }

    test('sends a message in a match chat', async ({ page, request }) => {
        const player = demoPlayer()
        const chats = await apiGet<MatchChatSummary[]>(request, player, '/match-messages/')
        let open: MatchChat | undefined

        for (const summary of chats) {
            const chat = await apiGet<MatchChat>(
                request,
                player,
                `/match-messages/${summary.match_id}/`,
            )

            if (chat.is_open) {
                open = chat
                break
            }
        }

        expect(open, 'an open chat in the seed data').toBeDefined()
        const matches = await apiGet<Match[]>(
            request,
            player,
            `/matches/?player_id=${player.player_id}`,
        )
        const match = matches.find((m) => m.match_id === open!.match_id)!

        // Open it from the profile, where players find it
        await page.goto('/profile?tab=upcoming')
        const opponent = open!.players.find((p) => p.player_id !== player.player_id)!
        const card = page
            .locator('.MuiCard-root')
            .filter({ hasText: `vs. ${opponent.name}` })
            .filter({
                hasText: new Date(match.scheduled_date).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                }),
            })

        await card.getByRole('button', { name: 'Message' }).click()
        const dialog = page.getByRole('dialog')
        const text = `See you at 7? (${Date.now()})`

        await dialog.getByRole('textbox', { name: 'Message' }).fill(text)
        await dialog.getByRole('button', { name: 'Send' }).click()
        await expect(dialog.getByText(text)).toBeVisible()
        await expect(dialog.getByRole('textbox', { name: 'Message' })).toHaveValue('')
    })
})

test.describe('admin', () => {
    test.beforeEach(({ page }) => signIn(page, admin()))

    for (const [path, heading] of [
        ['/dashboard', 'Dashboard'],
        ['/players', 'Players'],
        ['/divisions', 'Divisions'],
        ['/sessions', 'Sessions'],
        ['/matches', 'Matches'],
        ['/standings', 'Standings'],
        ['/messages', 'Message Center'],
    ]) {
        test(`shows ${path}`, async ({ page }) => {
            await page.goto(path)
            await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
        })
    }

    test('opens a player, a division and a session', async ({ page, request }) => {
        const [players, divisions, sessions] = await Promise.all([
            apiGet<Player[]>(request, admin(), '/players/'),
            apiGet<Division[]>(request, admin(), '/divisions/'),
            apiGet<Session[]>(request, admin(), '/sessions/'),
        ])
        const pages = [
            [
                `/players/${players[0].player_id}`,
                `${players[0].first_name} ${players[0].last_name}`,
            ],
            [`/divisions/${divisions[0].division_id}`, divisions[0].name],
            [`/sessions/${sessions[0].session_id}`, sessions[0].name],
        ]

        for (const [path, name] of pages) {
            await page.goto(path)
            await expect(page.getByText(name).first()).toBeVisible()
        }
    })

    test("shows a division's recent matches and links to the rest", async ({ page, request }) => {
        const [divisions, players] = await Promise.all([
            apiGet<Division[]>(request, admin(), '/divisions/'),
            apiGet<Player[]>(request, admin(), '/players/'),
        ])
        const division = divisions[0]
        const matches = await apiGet<Match[]>(
            request,
            admin(),
            `/matches/?division_id=${division.division_id}`,
        )
        const [latest] = recentMatches(matches)
        const player = players.find((p) => p.player_id === latest.player1_id)!

        await page.goto(`/divisions/${division.division_id}`)
        await page.getByRole('tab', { name: 'Matches' }).click()
        await expect(page).toHaveURL(/tab=matches/)
        await page.reload()
        await expect(page.getByRole('heading', { name: 'Recent Matches' })).toBeVisible()
        await expect(
            page.getByText(`${player.first_name} ${player.last_name}`).first(),
        ).toBeVisible()

        await page.getByRole('link', { name: 'All Matches' }).click()
        await expect(page).toHaveURL(new RegExp(`/matches\\?.*division_id=${division.division_id}`))
        await expect(page.getByRole('heading', { name: 'Matches', exact: true })).toBeVisible()
        await expect(page.getByRole('combobox').filter({ hasText: division.name })).toBeVisible()
        await expect(
            page.getByText(`${player.first_name} ${player.last_name}`).first(),
        ).toBeVisible()
    })

    test("shows a session's recent matches for each division", async ({ page, request }) => {
        const [sessions, divisions] = await Promise.all([
            apiGet<Session[]>(request, admin(), '/sessions/'),
            apiGet<Division[]>(request, admin(), '/divisions/'),
        ])
        const session = sessions.find((s) => s.active && s.division_ids.length > 0)!
        const division = divisions
            .filter((d) => session.division_ids.includes(d.division_id))
            .at(-1)!

        await page.goto(`/sessions/${session.session_id}`)
        await page.getByRole('tab', { name: 'Matches' }).click()
        await expect(page).toHaveURL(/tab=matches/)
        await page.reload()
        await expect(page.getByRole('heading', { name: 'Recent Matches' })).toBeVisible()

        if (session.division_ids.length > 1) {
            await page.getByRole('button', { name: division.name, exact: true }).click()
        }

        await expect(page.getByRole('heading', { name: 'Recent Matches' })).toBeVisible()
        await expect(page.getByText(division.name, { exact: true }).last()).toBeVisible()
        await expect(page.getByRole('link', { name: 'All Matches' })).toHaveAttribute(
            'href',
            new RegExp(`session_id=${session.session_id}&division_id=${division.division_id}`),
        )
    })
})

test.describe('new player on a phone', () => {
    test.use(PHONE)

    test('agrees to the league rules before using the app', async ({ page }) => {
        await signIn(page, newPlayer())
        await page.goto('/profile')

        const rules = page.getByRole('dialog', { name: 'League Rules' })
        const agree = rules.getByRole('button', { name: 'Continue' })

        await expect(rules).toBeVisible()
        await expect(rules.getByText('The league operator has the final say.')).toBeVisible()
        await expect(agree).toBeDisabled()
        await rules.getByLabel("I've read and agree to the league rules").check()
        await agree.click()
        await expect(rules).toBeHidden()

        await page.reload()
        await expect(page.getByRole('heading', { name: 'My Profile' })).toBeVisible()
        await expect(rules).toBeHidden()
    })
})
