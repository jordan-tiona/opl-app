import type { Locator, Page } from '@playwright/test'

import type { Division, Match, MatchChat, MatchChatSummary, Player, PlayerBuyIn, Session } from '../app/lib'
import { isAdminPath } from '../app/lib/access'
import { recentMatches } from '../app/lib/division-matches'
import { formatWeekRange, isMatchWeek, isUnplayed } from '../app/lib/utils'
import routes from '../app/routes'

import {
    admin,
    apiGet,
    demoPlayer,
    expect,
    newPlayer,
    playerWithoutDivision,
    signIn,
    test,
    userForPlayer,
} from './helpers'

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }

// Every page inside the signed-in layout, with any id filled in: the layout decides before the
// page loads anything. Read from the route config, so a new page is covered without a change here.
const signedInLayout = routes.find((r) => r.file === 'components/layout/auth-layout.tsx')
const signedInPaths = (signedInLayout?.children ?? []).map(
    (r) => `/${r.path!.replace(/:\w+/g, '1')}`,
)

test('the route config has signed-in pages, and some for admins only', () => {
    expect(signedInPaths).toContain('/profile')
    expect(signedInPaths.filter(isAdminPath)).toContain('/players/1')
})

test.describe('signed out', () => {
    const pages = [
        ['/', 'Colorado Springs One-Pocket League'],
        ['/about', 'About CSOPL'],
        ['/help', 'How to Use the App'],
        ['/join', 'Join the league'],
    ]

    for (const [path, heading] of pages) {
        test(`shows ${path}`, async ({ page }) => {
            await page.goto(path)
            await expect(page.getByRole('heading', { name: heading })).toBeVisible()
        })
    }

    test('says when a page is missing, with a way out', async ({ page, pageErrors }) => {
        await page.goto('/no-such-page')
        await expect(page.getByRole('heading', { name: 'Page Not Found' })).toBeVisible()
        expect(pageErrors.splice(0)).toEqual([expect.stringContaining('404')])
        await page.getByRole('link', { name: 'Go to the League Site' }).click()
        await expect(
            page.getByRole('heading', { name: 'Colorado Springs One-Pocket League' }),
        ).toBeVisible()
    })

    for (const path of ['/about', '/help']) {
        test(`links to every section of ${path}`, async ({ page }) => {
            await page.goto(path)
            const links = page.getByRole('navigation', { name: 'On this page' }).getByRole('link')

            for (const link of await links.all()) {
                const id = (await link.getAttribute('href'))!

                await expect(page.locator(id).getByRole('heading', { level: 2 })).toHaveText(
                    (await link.textContent())!,
                )
            }

            await links.last().click()
            await expect(page.locator((await links.last().getAttribute('href'))!)).toBeInViewport()
        })
    }

    // The print page is outside the signed-in layout, so it checks for itself. Signed-out
    // visitors go to /login, which passes them on to the home page and its sign-in button.
    for (const path of [...signedInPaths, '/matches/print?match_id=1']) {
        test(`is sent from ${path} to sign in`, async ({ page }) => {
            await page.goto(path)
            await expect(
                page.getByRole('heading', { name: 'Colorado Springs One-Pocket League' }),
            ).toBeVisible()
            expect(new URL(page.url()).pathname).toBe('/')
        })
    }
})

test.describe('player opening an admin page', () => {
    test.beforeEach(({ page }) => signIn(page, demoPlayer()))

    for (const path of signedInPaths.filter(isAdminPath)) {
        test(`is sent from ${path} to their profile`, async ({ page }) => {
            await page.goto(path)
            await expect(page).toHaveURL(/\/profile$/)
        })
    }
})

/** Whether part of the navigation is still on screen after scrolling to the bottom. */
const expectStaysOnScreen = async (page: Page, navigation: Locator) => {
    await expect(navigation).toBeInViewport({ ratio: 0.95 })
    // Again until it moves, because there's nothing to scroll before the page has loaded
    await expect
        .poll(() =>
            page.evaluate(() => {
                window.scrollTo(0, document.body.scrollHeight)

                return window.scrollY
            }),
        )
        .toBeGreaterThan(200)
    await expect(navigation).toBeInViewport({ ratio: 0.95 })
}

test.describe('signed out on a phone', () => {
    test.use(PHONE)

    test('finds signing in at the top and the other pages at the bottom', async ({ page }) => {
        await page.goto('/')
        await expect(page.getByRole('banner').getByText('Player Sign In')).toBeInViewport()

        const footer = page.getByRole('contentinfo')

        for (const [link, heading] of [
            ['About CSOPL', 'About CSOPL'],
            ['Help', 'How to Use the App'],
            ['Join CSOPL', 'Join the league'],
        ]) {
            await footer.getByRole('link', { name: link }).click()
            await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
        }

        await page.getByRole('banner').getByRole('link', { name: 'CSOPL' }).click()
        await expect(page).toHaveURL('/')
    })

    test('can join from the bar while the other join button is off screen', async ({ page }) => {
        await page.goto('/')
        const join = page.getByRole('link', { name: 'Join the league' })

        // Only the one at the top, until it's scrolled away
        await expect(join).toHaveCount(1)
        await page.getByRole('heading', { name: 'How a match week goes' }).scrollIntoViewIfNeeded()
        await expect(join).toHaveCount(2)
        await join.last().click()

        await expect(page.getByLabel('Name')).toBeInViewport()
        await expect(join).toHaveCount(1)

        await page.getByRole('button', { name: 'Join the League' }).click()
        await expect(page.getByText('Enter your name')).toBeVisible()
        await expect(page.getByLabel('Name')).toBeFocused()
    })

    test('explains the weight with an example match', async ({ page }) => {
        await page.goto('/')
        const example = page.getByRole('figure').filter({ hasText: 'Example match' })

        await expect(example.getByText('Rating 640')).toBeVisible()
        await expect(example.getByText('Rating 520')).toBeVisible()
        await expect(example.getByText('9', { exact: true })).toBeVisible()
        await expect(example.getByText('7', { exact: true })).toBeVisible()
    })
})

