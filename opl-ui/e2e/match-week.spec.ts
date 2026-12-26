import type { Page } from '@playwright/test'

import type { Match, Player } from '../app/lib'
// Straight from the file: the ~/lib index also loads the browser-only modules
import { formatMatchWeek, isMatchWeek } from '../app/lib/utils'

import {
    admin,
    apiGet,
    demoPlayer,
    type E2EUser,
    expect,
    signIn,
    test,
    userForPlayer,
} from './helpers'

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }

// One match from start to finish: one player sends the score, the other accepts it, both pay,
// and the admin confirms the payments. Each step needs the one before it.
test.describe.configure({ mode: 'serial' })
test.use(PHONE)

let match: Match
let player: E2EUser
let opponent: E2EUser
let playerName: string
let opponentName: string

test.beforeAll(async ({ request }) => {
    player = demoPlayer()
    const matches = await apiGet<Match[]>(
        request,
        player,
        `/matches/?player_id=${player.player_id}`,
    )
    const found = matches.find(
        (m) => !m.is_bye && !m.completed && !m.score_status && isMatchWeek(m.scheduled_date),
    )

    if (!found) {
        throw new Error('The seed data has no unscored match this week for the demo player')
    }

    match = found
    const opponentId = match.player1_id === player.player_id ? match.player2_id! : match.player1_id
    const players = await apiGet<Player[]>(request, player, '/players/')
    const nameOf = (id: number) => {
        const p = players.find((x) => x.player_id === id)!

        return `${p.first_name} ${p.last_name}`
    }

    opponent = userForPlayer(opponentId)
    playerName = nameOf(player.player_id!)
    opponentName = nameOf(opponentId)
})

/** Enters a score where `winner`, "you" or the opponent's first name, takes every game, and sends it. */
const enterScore = async (page: Page, winner: string) => {
    await page.goto(`/score/${match.match_id}`)
    const more = page.getByRole('button', { name: `One ball more for ${winner}`, exact: true })
    const next = page.getByRole('button', { name: /^(Start Game \d|Check and Send)$/ })
    const send = page.getByRole('button', { name: 'Send Score' })

    await page
        .getByRole('dialog', { name: 'Who won the lag?' })
        .getByRole('button', { name: 'You' })
        .click()
    await expect(page.getByRole('img', { name: 'You break this game' })).toBeVisible()

    for (let game = 0; game < 10 && !(await send.isVisible()); game++) {
        while (!(await next.isVisible())) {
            await more.click()
        }

        await next.click()
        await expect(next).toBeHidden()
    }

    await send.click()
}

const payDues = async (page: Page, against: string) => {
    await page.goto('/profile')
    await page
        .getByRole('region', { name: `vs ${against}` })
        .getByRole('button', { name: /^Pay \$\d+ Dues$/ })
        .click()
    const dialog = page.getByRole('dialog', { name: 'Pay Dues' })

    await expect(dialog.getByText(formatMatchWeek(match.scheduled_date))).toBeVisible()
    await dialog.getByRole('button', { name: "I've Paid via Cash App" }).click()
    // Their first time paying with it
    await page.getByRole('textbox', { name: 'Cash App Name' }).fill('$e2e-player')
    await page.getByRole('button', { name: 'Save and Send' }).click()
    await expect(dialog.getByText(/You reported paying with/)).toBeVisible()
}

test('one player sends the score and waits', async ({ page }) => {
    await signIn(page, player)
    await enterScore(page, 'you')
    await expect(
        page.getByText(`Score sent. Waiting for ${opponentName} to accept it.`),
    ).toBeVisible()

    await page.goto('/profile')
    const card = page.getByRole('region', { name: `vs ${opponentName}` })

    await expect(
        card.getByText(`Score sent. Waiting for ${opponentName.split(' ')[0]} to accept it.`),
    ).toBeVisible()
    await expect(card.getByText('games won')).toHaveCount(2)
})

test('the opponent checks the score and accepts it, which confirms it', async ({ page }) => {
    const firstName = playerName.split(' ')[0]

    await signIn(page, opponent)
    await page.goto('/profile')
    const card = page.getByRole('region', { name: `vs ${playerName}` })

    await expect(card.getByText(`${firstName} sent a score for you to accept.`)).toBeVisible()
    await card.getByRole('link', { name: 'Check the Score' }).click()
    await expect(page.getByRole('heading', { name: `Check ${firstName}'s score` })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: `${firstName} won` })).toHaveCount(3)
    await page.getByRole('button', { name: 'Accept Score' }).click()
    await expect(page.getByText('Score confirmed. Your home page shows if you still owe dues for it.')).toBeVisible()
})

test('both players report their dues', async ({ page }) => {
    await signIn(page, player)
    await payDues(page, opponentName)
    await signIn(page, opponent)
    await payDues(page, playerName)
})

test('the admin confirms both payments, which completes the match', async ({ page, request }) => {
    await signIn(page, admin())
    await page.goto('/dashboard')

    for (const [name, against] of [
        [playerName, opponentName],
        [opponentName, playerName],
    ]) {
        const row = page
            .getByRole('listitem')
            .filter({ hasText: `${name} sent` })
            .filter({ hasText: `vs ${against}` })

        await expect(row).toContainText('From $e2e-player')
        await row.getByRole('button', { name: 'Confirm' }).click()
        await expect(row).toHaveCount(0)
    }

    const [done] = await apiGet<Match[]>(request, admin(), `/matches/?match_id=${match.match_id}`)

    expect(done).toMatchObject({ completed: true, winner_id: player.player_id })
})
