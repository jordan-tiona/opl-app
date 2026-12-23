import { jest } from '@jest/globals'
import { fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

import type { ScoreSubmissionResponse } from '~/lib'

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
const { createMatch, createPlayer, renderWithProviders, screen } = await import('~/test')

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

const renderPage = () =>
    renderWithProviders(
        <MemoryRouter>
            <ScoringPage match={match} me={me} opponent={opponent} />
        </MemoryRouter>,
    )

const addBalls = (name: string, count: number, game = 0) => {
    const button = screen.getAllByRole('button', { name: `One ball more for ${name}` })[game]

    for (let i = 0; i < count; i++) {
        fireEvent.click(button)
    }
}

const submit = () => screen.getByRole('button', { name: 'Submit Score' })

describe('ScoringPage', () => {
    beforeEach(() => {
        localStorage.clear()
        mutateAsync.mockReset()
        mutateAsync.mockResolvedValue({})
        submission = { my_submission: null, opponent_submitted: false, opponent_submission: null }
    })

    it('can only be submitted once someone wins the race', () => {
        renderPage()
        expect(submit()).toBeDisabled()

        fireEvent.click(screen.getByRole('button', { name: 'Add Game' }))
        addBalls('Sam Keller', 8)
        expect(screen.getByText(/Race to 2/).textContent).toMatch(/1\s*–\s*0/)
        expect(submit()).toBeDisabled()

        fireEvent.click(screen.getByRole('button', { name: 'Add Game' }))
        addBalls('Dana Ruiz', 7, 1)
        expect(submit()).toBeDisabled()

        fireEvent.click(screen.getByRole('button', { name: 'Add Game' }))
        addBalls('Sam Keller', 8, 2)
        addBalls('Dana Ruiz', 3, 2)
        expect(submit()).toBeEnabled()
    })

    it("stops at each player's weight", () => {
        renderPage()
        fireEvent.click(screen.getByRole('button', { name: 'Add Game' }))
        addBalls('Dana Ruiz', 7)

        expect(screen.getByRole('button', { name: 'One ball more for Dana Ruiz' })).toBeDisabled()
    })

    it('sends the winner and balls left for each game', async () => {
        renderPage()
        fireEvent.click(screen.getByRole('button', { name: 'Add Game' }))
        addBalls('Sam Keller', 8)
        addBalls('Dana Ruiz', 2)
        fireEvent.click(screen.getByRole('button', { name: 'Add Game' }))
        addBalls('Sam Keller', 8, 1)
        fireEvent.click(submit())

        expect(mutateAsync).toHaveBeenCalledWith({
            matchId: 5,
            games: [
                { winner_id: 10, loser_id: 20, balls_remaining: 5 },
                { winner_id: 10, loser_id: 20, balls_remaining: 7 },
            ],
        })
        expect(await screen.findByText('Score submitted')).toBeInTheDocument()
    })

    it('keeps a score being entered if the page is left', () => {
        const { unmount } = renderPage()

        fireEvent.click(screen.getByRole('button', { name: 'Add Game' }))
        addBalls('Sam Keller', 3)
        unmount()
        renderPage()

        expect(screen.getByText('Game 1')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'One ball less for Sam Keller' })).toBeEnabled()
    })

    it('waits for the opponent after submitting', () => {
        submission = {
            my_submission: {
                submission_id: 1,
                match_id: 5,
                submitted_by_player_id: 10,
                games_json: JSON.stringify([{ winner_id: 10, loser_id: 20, balls_remaining: 4 }]),
                submitted_at: '2026-12-16T03:00:00',
                needs_review_since: null,
                status: 'pending',
            },
            opponent_submitted: false,
            opponent_submission: null,
        }
        renderPage()

        expect(screen.getByText(/waiting for Dana Ruiz/)).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Submit Score' })).not.toBeInTheDocument()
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
