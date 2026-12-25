import { jest } from '@jest/globals'
import { MemoryRouter } from 'react-router'

import type { Game, Match, Payment } from '~/lib'

import type { PlayerMatchData } from '../use-player-matches'

jest.unstable_mockModule('~/lib/react-query', () => ({
    useMatchScoreSubmission: () => ({ data: undefined }),
}))

// Imported after the mocks, so they get the mocked hooks
const { createMatch, createPayment, renderWithProviders, screen, userEvent } =
    await import('~/test')
const { PlayerMatchRow } = await import('../player-match-row')

const openPayment = jest.fn()
const openChat = jest.fn()

/** Noon on a day this many weeks from now, as the API writes it */
const inWeeks = (weeks: number) => {
    const date = new Date()

    date.setDate(date.getDate() + weeks * 7)

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T12:00:00`
}

const renderRow = (
    match: Partial<Match>,
    { games = [], payment }: { games?: Partial<Game>[]; payment?: Payment } = {},
) => {
    const data = {
        opponentOf: () => ({ first_name: 'Dana', last_name: 'Ruiz' }),
        nameOf: () => 'Dana Ruiz',
        weekOf: () => 'Week 5',
        gamesOf: () => games,
        paymentFor: () => payment,
        duesFor: () => 10,
        unreadOf: () => 0,
        openPayment,
        openChat,
    } as unknown as PlayerMatchData

    return renderWithProviders(
        <MemoryRouter>
            <PlayerMatchRow isOwn data={data} match={createMatch(match)} playerId={2} />
        </MemoryRouter>,
    )
}

beforeEach(() => {
    openPayment.mockReset()
    openChat.mockReset()
})

it("shows a later match's weight, the player's own first", () => {
    renderRow({ scheduled_date: inWeeks(3), player1_weight: 9, player2_weight: 7 })

    expect(screen.getByRole('listitem')).toHaveTextContent('Weight: you 7:them 9')
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it("opens this week's match to score", () => {
    renderRow({ match_id: 7, scheduled_date: inWeeks(0) })

    expect(screen.getByRole('link', { name: 'Start Scoring' })).toHaveAttribute('href', '/score/7')
    expect(screen.getByRole('button', { name: 'Message Dana' })).toBeInTheDocument()
})

it('asks for dues on an earlier match', async () => {
    renderRow({ scheduled_date: inWeeks(-2), score_status: 'confirmed' })
    await userEvent.click(screen.getByRole('button', { name: 'Pay $10 Dues' }))

    expect(openPayment).toHaveBeenCalled()
})

it("can't be scored once its week is over", () => {
    renderRow({ scheduled_date: inWeeks(-2) })

    expect(screen.getByText('Not played')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
})

it("opens each game from the player's side, with the receipt", async () => {
    renderRow(
        {
            scheduled_date: inWeeks(-2),
            completed: true,
            winner_id: 1,
            player1_weight: 9,
            player2_weight: 7,
            // From before an earlier match's scores were edited
            player2_rating: 590,
        },
        {
            games: [
                {
                    game_id: 2,
                    winner_id: 1,
                    balls_remaining: 8,
                    loser_rating: 592,
                    loser_rating_change: -20,
                },
                {
                    game_id: 1,
                    winner_id: 2,
                    balls_remaining: 4,
                    winner_rating: 580,
                    winner_rating_change: 12,
                },
            ],
            payment: createPayment({ status: 'confirmed' }),
        },
    )
    expect(screen.queryByText('Won 7 to 5')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Dana Ruiz/ }))

    expect(screen.getByText('Won 7 to 5')).toBeInTheDocument()
    expect(screen.getByText('Game 1').parentElement).toHaveTextContent('Won 7 to 5')
    // Fouls took them below zero
    expect(screen.getByText('Lost −1 to 9')).toBeInTheDocument()
    expect(screen.getByText('Your rating went from 580 to 572')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'See Receipt' }))
    expect(openPayment).toHaveBeenCalled()
})

it('says who won a forfeit, which has no games to open', () => {
    renderRow({ scheduled_date: inWeeks(-2), completed: true, winner_id: 2 })

    expect(screen.getByText('Won')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
