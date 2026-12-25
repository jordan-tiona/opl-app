import { jest } from '@jest/globals'

import type { DisputeResolution, PlayerRecord } from '~/lib'

const resolve = jest.fn(async (_id: number, _r: DisputeResolution) => ({}))
const remove = jest.fn(async (id: number) => ({ strike_id: id, player_id: 1 }))
const strike = {
    strike_id: 31,
    player_id: 1,
    match_id: 7,
    reason: 'Disagreed on who won a game in match #7',
    given_at: '2026-12-20T12:00:00',
    given_by_user_id: null,
    removed_at: null,
    expires_at: '2027-06-21T12:00:00',
    active: true,
}
const record = (player_id: number, fields: Partial<PlayerRecord> = {}): PlayerRecord => ({
    player_id,
    mismatches: 0,
    disputes: 0,
    strikes: [],
    ...fields,
})

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: false }))
// Loaded with ~/components/matches for the schedule dialog. Jest can't read its build.
jest.unstable_mockModule('react-datepicker', () => ({ default: () => null }))
jest.unstable_mockModule('~/lib/api', () => ({
    api: {
        players: {
            record: async (id: number) =>
                id === 1 ? record(1, { disputes: 2, strikes: [strike] }) : record(2),
        },
        scoreSubmissions: { resolve },
        strikes: { remove },
    },
}))

const { DisputeDialog } = await import('~/components/matches')
const { createMatch, createPlayer, renderWithProviders, screen, userEvent, waitFor } =
    await import('~/test')

const alice = createPlayer({ player_id: 1, first_name: 'Alice', last_name: 'Ames' })
const bob = createPlayer({ player_id: 2, first_name: 'Bob', last_name: 'Burns' })
const submission = (id: number, by: number, games: [number, number][]) => ({
    submission_id: id,
    match_id: 7,
    submitted_by_player_id: by,
    games_json: JSON.stringify(
        games.map(([winner_id, balls_remaining]) => ({
            winner_id,
            loser_id: 3 - winner_id,
            balls_remaining,
        })),
    ),
    submitted_at: '2026-12-15T12:00:00',
    needs_review_since: '2026-12-15T12:00:00',
    status: 'disputed' as const,
})

const renderDialog = (match = createMatch({ match_id: 7, score_status: 'disputed' })) =>
    renderWithProviders(
        <DisputeDialog
            match={match}
            player1={alice}
            player2={bob}
            submissions={[
                submission(11, 1, [
                    [1, 2],
                    [1, 3],
                    [2, 4],
                    [1, 1],
                ]),
                submission(12, 2, [
                    [1, 2],
                    [1, 3],
                    [2, 4],
                    [2, 1],
                ]),
            ]}
            weights={[8, 8]}
            onClose={jest.fn()}
        />,
    )

describe('DisputeDialog', () => {
    beforeEach(() => resolve.mockClear())

    it("shows both scores and each player's record", async () => {
        renderDialog()
        expect(await screen.findByText(/2 disputes · 0 fixed mismatches/)).toBeInTheDocument()
        expect(screen.getByText(/0 disputes · 0 fixed mismatches/)).toBeInTheDocument()
        expect(screen.getAllByText('differs')).toHaveLength(1)
        expect(screen.getByRole('row', { name: '4 differs Alice 8 to 7 Bob 8 to 7' })).toBeVisible()
        // Bob won this one, so his balls come first
        expect(screen.getByRole('row', { name: '3 Bob 8 to 4 Bob 8 to 4' })).toBeVisible()
    })

    it("settles with one player's score and a strike", async () => {
        const user = userEvent.setup()

        renderDialog()
        const settle = screen.getByRole('button', { name: 'Settle' })

        expect(settle).toBeDisabled()

        await user.click(screen.getByRole('radio', { name: "Use Alice's score" }))
        await user.click(screen.getByRole('checkbox', { name: 'Give Bob a strike' }))
        await user.click(settle)
        await waitFor(() =>
            expect(resolve).toHaveBeenCalledWith(7, { submission_id: 11, strike_player_ids: [2] }),
        )
    })

    it('voids the match', async () => {
        const user = userEvent.setup()

        renderDialog()
        await user.click(screen.getByRole('radio', { name: /Void the match/ }))
        await user.click(screen.getByRole('button', { name: 'Settle' }))
        await waitFor(() =>
            expect(resolve).toHaveBeenCalledWith(7, { submission_id: null, strike_player_ids: [] }),
        )
    })

    it('lets the admin take back a strike from a match the rules voided', async () => {
        const user = userEvent.setup()

        renderDialog(
            createMatch({
                match_id: 7,
                incompleted: true,
                dispute_outcome: 'voided',
                disputed_at: '2026-12-20T12:00:00',
            }),
        )
        expect(await screen.findByText(/Voided by the rules/)).toBeInTheDocument()
        expect(screen.getByRole('radio', { name: /Keep it void/ })).toBeInTheDocument()
        expect(await screen.findAllByText('Has a strike from this match')).toHaveLength(1)

        await user.click(screen.getByRole('button', { name: "Remove Alice's strike" }))
        await waitFor(() => expect(remove).toHaveBeenCalledWith(31))
    })
})