test.describe('player on a phone', () => {
    test.use(PHONE)
    test.beforeEach(({ page }) => signIn(page, demoPlayer()))

    test('keeps the tabs on screen while scrolling', async ({ page }) => {
        await page.goto('/profile/matches')
        await expect(page.getByRole('heading', { name: 'Your Matches' })).toBeVisible()
        await expectStaysOnScreen(page, page.getByRole('navigation', { name: 'Main' }))
    })

    test('gets around with the tabs, and to the rest from More', async ({ page }) => {
        await page.goto('/profile')
        const tabs = page.getByRole('navigation', { name: 'Main' })

        await tabs.getByRole('link', { name: 'Messages' }).click()
        await expect(page).toHaveURL(/messages/)
        await expect(tabs.getByRole('link', { name: 'Messages' })).toHaveAttribute(
            'aria-current',
            'page',
        )

        const more = tabs.getByRole('button', { name: 'More' })
        const menu = page.getByRole('dialog')

        for (const [name, url] of [
            ['Standings', /standings/],
            ['Your Account', /account/],
            ['Contact Us', /contact/],
        ] as const) {
            await more.click()
            await menu.getByRole('link', { name }).click()
            await expect(page).toHaveURL(url)
            await expect(menu).toBeHidden()
            await expect(more).toHaveAttribute('aria-current', 'true')
        }

        // Help is outside the app's own layout, so it needs a way back
        await more.click()
        await menu.getByRole('link', { name: 'Help' }).click()
        await page.getByRole('banner').getByRole('link', { name: 'Go to App' }).click()
        await expect(page).toHaveURL(/profile/)

        await more.click()
        await menu.getByRole('button', { name: 'Sign Out' }).click()
        await expect(
            page.getByRole('heading', { name: 'Colorado Springs One-Pocket League' }),
        ).toBeVisible()
    })

    test('stays where it was when More closes', async ({ page }) => {
        await page.goto('/profile')
        await expect(page.getByRole('heading', { name: 'Coming Up' })).toBeVisible()
        await page.evaluate(() => window.scrollTo(0, 100))
        await page.getByRole('button', { name: 'More' }).click()
        await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
        await expect(page.getByRole('dialog')).toBeHidden()
        await expect(page.getByRole('button', { name: 'More' })).toBeFocused()
        expect(await page.evaluate(() => window.scrollY)).toBe(100)
    })

    test('keeps score on the whole screen, and can leave it for later', async ({ page, request }) => {
        const player = demoPlayer()
        const matches = await apiGet<Match[]>(
            request,
            player,
            `/matches/?player_id=${player.player_id}`,
        )
        const match = matches.find(
            (m) => !m.completed && !m.incompleted && !m.is_bye && !m.score_status,
        )!

        await page.goto(`/score/${match.match_id}`)
        await page
            .getByRole('dialog', { name: 'Who won the lag?' })
            .getByRole('button', { name: 'Skip' })
            .click()
        const more = page.getByRole('button', { name: 'One ball more for you' })

        // Nothing covers the button, and nothing is off screen
        await more.click()
        const button = (await more.boundingBox())!

        expect(button.y + button.height).toBeLessThanOrEqual(PHONE.viewport.height)
        await expect(page.getByRole('region', { name: 'You' })).toContainText('1/')

        await page.getByRole('button', { name: 'Games' }).click()
        await page.getByRole('button', { name: 'Leave for Now' }).click()
        await expect(page).toHaveURL(/\/profile$/)
        await page.goto(`/score/${match.match_id}`)
        await expect(page.getByRole('region', { name: 'You' })).toContainText('1/')
    })

    test('opens every match and their rating from home, and comes back', async ({ page }) => {
        await page.goto('/profile')
        await page.getByRole('link', { name: 'See all played matches' }).click()
        await expect(page).toHaveURL(/tab=played/)
        await expect(page.getByRole('tab', { name: 'Played' })).toHaveAttribute(
            'aria-selected',
            'true',
        )

        // Coming back keeps the tab
        await page.getByRole('tab', { name: 'Upcoming' }).click()
        await expect(page).not.toHaveURL(/tab=/)
        await page.getByRole('button', { name: 'Back' }).click()
        await expect(page).toHaveURL(/\/profile$/)

        const season = page.getByRole('region', { name: 'Your season' })

        await season.getByRole('link', { name: 'rating' }).click()
        await expect(page.getByRole('heading', { name: 'Your Rating' })).toBeVisible()
        await expect(page.getByText('Rating History')).toBeVisible()
        await page.getByRole('button', { name: 'Back' }).click()

        await season.getByRole('link', { name: 'matches' }).click()
        await expect(page).toHaveURL(/\/profile\/matches\?tab=played$/)
        await page.getByRole('button', { name: 'Back' }).click()

        await season.getByRole('link', { name: /of \d+/ }).click()
        await expect(page.getByRole('heading', { name: 'Standings' })).toBeVisible()
    })

    test('finds themselves in the standings', async ({ page }) => {
        const player = demoPlayer()

        await page.goto('/standings')
        const row = page.getByRole('row').filter({ hasText: 'You' })

        await expect(row).toHaveCount(1)
        await expect(row).toContainText(player.name!)
        // Only admins can open a player's page
        await expect(row.getByRole('link')).toHaveCount(0)
    })

    test('changes their phone number and email settings', async ({ page }) => {
        await page.goto('/account')
        const save = page.getByRole('button', { name: 'Save Changes' })
        const reminders = page.getByRole('switch', { name: 'Match reminders' })
        const before = await reminders.isChecked()

        await expect(save).toBeDisabled()
        await page.getByLabel('Phone').fill('')
        await page.getByLabel('Phone').pressSequentially('7195550123')
        // Changing a digit in the middle leaves the cursor there
        await page.getByLabel('Phone').press('Home')
        for (let i = 0; i < 7; i++) {
            await page.getByLabel('Phone').press('ArrowRight')
        }
        await page.getByLabel('Phone').press('Backspace')
        await page.getByLabel('Phone').pressSequentially('5')
        // Delete gets past the bracket, then takes the 7
        await page.getByLabel('Phone').press('Home')
        await page.getByLabel('Phone').press('Delete')
        await page.getByLabel('Phone').press('Delete')
        await page.getByLabel('Phone').pressSequentially('7')
        await reminders.click()
        await save.click()
        await expect(page.getByText('Changes saved')).toBeVisible()
        await expect(save).toBeDisabled()

        await page.reload()
        await expect(page.getByLabel('Phone')).toHaveValue('(719) 555-0123')
        await expect(reminders).toBeChecked({ checked: !before })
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

    test('says which session played matches are from', async ({ page, request }) => {
        const [session] = await apiGet<Session[]>(request, demoPlayer(), '/sessions/')

        await page.goto('/profile/matches?tab=played')
        await expect(page.getByRole('heading', { name: session.name })).toBeVisible()
    })

    test('opens a played match for its games and receipt', async ({ page }) => {
        await page.goto('/profile/matches?tab=played')
        await page.getByRole('button', { name: /(Won|Lost)$/ }).first().click()
        await expect(page.getByText(/^Your rating went from \d+ to \d+$/)).toBeVisible()
        await page.getByRole('button', { name: 'See Receipt' }).click()
        await expect(page.getByRole('dialog', { name: 'Dues Receipt' })).toBeVisible()
    })

    test('opens a chat from the inbox, and goes back to it', async ({ page }) => {
        await page.goto('/messages')
        await page.getByRole('button', { name: /new|Say hi|Week \d+/ }).first().click()
        const chat = page.getByRole('dialog')

        await expect(chat.getByRole('log')).toBeVisible()
        await expect(page).toHaveURL(/match=\d+/)
        await chat.getByRole('button', { name: 'Back' }).click()
        await expect(chat).toBeHidden()
        await expect(page.getByRole('heading', { name: 'Chats' })).toBeVisible()
    })

    test('lists closed chats last, and opens them to read', async ({ page, request }) => {
        const player = demoPlayer()
        const matches = await apiGet<Match[]>(
            request,
            player,
            `/matches/?player_id=${player.player_id}&completed=true`,
        )
        const played = matches.find((m) => !m.is_bye)!

        // Nobody has written in a chat that's closed in the demo data
        await page.route('**/match-messages/', async (route) => {
            const response = await route.fetch()
            const closed: MatchChatSummary = {
                match_id: played.match_id,
                scheduled_date: played.scheduled_date,
                opponent_name: 'Closed Opponent',
                last_message: 'Good games',
                last_message_at: `${played.scheduled_date}Z`,
                unread_count: 0,
            }

            await route.fulfill({ response, json: [closed, ...(await response.json())] })
        })
        await page.goto('/messages')

        const chats = page.getByRole('button', { name: /Week \d+/ })

        await expect(chats.first()).not.toContainText('Closed')
        await expect(chats.last()).toContainText('Closed Opponent')
        await expect(chats.last()).toContainText('· Closed')
        await chats.last().click()
        await expect(page.getByText('This chat closed at the end of the match week.')).toBeVisible()
        await expect(page.getByRole('textbox', { name: 'Message' })).toBeHidden()
    })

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

        // Too short for all the messages
        await page.setViewportSize({ width: 390, height: 480 })
        await page.goto('/profile/matches')
        const opponent = open!.players.find((p) => p.player_id !== player.player_id)!
        const row = page
            .getByRole('listitem')
            .filter({ hasText: opponent.name })
            .filter({ hasText: formatWeekRange(match.scheduled_date) })

        await row.getByRole('button', { name: /^Message/ }).click()
        const dialog = page.getByRole('dialog')
        const text = `See you at 7? (${Date.now()})`

        await dialog.getByRole('textbox', { name: 'Message' }).fill(text)
        await dialog.getByRole('button', { name: 'Send' }).click()
        await expect(dialog.getByText(text)).toBeVisible()
        await expect(dialog.getByRole('textbox', { name: 'Message' })).toHaveValue('')
        // It opens at the newest message, but the notice doesn't scroll away with the old ones
        expect(await dialog.getByRole('log').evaluate((log) => log.scrollTop)).toBeGreaterThan(0)
        await expect(dialog.getByText('League admins can also read this chat.')).toBeInViewport({
            ratio: 1,
        })

        // Links to other sites come with a warning
        const url = `https://pool-hall.example/tables?t=${Date.now()}`

        await dialog.getByRole('textbox', { name: 'Message' }).fill(`Here? ${url}`)
        await dialog.getByRole('button', { name: 'Send' }).click()
        await dialog.getByRole('button', { name: url }).click()
        const warning = page.getByRole('dialog', { name: 'Open an external site?' })

        await expect(warning).toContainText('This link goes to pool-hall.example')
        await expect(warning.getByRole('link', { name: 'Open Site' })).toHaveAttribute('href', url)
        await warning.getByRole('button', { name: 'Cancel' }).click()
        await expect(warning).toBeHidden()
        await expect(dialog.getByRole('button', { name: url })).toBeVisible()
    })
})

