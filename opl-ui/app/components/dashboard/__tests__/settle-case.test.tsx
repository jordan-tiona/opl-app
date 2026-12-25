import { jest } from '@jest/globals'

import type { MatchScoreSubmission } from '~/lib'

let submissions: MatchScoreSubmission[]

jest.unstable_mockModule('~/components/matches', () => ({
    DisputeDialog: () => null,
    GameRecorder: () => null,
    MatchChatButton: () => null,
    PaymentStatus: () => null,
    EnteredGame,
    getEntries,
    ScoreComparison,
}))
jest.unstable_mockModule('~/lib/react-query', () => ({
    useMatchSubmissions: () => ({ data: submissions }),
}))

const { EnteredGame, getEntries, ScoreComparison } = await import(
    '~/components/matches/score-comparison'
)
// Imported after the mocks, so they get the mocked hooks
const { SettleCase } = await import('../settle-case')
const { createMatch, createPlayer, renderWithProviders, screen, within } = await import('~/test')

const alice = createPlayer({ player_id: 1, first_name: 'Alice', last_name: 'Ames' })
const bob = createPlayer({ player_id: 2, first_name: 'Bob', last_name: 'Burns', deleted: true })

const sent = (
    by: number,
    status: MatchScoreSubmission['status'],
    games: [winner: number, ballsLeft: number][],
): MatchScoreSubmission => ({
    submission_id: 10 + by,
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
    needs_review_since: null,
    status,
})

const renderCase = (score_status: 'confirmed' | 'disputed') =>
    renderWithProviders(
        <SettleCase
            match={createMatch({ match_id: 7, score_status })}
            player1={alice}
            player2={bob}
        />,
    )

describe('SettleCase', () => {
    it('shows only the score that was used, once one is confirmed', () => {
        submissions = [
            sent(1, 'rejected', [[1, 2], [1, 3]]),
            sent(2, 'confirmed', [[1, 2], [2, 4]]),
        ]
        renderCase('confirmed')

        expect(
            screen.getByText('The score is confirmed, but Bob left before the dues were.'),
        ).toBeInTheDocument()
        expect(screen.queryByText(/They disagree/)).not.toBeInTheDocument()
        expect(screen.queryByRole('table')).not.toBeInTheDocument()

        const games = within(screen.getByRole('list', { name: 'Confirmed score' }))

        expect(games.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
            'Alice 8 to 6',
            'Bob 8 to 4',
        ])
    })

    it('compares the scores while they are still disputed', () => {
        submissions = [
            sent(1, 'disputed', [[1, 2], [1, 3]]),
            sent(2, 'disputed', [[1, 2], [2, 4]]),
        ]
        renderCase('disputed')

        expect(screen.getByText('They disagree on who won 1 game.')).toBeInTheDocument()
        expect(screen.getByRole('table')).toBeInTheDocument()
        expect(screen.queryByRole('list')).not.toBeInTheDocument()
    })
})
