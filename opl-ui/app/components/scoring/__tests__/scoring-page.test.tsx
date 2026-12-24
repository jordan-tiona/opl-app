import { jest } from '@jest/globals'
import { fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

import type { MatchScoreSubmission, ScoreSubmissionResponse } from '~/lib'

const mutateAsync = jest.fn<(input: unknown) => Promise<unknown>>()
let submission: ScoreSubmissionResponse

jest.unstable_mockModule('~/lib/react-query', () => ({
    useMatchScoreSubmission: () => ({ data: submission, isLoading: false }),
    useSubmitMatchScore: () => ({ mutateAsync, isPending: false }),
    // The sidebar's, loaded with the layout
    useMatchChats: () => ({ data: [] }),
    useMessages: () => ({ data: [] }),
}))

// Imported after the mock, so they get the mocked hooks
const { ScoringPage } = await import('~/components/scoring')
const { createMatch, createPlayer, renderWithProviders, screen, waitFor } = await import('~/test')

// Their ratings are level now, but the match keeps the weights it started the week with
const me = createPlayer({ player_id: 10, first_name: 'Sam', last_name: 'Keller', rating: 600 })
const opponent = createPlayer({ player_id: 20, first_name: 'Dana', last_name: 'Ruiz', rating: 600 })
const match = createMatch({
    match_id: 5,
    player1_id: 10,
    player2_id: 20,
    player1_weight: 8,
    player2_weight: 7,
    race: 2,
})

const sent = (overrides: Partial<MatchScoreSubmission>): MatchScoreSubmission => ({
    submission_id: 1,
    match_id: 5,
    submitted_by_player_id: 10,
    games_json: JSON.stringify([
        { winner_id: 10, loser_id: 20, balls_remaining: 4 },
        { winner_id: 10, loser_id: 20, balls_remaining: 7 },
    ]),
    submitted_at: '2026-12-16T03:00:00',
    needs_review_since: null,
    status: 'pending',
    ...overrides,
})

const renderPage = () =>
    renderWithProviders(
        <MemoryRouter>
            <ScoringPage match={match} me={me} opponent={opponent} />
        </MemoryRouter>,
    )

const addBalls = (who: 'you' | 'Dana', count: number) => {
    for (let i = 0; i < count; i++) {
        fireEvent.click(screen.getByRole('button', { name: `One ball more for ${who}` }))
    }
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

/** Wins every game for the player, and stops at the page to check them */
const winMatch = (theirBalls: number[]) =>
    theirBalls.forEach((balls, i) => {
        addBalls('Dana', balls)
        addBalls('you', 8)
        click(i === theirBalls.length - 1 ? 'Check and Send' : `Start Game ${i + 2}`)
    })

describe('ScoringPage', () => {
    beforeEach(() => {
        localStorage.clear()
        mutateAsync.mockReset()
        mutateAsync.mockResolvedValue({})
        submission = { my_submission: null, opponent_submitted: false, opponent_submission: null }
    })

    it('sends the winner and balls left for each game', async () => {
        renderPage()
        winMatch([2, 0])
        expect(screen.getByRole('heading', { name: 'Check the games' })).toBeInTheDocument()
        click('Send Score')

        expect(mutateAsync).toHaveBeenCalledWith({
            matchId: 5,
            games: [
                { winner_id: 10, loser_id: 20, balls_remaining: 5 },
                { winner_id: 10, loser_id: 20, balls_remaining: 7 },
            ],
        })
        expect(await screen.findByText('Score sent')).toBeInTheDocument()
    })

    it("ends the game at each player's own weight", () => {
        renderPage()
        addBalls('Dana', 7)

        expect(screen.getByRole('dialog', { name: 'Dana wins game 1' })).toBeInTheDocument()
        click('Start Game 2')
        expect(screen.getByRole('heading', { name: 'Game 2' })).toBeInTheDocument()
        expect(screen.getByText('0 – 1')).toBeInTheDocument()
    })

    it('undoes a ball, also the one that won the game', async () => {
        renderPage()
        expect(screen.getByRole('button', { name: 'Undo last ball' })).toBeDisabled()
        addBalls('you', 8)
        click('Undo Last Ball')
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

        expect(screen.getByRole('region', { name: 'You' })).toHaveTextContent('7/ 8')
        click('Undo last ball')
        expect(screen.getByRole('region', { name: 'You' })).toHaveTextContent('6/ 8')
    })

    it('takes fouls below zero, down to three', () => {
        renderPage()
        for (let i = 0; i < 3; i++) {
            click('One ball less for Dana')
        }

        expect(screen.getByText('owes 3 balls')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'One ball less for Dana' })).toBeDisabled()
    })

    it('fixes a game before sending', () => {
        renderPage()
        winMatch([2, 0])
        click('Fix game 1')
        click('One ball more for Dana')
        click('Save')

        expect(screen.getByText('You 8 · Dana 3')).toBeInTheDocument()
        click('Send Score')
        expect(mutateAsync.mock.calls[0][0]).toMatchObject({
            games: [{ balls_remaining: 4 }, { balls_remaining: 7 }],
        })
    })

    it("won't save a fixed game that nobody won", () => {
        renderPage()
        winMatch([2, 0])
        click('Fix game 1')
        click('One ball less for you')

        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
        click('Cancel')
        expect(screen.getByText('You 8 · Dana 2')).toBeInTheDocument()
    })

    it('goes back to scoring when a game is removed', () => {
        renderPage()
        winMatch([2, 0])
        click('Fix game 2')
        click('Remove game 2')
        click('Remove Game')

        expect(screen.getByRole('heading', { name: 'Game 2' })).toBeInTheDocument()
        click('Games')
        expect(screen.getByText('You 8 · Dana 2')).toBeInTheDocument()
        expect(screen.queryByText('You 8 · Dana 0')).not.toBeInTheDocument()
    })

    it('keeps a score being entered if the page is left', () => {
        const { unmount } = renderPage()

        addBalls('you', 8)
        click('Start Game 2')
        addBalls('Dana', 3)
        unmount()
        renderPage()

        expect(screen.getByRole('heading', { name: 'Game 2' })).toBeInTheDocument()
        expect(screen.getByRole('region', { name: 'Dana' })).toHaveTextContent('3/ 7')
        expect(screen.getByText('1 – 0')).toBeInTheDocument()
    })

    it("can't be sent with a game that isn't finished, from before the scoreboard", () => {
        localStorage.setItem(
            'scoring-draft-5',
            JSON.stringify([
                { player1Score: 8, player2Score: 1 },
                { player1Score: 4, player2Score: 2 },
                { player1Score: 8, player2Score: 0 },
            ]),
        )
        renderPage()

        expect(screen.getByText('Not finished')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Send Score' })).toBeDisabled()
        click('Fix game 2')
        click('Remove game 2')
        click('Remove Game')
        expect(screen.getByRole('button', { name: 'Send Score' })).toBeEnabled()
    })

    it('says when the opponent has sent theirs, until the first ball', () => {
        submission.opponent_submitted = true
        renderPage()

        expect(screen.getByText('Dana sent a score. Now enter yours.')).toBeInTheDocument()
        addBalls('you', 1)
        expect(screen.queryByText('Dana sent a score. Now enter yours.')).not.toBeInTheDocument()
    })

    it('waits for the opponent after submitting', () => {
        submission.my_submission = sent({ status: 'pending' })
        renderPage()

        expect(screen.getByText(/Waiting for Dana Ruiz/)).toBeInTheDocument()
        expect(screen.getByRole('cell', { name: 'Won 8 to 3' })).toBeInTheDocument()
        click('Change My Score')
        expect(screen.getByText('You 8 · Dana 3')).toBeInTheDocument()
        click('Keep What I Sent')
        expect(screen.getByText(/Waiting for Dana Ruiz/)).toBeInTheDocument()
    })

    it("compares two scores that don't match, from the player's side", () => {
        submission.my_submission = sent({ status: 'needs_review' })
        submission.opponent_submission = sent({
            status: 'needs_review',
            games_json: JSON.stringify([
                { winner_id: 10, loser_id: 20, balls_remaining: 4 },
                { winner_id: 20, loser_id: 10, balls_remaining: 6 },
            ]),
        })
        renderPage()
        const [, same, different] = screen.getAllByRole('row')

        expect(same).toHaveTextContent('1Won 8 to 3Won 8 to 3')
        expect(different).toHaveTextContent('2Won 8 to 0Lost 2 to 7')
        expect(screen.getByRole('button', { name: 'Fix My Score' })).toBeInTheDocument()
    })

    it('points to dues once the score is confirmed', () => {
        renderWithProviders(
            <MemoryRouter>
                <ScoringPage
                    match={{ ...match, score_status: 'confirmed' }}
                    me={me}
                    opponent={opponent}
                />
            </MemoryRouter>,
        )

        expect(screen.getByText(/You can now pay your dues/)).toBeInTheDocument()
    })
})
