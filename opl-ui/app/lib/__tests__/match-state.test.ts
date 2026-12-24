import { getMatchState, type MatchScoreSubmission, submittedResult } from '~/lib'
import { createMatch, createPayment } from '~/test'

const state = (
    match: Parameters<typeof createMatch>[0],
    context: Partial<Parameters<typeof getMatchState>[1]> = {},
) => getMatchState(createMatch(match), { opponent: 'Chris', dues: 10, result: null, ...context })

describe('getMatchState', () => {
    it('starts with scoring', () => {
        expect(state({})).toEqual({
            action: { label: 'Start Scoring', opens: 'score', main: true },
        })
    })

    it('says whose score is missing', () => {
        const pending = { score_status: 'pending' } as const

        expect(state(pending, { sentScore: true }).status?.text).toBe(
            'Score sent. Waiting for Chris to accept it.',
        )
        expect(state(pending, { sentScore: false })).toMatchObject({
            status: { text: 'Chris sent a score for you to accept.' },
            action: { label: 'Check the Score' },
        })
        // Not known yet, so it doesn't guess
        expect(state(pending).status).toBeUndefined()
    })

    it('asks for a fix, until it goes to the admin', () => {
        expect(state({ score_status: 'needs_review' }).action).toMatchObject({
            label: 'Fix the Score',
            main: true,
        })
        expect(state({ score_status: 'disputed' }).action?.main).toBe(false)
    })

    it('follows the dues after the score is confirmed', () => {
        const confirmed = { score_status: 'confirmed' } as const
        const won = { result: [3, 1] as [number, number], dues: 15 }

        expect(state(confirmed, won)).toEqual({
            status: { text: "You won 3–1. Your dues aren't paid yet.", tone: 'success' },
            action: { label: 'Pay $15 Dues', opens: 'payment', main: true },
        })
        expect(
            state(confirmed, { ...won, myPayment: createPayment({ status: 'player_pending' }) }),
        ).toEqual({
            status: {
                text: 'You won 3–1. Waiting for the admin to confirm your dues.',
                tone: 'info',
            },
        })
        expect(
            state(confirmed, { ...won, myPayment: createPayment({ status: 'confirmed' }) }).action,
        ).toEqual({ label: 'See Receipt', opens: 'payment', main: false })
    })

    it('ends with the result, or why there is none', () => {
        expect(state({ completed: true }, { result: [1, 3] })).toEqual({
            status: { text: 'You lost 1–3.', tone: 'success' },
            action: undefined,
        })
        expect(state({ incompleted: true, dispute_outcome: 'voided' }).status?.text).toBe(
            'This match was voided.',
        )
        expect(state({ incompleted: true }).action).toBeUndefined()
    })
})

describe('submittedResult', () => {
    const submission = (status: MatchScoreSubmission['status'], winners: number[]) =>
        ({ status, games_json: JSON.stringify(winners.map((winner_id) => ({ winner_id }))) }) as MatchScoreSubmission
    const response = (mine: MatchScoreSubmission | null, theirs: MatchScoreSubmission | null) => ({
        my_submission: mine,
        opponent_submitted: !!theirs,
        opponent_submission: theirs,
    })

    it("shows the player's own score while they wait, and the agreed one after", () => {
        const mine = submission('pending', [1, 2, 1, 1])

        expect(submittedResult(createMatch({ score_status: 'pending' }), response(mine, null), 1)).toEqual([3, 1])
        expect(
            submittedResult(
                createMatch({ score_status: 'confirmed' }),
                response(submission('rejected', [1, 1, 1]), submission('confirmed', [2, 2, 2])),
                1,
            ),
        ).toEqual([0, 3])
    })

    it("doesn't show a score that wasn't used, or that's in question", () => {
        const rejected = response(submission('rejected', [1, 1, 1]), null)
        const differing = response(submission('needs_review', [1, 1, 1]), submission('needs_review', [2, 2, 2]))

        expect(submittedResult(createMatch({ score_status: 'confirmed' }), rejected, 1)).toBeNull()
        expect(submittedResult(createMatch({ score_status: 'needs_review' }), differing, 1)).toBeNull()
        expect(submittedResult(createMatch(), undefined, 1)).toBeNull()
    })
})