test('a player on a desktop reads a chat next to the inbox', async ({ page }) => {
    await signIn(page, demoPlayer())
    await page.goto('/messages')
    await expect(page.getByText('Pick a chat to read it.')).toBeVisible()
    await page.getByRole('button', { name: /new|Say hi|Week \d+/ }).first().click()

    await expect(page.getByRole('region', { name: 'Chat' }).getByRole('log')).toBeVisible()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.locator('main [aria-current]')).toHaveCount(1)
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
        ['/messages', 'Messages'],
    ]) {
        test(`shows ${path}`, async ({ page }) => {
            await page.goto(path)
            await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
        })
    }

    test('keeps the match filters in place while picking dates', async ({ page }) => {
        await page.goto('/matches')
        const player = page.getByRole('combobox', { name: 'Player' })
        const before = await player.boundingBox()

        await page.getByRole('textbox', { name: 'Dates' }).click()
        await expect(page.locator('.react-datepicker')).toBeVisible()
        expect(await player.boundingBox()).toEqual(before)
    })

    test("prints a match's score sheet", async ({ page, request }) => {
        const [match] = await apiGet<Match[]>(
            request,
            admin(),
            `/matches/?player_id=${demoPlayer().player_id}&completed=false`,
        )

        await page.goto(`/matches/print?match_id=${match.match_id}`)
        await expect(page.getByText(/1 score sheet ready/)).toBeVisible()
    })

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

    test('saves a division after a refused name is corrected', async ({
        page,
        pageErrors,
        request,
    }) => {
        const [players, divisions] = await Promise.all([
            apiGet<Player[]>(request, admin(), '/players/'),
            apiGet<Division[]>(request, admin(), '/divisions/'),
        ])
        const { player_id: id, last_name: lastName } = players[0]
        const own = () => apiGet<Division[]>(request, admin(), `/players/${id}/divisions/`)
        const before = (await own()).map((d) => d.division_id)
        const division = divisions.find((d) => !before.includes(d.division_id))!
        const chip = page.locator('.MuiChip-root').filter({ hasText: division.name })
        const save = page.getByRole('button', { name: 'Save' })
        const edit = page.getByRole('button', { name: 'Edit player' })

        await page.goto(`/players/${id}`)
        await edit.click()
        await page.getByLabel('Last Name').fill('St.John')
        await page.getByRole('button', { name: 'Add to a division' }).click()
        await page.locator('main').getByRole('combobox').click()
        await page.getByRole('option', { name: division.name, exact: true }).click()
        await save.click()
        await expect(page.getByText(/Names can't include web addresses/)).toBeVisible()
        await expect(chip).toHaveCount(1)
        expect(await own()).toHaveLength(before.length)
        // The browser logs the refusal
        expect(pageErrors.splice(0)).toEqual([expect.stringContaining('400')])

        await page.getByLabel('Last Name').fill(lastName)
        await save.click()
        await expect(edit).toBeVisible()
        await expect(chip).toHaveCount(1)
        expect(await own()).toHaveLength(before.length + 1)

        // Back to how it was, for the other tests
        await edit.click()
        await chip.locator('svg').click()
        await save.click()
        await expect(edit).toBeVisible()
        await expect(chip).toHaveCount(0)
        expect(await own()).toHaveLength(before.length)
    })

    test('sends nothing for division changes that were taken back', async ({ page, request }) => {
        const [players, divisions] = await Promise.all([
            apiGet<Player[]>(request, admin(), '/players/'),
            apiGet<Division[]>(request, admin(), '/divisions/'),
        ])
        const id = players[0].player_id
        const own = await apiGet<Division[]>(request, admin(), `/players/${id}/divisions/`)
        const other = divisions.find((d) => !own.some((o) => o.division_id === d.division_id))!
        const chip = (name: string) => page.locator('.MuiChip-root').filter({ hasText: name })
        const add = async (name: string) => {
            await page.getByRole('button', { name: 'Add to a division' }).click()
            await page.locator('main').getByRole('combobox').click()
            await page.getByRole('option', { name, exact: true }).click()
        }
        const changes: string[] = []

        page.on('request', (r) => {
            if (/\/divisions\/.*\/players\//.test(r.url()) && /POST|DELETE/.test(r.method())) {
                changes.push(`${r.method()} ${r.url()}`)
            }
        })
        await page.goto(`/players/${id}`)
        await page.getByRole('button', { name: 'Edit player' }).click()
        await add(other.name)
        await chip(other.name).locator('svg').click()
        await expect(chip(other.name)).toHaveCount(0)
        await chip(own[0].name).locator('svg').click()
        await expect(chip(own[0].name)).toHaveCount(0)
        await add(own[0].name)
        await expect(chip(own[0].name)).toHaveCount(1)
        await page.getByRole('button', { name: 'Save' }).click()
        await expect(page.getByRole('button', { name: 'Edit player' })).toBeVisible()
        expect(changes).toEqual([])
    })

    test('renames a session, keeping the change on the other tab until it is saved', async ({
        page,
        request,
    }) => {
        const [{ session_id, name }] = await apiGet<Session[]>(request, admin(), '/sessions/')
        const save = page.getByRole('button', { name: 'Save Changes' })
        const schedule = page.getByRole('button', { name: 'Schedule Round Robin' })

        await page.goto(`/sessions/${session_id}`)
        await expect(save).toBeDisabled()
        await page.getByLabel('Name').fill(`${name} B`)
        await expect(schedule).toBeDisabled()
        await page.getByRole('tab', { name: 'Matches' }).click()
        await page.getByRole('tab', { name: 'Details' }).click()
        await save.click()
        await expect(page.getByRole('heading', { name: `${name} B`, level: 1 })).toBeVisible()
        await expect(save).toBeDisabled()
        await expect(schedule).toBeEnabled()

        await page.getByLabel('Name').fill(name)
        await save.click()
        await expect(page.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible()
    })

    test('previews a new schedule without saving it', async ({ page, request }) => {
        const sessions = await apiGet<Session[]>(request, admin(), '/sessions/')
        const { session_id } = sessions.find((s) => s.active)!
        const matches = () =>
            apiGet<Match[]>(request, admin(), `/matches/?session_id=${session_id}`)
        const before = await matches()

        await page.goto(`/sessions/${session_id}`)
        await page.getByRole('button', { name: 'Schedule Round Robin' }).click()
        // After every match that has a score
        await page.getByLabel('Start Date').fill('2030-01-07')
        await page.getByLabel('Weeks').fill('8')
        await page.getByRole('button', { name: 'Preview Schedule' }).click()

        const list = page.getByRole('region', { name: 'Matches by week' })

        await expect(list.getByRole('heading', { name: /^Week \d{3} Jan 7 – Jan 13$/ })).toBeVisible()
        await expect(list.getByRole('listitem').filter({ hasText: ' vs ' }).first()).toBeVisible()

        const first = await list.textContent()

        await page.getByRole('button', { name: 'Shuffle' }).click()
        await expect(list).not.toHaveText(first!)
        await page.getByRole('button', { name: 'Back' }).last().click()
        await expect(page.getByLabel('Start Date')).toHaveValue('2030-01-07')

        // Only one of the divisions
        const picker = page.getByRole('combobox', { name: 'Divisions' })
        const options = page.getByRole('option')

        await expect(picker).toHaveText('All divisions')
        await picker.click()
        await options.filter({ hasText: 'All Divisions' }).click()
        await options.last().click()
        await page.keyboard.press('Escape')
        await expect(options).toHaveCount(0)
        await page.getByRole('button', { name: 'Preview Schedule' }).click()
        await expect(list).toBeVisible()
        await expect(page.getByRole('combobox', { name: 'Division' })).toHaveCount(0)
        await page.getByRole('button', { name: 'Back' }).last().click()
        await page.getByRole('button', { name: 'Cancel' }).click()
        expect((await matches()).length).toBe(before.length)
    })

    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 700 }]) {
        test(`keeps the schedule button in view at ${viewport.width}px`, async ({ page, request }) => {
            const sessions = await apiGet<Session[]>(request, admin(), '/sessions/')
            const { session_id } = sessions.find((s) => s.active)!

            // Before anyone has paid
            await page.route('**/schedule-round-robin/preview/**', async (route) => {
                const response = await route.fetch()
                const unpaid = Array.from({ length: 12 }, (_, i) => ({
                    player_id: 9000 + i,
                    name: `New Player ${i + 1}`,
                    status: 'unpaid',
                }))

                await route.fulfill({ response, json: { ...(await response.json()), unpaid } })
            })
            await page.setViewportSize(viewport)
            await page.goto(`/sessions/${session_id}`)
            await page.getByRole('button', { name: 'Schedule Round Robin' }).click()
            await page.getByLabel('Start Date').fill('2030-01-07')
            await page.getByRole('button', { name: 'Preview Schedule' }).click()

            const dialog = page.getByRole('dialog')

            await expect(dialog.getByText("12 players haven't paid to join")).toBeVisible()
            await expect(
                dialog.getByRole('button', { name: /^Schedule \d+ Matches$/ }),
            ).toBeInViewport({ ratio: 1 })
            await expect(dialog.getByRole('button', { name: 'Shuffle' })).toBeInViewport({ ratio: 1 })
            // What's behind the buttons can still be scrolled to
            await dialog.getByRole('combobox', { name: 'Division' }).click({ trial: true })
        })
    }

    test("exits viewing as a player from any of the player's pages", async ({ page }) => {
        const id = demoPlayer().player_id

        for (const link of ['See all played matches', null]) {
            await page.goto(`/players/${id}`)
            await page.getByRole('link', { name: 'View as Player' }).click()
            await expect(page.getByText(/^Viewing as/)).toBeVisible()

            if (link) {
                await page.getByRole('link', { name: link }).click()
                await expect(page).toHaveURL(/\/profile\/matches/)
            }

            await page.getByRole('link', { name: 'Exit' }).click()
            await expect(page).toHaveURL(new RegExp(`/players/${id}$`))
            await expect(page.getByText(/^Viewing as/)).toBeHidden()

            // Not back to viewing as the player
            await page.getByRole('button', { name: 'Back to Players' }).click()
            await expect(page).toHaveURL(/\/players$/)
        }
    })

    test('has nothing left to save after the divisions are ticked in another order', async ({
        page,
        request,
    }) => {
        const [sessions, divisions] = await Promise.all([
            apiGet<Session[]>(request, admin(), '/sessions/'),
            apiGet<Division[]>(request, admin(), '/divisions/'),
        ])
        const session = sessions.find((s) => s.active && s.division_ids.length > 1)!
        const first = divisions.find((d) => d.division_id === session.division_ids[0])!
        const save = page.getByRole('button', { name: 'Save Changes' })

        await page.goto(`/sessions/${session.session_id}`)
        // Ends up last, and the API sends them back in order
        await page.getByRole('checkbox', { name: first.name }).uncheck()
        await page.getByRole('checkbox', { name: first.name }).check()
        await save.click()
        await expect(page.getByText('Session updated')).toBeVisible()
        await expect(save).toBeDisabled()
        await expect(page.getByRole('button', { name: 'Schedule Round Robin' })).toBeEnabled()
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

test.describe('admin settling a dispute', () => {
    test.beforeEach(({ page }) => signIn(page, admin()))

    test("uses one player's score and gives the other a strike", async ({ page, request }) => {
        const [matches, players] = await Promise.all([
            apiGet<Match[]>(request, admin(), '/matches/?start_date=2000-01-01&completed=false'),
            apiGet<Player[]>(request, admin(), '/players/'),
        ])
        const match = matches.find((m) => m.score_status === 'disputed')

        if (!match) {
            throw new Error('The seed data has no disputed match')
        }

        const [p1, p2] = [match.player1_id, match.player2_id].map(
            (id) => players.find((p) => p.player_id === id)!,
        )

        await page.goto('/dashboard')
        const names = [p1, p2].map((p) => `${p.first_name} ${p.last_name}`).join(' vs ')
        const item = page.getByRole('article', { name: names })

        await expect(item.getByText('Players disagree')).toBeVisible()
        // The case only lists the games they disagree on, under a row of headings
        await expect(item.getByRole('row')).toHaveCount(3)
        await item.getByRole('button', { name: 'Settle Score' }).click()

        const dialog = page.getByRole('dialog', { name: names })

        await expect(dialog.getByText('differs')).toHaveCount(2)
        await expect(dialog.getByText(/1 dispute · 0 fixed mismatches/).first()).toBeVisible()
        await dialog.getByRole('radio', { name: `Use ${p1.first_name}'s score` }).check()
        await dialog.getByRole('checkbox', { name: `Give ${p2.first_name} a strike` }).check()
        await dialog.getByRole('button', { name: 'Settle' }).click()
        await expect(page.getByText('Score settled')).toBeVisible()
        await expect(dialog).toBeHidden()

        await page.goto(`/players/${p2.player_id}`)
        const record = page.locator('.MuiCard-root').filter({ hasText: 'Disputes and Strikes' })

        await expect(
            record.getByText(/1 dispute · 0 fixed mismatches · 1 active strike/),
        ).toBeVisible()
        await expect(record.getByText(`Score dispute in match #${match.match_id}`)).toBeVisible()
        await record.getByRole('button', { name: 'Remove' }).click()
        await expect(record.getByText('Removed')).toBeVisible()
        await expect(record.getByText(/0 active strikes/)).toBeVisible()
    })
})

test.describe('admin settling a match with a removed player', () => {
    test('lists it on the dashboard by name', async ({ page, request }) => {
        await signIn(page, admin())
        const [matches, players] = await Promise.all([
            apiGet<Match[]>(request, admin(), '/matches/?start_date=2000-01-01&completed=false'),
            apiGet<Player[]>(request, admin(), '/players/'),
        ])
        const mine = demoPlayer().player_id
        const match = matches.find(
            (m) =>
                m.score_status === 'confirmed' && m.player1_id !== mine && m.player2_id !== mine,
        )

        if (!match) {
            throw new Error('The seed data has no match waiting for dues')
        }

        const [left, opponent] = [match.player1_id, match.player2_id].map(
            (id) => players.find((p) => p.player_id === id)!,
        )

        await page.goto(`/players/${left.player_id}`)
        await page.getByRole('button', { name: 'Delete player' }).click()
        await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
        await expect(page).toHaveURL(/\/players$/)

        await page.goto('/dashboard')
        const item = page
            .getByRole('article', {
                name: [left, opponent].map((p) => `${p.first_name} ${p.last_name}`).join(' vs '),
            })
            .filter({ hasText: 'Player removed' })
            .first()

        await item.getByRole('button', { name: 'Finish Match' }).click()
        await expect(item.getByRole('button', { name: 'Add Game' })).toBeVisible()
    })
})

test.describe('admin on a phone', () => {
    test.use(PHONE)
    test.beforeEach(({ page }) => signIn(page, admin()))

    test('jumps to a division in the standings without hiding it under the division chips', async ({
        page,
    }) => {
        await page.goto('/standings')
        const chips = page.locator('.MuiChip-clickable')

        await expect(chips.nth(1)).toBeVisible()
        const label = (await chips.last().textContent())!

        await chips.last().click()

        const heading = page.getByRole('heading', { name: label, exact: true })

        await expect.poll(async () => (await heading.boundingBox())?.y ?? -1).toBeGreaterThan(0)
        // Wait for the smooth scroll to stop
        let last = -1

        await expect
            .poll(async () => {
                const y = await page.evaluate(() => window.scrollY)
                const settled = y === last

                last = y

                return settled
            })
            .toBe(true)
        const nav = await chips.last().locator('..').boundingBox()
        const box = await heading.boundingBox()

        expect(box!.y).toBeGreaterThanOrEqual(nav!.y + nav!.height)
    })

    test('filters the matches, and opens one', async ({ page }) => {
        await page.goto('/matches')
        await page.getByRole('button', { name: 'Filters' }).click()
        const filters = page.getByRole('dialog', { name: 'Filters' })
        const dates = filters.getByRole('textbox', { name: 'Dates' })
        const before = await dates.inputValue()
        const calendar = page.locator('.react-datepicker')

        // The whole calendar has to fit, not just the part over the sheet
        await dates.click()
        await expect(calendar).toBeInViewport({ ratio: 1 })
        await calendar.getByRole('button', { name: 'Next Month' }).click()
        await calendar.locator('.react-datepicker__day--010').first().click()
        await calendar.locator('.react-datepicker__day--020').first().click()
        await expect(calendar).toBeHidden()
        await expect(dates).toHaveValue(/ 10, \d+ - .* 20, /)

        // Tapping next to it closes it, but not the filters
        await dates.click()
        await page.mouse.click(5, 5)
        await expect(calendar).toBeHidden()
        await expect(filters).toBeVisible()
        await page.reload()
        await page.getByRole('button', { name: 'Filters' }).click()
        await expect(dates).toHaveValue(before)

        await filters.getByRole('combobox', { name: 'Status' }).click()
        await page.getByRole('option', { name: 'Scheduled' }).click()
        await filters.getByRole('button', { name: /^Show \d+ Match/ }).click()
        await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeVisible()

        const match = page.getByRole('button', { name: / vs .*Scheduled/ }).first()

        await match.click()
        await expect(match).toHaveAttribute('aria-expanded', 'true')
        await expect(page.getByRole('link', { name: 'Print Score Sheet' })).toBeVisible()
        await expect(page.getByRole('button', { name: 'Add Game' })).toBeVisible()
    })

    test('opens the pages without a tab from More', async ({ page }) => {
        await page.goto('/dashboard')
        await page.getByRole('button', { name: 'More' }).click()
        await page.getByRole('dialog').getByRole('link', { name: 'Sessions' }).click()
        await expect(page.getByRole('heading', { name: 'Sessions', exact: true })).toBeVisible()
        await expect(page.getByRole('dialog')).toBeHidden()
    })
})

test.describe('admin reviewing a match the rules voided', () => {
    test.beforeEach(({ page }) => signIn(page, admin()))

    test("restores one player's score and takes back the other's strike", async ({
        page,
        request,
    }) => {
        const [matches, players] = await Promise.all([
            apiGet<Match[]>(request, admin(), '/matches/?start_date=2000-01-01&completed=false'),
            apiGet<Player[]>(request, admin(), '/players/'),
        ])
        const match = matches.find((m) => m.dispute_outcome === 'voided')

        if (!match) {
            throw new Error('The seed data has no match voided by the rules')
        }

        const [p1, p2] = [match.player1_id, match.player2_id].map(
            (id) => players.find((p) => p.player_id === id)!,
        )

        await page.goto('/dashboard')
        const names = [p1, p2].map((p) => `${p.first_name} ${p.last_name}`).join(' vs ')

        await page
            .getByRole('article', { name: names })
            .getByRole('button', { name: 'Review' })
            .click()

        const dialog = page.getByRole('dialog', { name: names })

        await expect(dialog.getByText(/Voided by the rules/)).toBeVisible()
        await expect(dialog.getByText('Has a strike from this match')).toHaveCount(2)
        await dialog.getByRole('button', { name: `Remove ${p1.first_name}'s strike` }).click()
        await expect(page.getByText('Strike removed')).toBeVisible()
        await expect(dialog.getByText('Has a strike from this match')).toHaveCount(1)

        await dialog.getByRole('radio', { name: `Use ${p1.first_name}'s score` }).check()
        await dialog.getByRole('button', { name: 'Settle' }).click()
        await expect(page.getByText('Score settled')).toBeVisible()

        const settled = await apiGet<Match[]>(
            request,
            admin(),
            `/matches/?match_id=${match.match_id}`,
        )

        expect(settled[0].incompleted).toBe(false)
        expect(settled[0].score_status).toBe('confirmed')

        await page.goto(`/players/${p1.player_id}`)
        const record = page.locator('.MuiCard-root').filter({ hasText: 'Disputes and Strikes' })

        await expect(record.getByText('0 active strikes', { exact: false })).toBeVisible()
        await page.goto(`/players/${p2.player_id}`)
        await expect(record.getByText(/1 active strike\b/)).toBeVisible()
    })
})

test.describe('a no-show', () => {
    test.use(PHONE)

    test('is reported by a player, and the admin gives a strike and takes it back', async ({
        page,
        request,
    }) => {
        const matches = await apiGet<Match[]>(
            request,
            admin(),
            '/matches/?start_date=2000-01-01&completed=false',
        )
        // Not one the other tests need
        const others = [demoPlayer().player_id, newPlayer().player_id]
        const match = matches.find(
            (m) =>
                isUnplayed(m) &&
                isMatchWeek(m.scheduled_date) &&
                ![m.player1_id, m.player2_id].some((id) => others.includes(id)),
        )

        if (!match) {
            throw new Error('The seed data has no unplayed match this week')
        }

        const [reporter, absent] = [match.player1_id, match.player2_id!].map(userForPlayer)
        const absentFirst = absent.name!.split(' ')[0]

        await signIn(page, reporter)
        await page.goto('/profile')
        await page.getByRole('button', { name: 'Report a No-Show' }).click()
        await page.getByLabel('What happened? (Optional)').fill('No answer since Monday')
        await page.getByRole('button', { name: 'Send to Admin' }).click()
        await expect(
            page.getByText(`You told the admin that ${absentFirst} didn't answer`),
        ).toBeVisible()

        await signIn(page, admin())
        await page.goto('/dashboard')

        const names = `${reporter.name} vs ${absent.name}`
        const noShow = page.getByRole('article', { name: names })

        await expect(noShow).toContainText('No answer since Monday')
        await noShow.getByRole('button', { name: /^Decide/ }).click()

        const dialog = page.getByRole('dialog', { name: names })

        await dialog.getByRole('radio', { name: `${absentFirst} didn't answer or show up` }).check()
        await dialog.getByRole('button', { name: 'Save Decision' }).click()
        await expect(noShow).toHaveCount(0)

        await signIn(page, reporter)
        await page.goto('/profile')
        await expect(page.getByRole('heading', { name: 'You have a bye this week' })).toBeVisible()

        // It was a mistake, so the match comes back
        await signIn(page, admin())
        await page.goto(`/players/${absent.player_id}`)
        // The row with the strike's reason and its button
        await page
            .getByText(/^Missed the match with/)
            .locator('xpath=../..')
            .getByRole('button', { name: 'Remove' })
            .click()
        await expect(page.getByText('Strike removed')).toBeVisible()

        const restored = await apiGet<Match[]>(
            request,
            admin(),
            `/matches/?player_id=${absent.player_id}`,
        )

        expect(restored.find((m) => m.match_id === match.match_id)?.is_bye).toBe(false)
    })
})

test.describe('buying in', () => {
    test.use(PHONE)

    test('a new player pays to join, and the admin confirms it', async ({ page, request }) => {
        const sessions = await apiGet<Session[]>(request, admin(), '/sessions/')
        const { session_id, name } = sessions.find((s) => s.active)!
        const buyIns = await apiGet<PlayerBuyIn[]>(
            request,
            admin(),
            `/buy-ins/?session_id=${session_id}`,
        )
        const unpaid = buyIns.find((b) => b.status === 'unpaid')

        if (!unpaid) {
            throw new Error('The seed data has no player who still has to pay')
        }

        const { player_id, player_name } = unpaid

        // The admin can leave them out of a new schedule
        await signIn(page, admin())
        await page.goto(`/sessions/${session_id}`)
        await page.getByRole('button', { name: 'Schedule Round Robin' }).click()
        await page.getByLabel('Start Date').fill('2030-01-07')
        await page.getByRole('button', { name: 'Preview Schedule' }).click()

        const list = page.getByRole('region', { name: 'Matches by week' })

        // Until then, this name also matches the "Divisions" picker
        await expect(list).toBeVisible()
        await page.getByRole('combobox', { name: 'Division' }).click()
        await page.getByRole('option').last().click()
        await expect(list.getByText(player_name).first()).toBeVisible()
        await page
            .getByRole('group', { name: "1 player hasn't paid to join" })
            .getByLabel(player_name)
            .uncheck()
        await expect(list.getByText(player_name)).toHaveCount(0)
        await page.getByRole('button', { name: 'Back' }).last().click()
        await page.getByRole('button', { name: 'Cancel' }).click()

        await signIn(page, userForPlayer(player_id))
        await page.goto('/account')
        await page.getByLabel('Cash App').fill('$e2e-player')
        await page.getByRole('button', { name: 'Save Changes' }).click()
        await expect(page.getByText('Changes saved')).toBeVisible()
        await page.goto('/profile')
        await page
            .getByRole('region', { name: `Pay $20 to join ${name}` })
            .getByRole('button', { name: 'Pay $20' })
            .click()

        const dialog = page.getByRole('dialog', { name: 'Pay Your Buy-In' })

        await expect(dialog.getByRole('link', { name: 'Open Cash App' })).toHaveAttribute(
            'href',
            /\/20$/,
        )
        await dialog.getByRole('button', { name: "I've Paid via Cash App" }).click()
        await expect(dialog).toBeHidden()
        await expect(page.getByText(/You sent your \$20 buy-in by Cash App/)).toBeVisible()

        await signIn(page, admin())
        await page.goto('/dashboard')

        const row = page.getByRole('listitem').filter({ hasText: `Buy-in for ${name}` })

        await expect(row).toContainText(`${player_name} sent $20 by Cash App`)
        await expect(row).toContainText('From $e2e-player')
        await row.getByRole('button', { name: 'Confirm' }).click()
        await expect(row).toHaveCount(0)
        await page.goto(`/sessions/${session_id}?tab=buy-ins`)
        await expect(
            page.getByText(`${buyIns.length} of ${buyIns.length} new players have paid`),
        ).toBeVisible()

        // They have matches, so their home page is back to normal
        await signIn(page, userForPlayer(player_id))
        await page.goto('/profile')
        await expect(page.getByRole('region', { name: 'Your season' })).toBeVisible()
        await expect(page.getByText(/buy-in/)).toHaveCount(0)
    })
})

test.describe('buying in before there is a session', () => {
    test.use(PHONE)

    test('a player without a division pays, and the admin sees who is in', async ({ page }) => {
        // The admin can let them in without paying, and take that back
        await signIn(page, admin())
        await page.goto('/players?tab=buy-ins')
        await page.getByRole('button', { name: "Waive Early Bird's buy-in" }).click()
        await page.getByRole('dialog').getByRole('button', { name: 'Waive' }).click()
        await expect(page.getByText('1 waived')).toBeVisible()

        await signIn(page, playerWithoutDivision())
        await page.goto('/profile')
        await expect(page.getByText(/Your buy-in is waived/)).toBeVisible()
        await expect(page.getByRole('button', { name: 'Pay $20' })).toHaveCount(0)

        await signIn(page, admin())
        await page.goto('/players?tab=buy-ins')
        await page.getByRole('button', { name: "Undo waiving Early Bird's buy-in" }).click()
        await expect(page.getByText('0 of 1 new player has paid')).toBeVisible()

        await signIn(page, playerWithoutDivision())
        await page.goto('/profile')
        await page
            .getByRole('region', { name: 'Pay $20 to join CSOPL' })
            .getByRole('button', { name: 'Pay $20' })
            .click()
        await page.getByRole('tab', { name: 'Venmo' }).click()
        await page.getByRole('button', { name: "I've Paid via Venmo" }).click()
        await expect(page.getByText(/You sent your \$20 buy-in by Venmo/)).toBeVisible()

        await signIn(page, admin())
        await page.goto('/dashboard')
        await expect(
            page.getByRole('listitem').filter({ hasText: 'Buy-in for their first session' }),
        ).toContainText('Early Bird sent $20 by Venmo')
        await page.goto('/players')
        await page.getByRole('tab', { name: 'Buy-Ins' }).click()
        await expect(page.getByText('0 of 1 new player has paid')).toBeVisible()
        await expect(page.getByText('Sent $20 by Venmo from @early-bird')).toBeVisible()
        await page.getByRole('button', { name: 'Confirm $20 from Early Bird' }).click()
        await expect(page.getByText('1 of 1 new player has paid')).toBeVisible()

        await signIn(page, playerWithoutDivision())
        await page.goto('/profile')
        await expect(page.getByText(/Your \$20 buy-in is paid/)).toBeVisible()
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
        await expect(page.getByRole('region', { name: 'Your season' })).toBeVisible()
        await expect(rules).toBeHidden()
    })
})
