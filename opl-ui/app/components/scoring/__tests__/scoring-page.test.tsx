import { jest } from '@jest/globals'
import { fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

import type { Match, MatchScoreSubmission, ScoreSubmissionResponse } from '~/lib'

const mutateAsync = jest.fn<(input: unknown) => Promise<unknown>>()
const acceptAsync = jest.fn<(input: unknown) => Promise<unknown>>()
const refetch = jest.fn()
const refreshScore = jest.fn()
let isLoading: boolean
/** Undefined if it couldn't be loaded */
let submission: ScoreSubmissionResponse | undefined

jest.unstable_mockModule('~/lib/react-query', () => ({
    useMatchScoreSubmission: () => ({ data: submission, isLoading, refetch }),
    useRefreshScore: () => refreshScore,
    useSubmitMatchScore: () => ({ mutateAsync, isPending: false }),
    useAcceptScore: () => ({ mutateAsync: acceptAsync, isPending: false }),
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
    scheduled_date: new Date().toISOString(),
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

const page = (overrides: Partial<Match> = {}) => (
    <MemoryRouter>
        <ScoringPage match={{ ...match, ...overrides }} me={me} opponent={opponent} />
    </MemoryRouter>
)
const renderPage = (overrides?: Partial<Match>) => renderWithProviders(page(overrides))

/** Past the question of who won the lag */
const startScoring = () => {
    const rendered = renderPage()

    click('Skip')

    return rendered
}

/** Dana won 2–1 */
const receive = () => {
    submission = {
        my_submission: null,
        opponent_submitted: true,
        opponent_submission: sent({
            submission_id: 9,
            submitted_by_player_id: 20,
            games_json: JSON.stringify([
                { winner_id: 10, loser_id: 20, balls_remaining: 4 },
                { winner_id: 20, loser_id: 10, balls_remaining: 6 },
                { winner_id: 20, loser_id: 10, balls_remaining: 1 },
            ]),
        }),
    }
}

const addBalls = (who: 'you' | 'Dana', count: number) => {
    for (let i = 0; i < count; i++) {
        fireEvent.click(screen.getByRole('button', { name: `One ball more for ${who}` }))
    }
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

/** Whose card has the cue ball */
const breakMark = () => {
    const marks = screen.queryAllByRole('img', { name: /breaks? this game$/ })

    expect(marks.length).toBeLessThan(2)

    return marks[0]?.getAttribute('aria-label') ?? undefined
}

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
        refreshScore.mockReset()
        isLoading = false
        acceptAsync.mockReset()
        acceptAsync.mockResolvedValue({})
        submission = { my_submission: null, opponent_submitted: false, opponent_submission: null }
    })

    it('asks who won the lag, then marks whose break it is', () => {
        renderPage()
        expect(screen.getByRole('dialog', { name: 'Who won the lag?' })).toBeInTheDocument()
        click('Dana')
        expect(breakMark()).toBe('Dana breaks this game')
        addBalls('Dana', 7)
        expect(screen.getByText('You break next')).toBeInTheDocument()
        click('Start Game 2')
        expect(breakMark()).toBe('You break this game')
        addBalls('Dana', 7)
        // Nobody breaks after the match
        expect(screen.queryByText(/next$/)).not.toBeInTheDocument()
    })

    it('remembers who won the lag, which can be changed', () => {
        const { unmount } = renderPage()

        click('You')
        unmount()
        renderPage()
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        expect(breakMark()).toBe('You break this game')
        click('Games')
        click('Change Who Broke First')
        click('Dana')
        expect(breakMark()).toBe('Dana breaks this game')
    })

    it("doesn't have to know who won the lag", () => {
        startScoring()
        expect(breakMark()).toBeUndefined()
        addBalls('you', 8)
        expect(screen.queryByText(/next$/)).not.toBeInTheDocument()
        click('Start Game 2')
        click('Games')
        click('Set Who Broke First')
        click('You')
        expect(breakMark()).toBe('Dana breaks this game')
    })

    it('sends the winner and balls left for each game', async () => {
        startScoring()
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
        startScoring()
        addBalls('Dana', 7)

        expect(screen.getByRole('dialog', { name: 'Dana wins game 1' })).toBeInTheDocument()
        click('Start Game 2')
        expect(screen.getByRole('heading', { name: 'Game 2' })).toBeInTheDocument()
        expect(screen.getByText('0 – 1')).toBeInTheDocument()
    })

    it('undoes a ball, also the one that won the game', async () => {
        startScoring()
        expect(screen.getByRole('button', { name: 'Undo last ball' })).toBeDisabled()
        addBalls('you', 8)
        click('Undo Last Ball')
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

        expect(screen.getByRole('region', { name: 'You' })).toHaveTextContent('7/ 8')
        click('Undo last ball')
        expect(screen.getByRole('region', { name: 'You' })).toHaveTextContent('6/ 8')
    })

    it('takes fouls below zero, down to fifteen', () => {
        startScoring()
        for (let i = 0; i < 15; i++) {
            click('One ball less for Dana')
        }

        expect(screen.getByText('owes 15 balls')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'One ball less for Dana' })).toBeDisabled()
    })

    it('says a score below −3 is sent as −3, and sends it that way', () => {
        startScoring()
        for (let i = 0; i < 5; i++) {
            click('One ball less for Dana')
        }
        winMatch([0, 0])

        expect(screen.getByText('You 8 · Dana −5')).toBeInTheDocument()
        expect(screen.getByText(/anything below that is sent as −3/)).toBeInTheDocument()
        click('Send Score')
        expect(mutateAsync.mock.calls[0][0]).toMatchObject({
            games: [{ balls_remaining: 10 }, { balls_remaining: 7 }],
        })
    })

    it("doesn't mention the lowest score when nobody went below it", () => {
        startScoring()
        for (let i = 0; i < 3; i++) {
            click('One ball less for Dana')
        }
        winMatch([0, 0])

        expect(screen.getByText('You 8 · Dana −3')).toBeInTheDocument()
        expect(screen.queryByText(/The lowest score/)).not.toBeInTheDocument()
    })

    it('fixes a game before sending', () => {
        startScoring()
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
        startScoring()
        winMatch([2, 0])
        click('Fix game 1')
        click('One ball less for you')

        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
        click('Cancel')
        expect(screen.getByText('You 8 · Dana 2')).toBeInTheDocument()
    })

    it('goes back to scoring when a game is removed', () => {
        startScoring()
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
        const { unmount } = startScoring()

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

    it("shows the opponent's score game by game, to accept it", async () => {
        receive()
        renderPage()

        expect(screen.getByRole('heading', { name: "Check Dana's score" })).toBeInTheDocument()
        expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
            '1You wonYou 8 · Dana 3',
            '2Dana wonYou 2 · Dana 7',
            '3Dana wonYou 7 · Dana 7',
        ])
        expect(screen.queryByRole('button', { name: /^Fix/ })).not.toBeInTheDocument()
        click('Accept Score')
        expect(acceptAsync).toHaveBeenCalledWith({ matchId: 5, submissionId: 9 })
        expect(await screen.findByText('Score confirmed')).toBeInTheDocument()
    })

    it('says why a score could not be accepted', async () => {
        receive()
        acceptAsync.mockRejectedValue(new Error('Your opponent changed their score.'))
        renderPage()
        click('Accept Score')

        expect(await screen.findByText('Your opponent changed their score.')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Accept Score' })).toBeInTheDocument()
    })

    it("lets the player enter their own instead, and go back to the opponent's", () => {
        receive()
        renderPage()
        click('Enter My Own')

        expect(screen.getByText('Dana sent a score. Tap Games to see it.')).toBeInTheDocument()
        addBalls('you', 1)
        expect(screen.queryByText(/Tap Games to see it/)).not.toBeInTheDocument()
        click('Games')
        click("See Dana's Score")
        expect(screen.getByRole('button', { name: 'Accept Score' })).toBeInTheDocument()
        click('Enter My Own')
        expect(screen.getByRole('region', { name: 'You' })).toHaveTextContent('1/ 8')
    })

    it("doesn't replace a score being kept when the opponent's arrives", () => {
        const { rerender } = startScoring()

        addBalls('you', 3)
        receive()
        rerender(page())

        expect(screen.getByRole('region', { name: 'You' })).toHaveTextContent('3/ 8')
        click('Games')
        expect(screen.getByRole('button', { name: "See Dana's Score" })).toBeInTheDocument()
    })

    it('can only be accepted once the week is over', () => {
        receive()
        renderPage({ scheduled_date: '2026-03-03T19:00:00' })

        expect(screen.getByRole('button', { name: 'Accept Score' })).toBeEnabled()
        expect(screen.queryByRole('button', { name: 'Enter My Own' })).not.toBeInTheDocument()
    })

    it("can't be changed anymore once the week is over", () => {
        submission!.my_submission = sent({ status: 'pending' })
        renderPage({ scheduled_date: '2026-03-03T19:00:00' })

        expect(screen.getByText(/Waiting for Dana Ruiz to accept it/)).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Change My Score' })).not.toBeInTheDocument()
    })

    it('waits for the opponent after submitting', () => {
        submission!.my_submission = sent({ status: 'pending' })
        renderPage()

        expect(screen.getByText(/Waiting for Dana Ruiz/)).toBeInTheDocument()
        expect(screen.getByRole('cell', { name: 'Won 8 to 3' })).toBeInTheDocument()
        click('Change My Score')
        expect(screen.getByText('You 8 · Dana 3')).toBeInTheDocument()
        click('Keep What I Sent')
        expect(screen.getByText(/Waiting for Dana Ruiz/)).toBeInTheDocument()
    })

    it("compares two scores that don't match, from the player's side", () => {
        submission!.my_submission = sent({ status: 'needs_review' })
        submission!.opponent_submission = sent({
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

    it.each([
        ['complete', { completed: true }, 'This match is complete.'],
        ['confirmed', { score_status: 'confirmed' }, /shows if you still owe dues/],
        ['disputed', { score_status: 'disputed' }, /an admin has been notified/],
        ['not played', { incompleted: true }, 'This match was marked as not played.'],
    ] as [string, Partial<Match>, string | RegExp][])(
        "says a match is %s even if its score can't be loaded",
        (_, overrides, message) => {
            submission = undefined
            renderPage(overrides)

            expect(screen.getByText(message)).toBeInTheDocument()
            expect(screen.queryByRole('region', { name: 'You' })).not.toBeInTheDocument()
        },
    )

    it("doesn't start an empty scoreboard when a sent score can't be loaded", () => {
        submission = undefined
        renderPage({ score_status: 'pending' })

        expect(screen.getByText(/Couldn't load the score/)).toBeInTheDocument()
        expect(screen.queryByRole('region', { name: 'You' })).not.toBeInTheDocument()
        click('Try Again')
        expect(refetch).toHaveBeenCalled()
    })

    it("still shows the opponent's score to accept once it loads after an error", () => {
        submission = undefined
        const { rerender } = renderPage({ score_status: 'pending' })

        isLoading = true
        rerender(page({ score_status: 'pending' }))
        expect(screen.getByText(/Couldn't load the score/)).toBeInTheDocument()
        isLoading = false
        receive()
        rerender(page({ score_status: 'pending' }))
        expect(screen.getByRole('button', { name: 'Accept Score' })).toBeInTheDocument()
    })

    it('waits for the first load before showing the scoreboard', () => {
        submission = undefined
        isLoading = true
        renderPage()

        expect(screen.getByRole('progressbar')).toBeInTheDocument()
        expect(screen.queryByRole('region', { name: 'You' })).not.toBeInTheDocument()
    })

    it('keeps the scoreboard up without a connection, and once it is back', () => {
        submission = undefined
        const { rerender } = startScoring()

        addBalls('you', 3)
        // Each check for a score counts as a first load until one works
        isLoading = true
        rerender(page())
        expect(screen.getByRole('region', { name: 'You' })).toHaveTextContent('3/ 8')
        expect(screen.getByRole('button', { name: 'Undo last ball' })).toBeEnabled()

        // Dana's was sent in the meantime
        isLoading = false
        receive()
        rerender(page({ score_status: 'pending' }))
        expect(screen.queryByRole('button', { name: 'Accept Score' })).not.toBeInTheDocument()
        expect(screen.getByRole('region', { name: 'You' })).toHaveTextContent('3/ 8')
        expect(screen.getByRole('button', { name: 'Undo last ball' })).toBeEnabled()
    })

    it.each([
        ['confirmed', /shows if you still owe dues/],
        ['disputed', /an admin has been notified/],
    ] as const)('stops changing a score that was %s since', (status, message) => {
        submission!.my_submission = sent({ status: 'pending' })
        const { rerender } = renderPage({ score_status: 'pending' })

        click('Change My Score')
        expect(refreshScore).not.toHaveBeenCalled()
        // The match itself is only loaded again after this
        submission = { ...submission!, my_submission: sent({ status }) }
        rerender(page({ score_status: 'pending' }))

        expect(screen.getByText(message)).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Send Score' })).not.toBeInTheDocument()
        expect(refreshScore).toHaveBeenCalledTimes(1)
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

        expect(screen.getByText(/shows if you still owe dues/)).toBeInTheDocument()
    })
})
