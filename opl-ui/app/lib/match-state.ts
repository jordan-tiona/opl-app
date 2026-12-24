import type { Game, GameInput, Match, Payment, ScoreSubmissionResponse } from './types'

/** Games won, this player's first. */
export type Result = [mine: number, theirs: number]

export const countWins = (
    games: Pick<GameInput | Game, 'winner_id'>[],
    playerId: number,
): Result => {
    const mine = games.filter((g) => g.winner_id === playerId).length

    return [mine, games.length - mine]
}

/**
 * The score to show before the match is complete: the one that was agreed on, or this player's
 * own while they wait. Null if there isn't one, or if a dispute was settled with the other
 * player's score, which the API keeps back until then.
 */
export const submittedResult = (
    match: Match,
    submission: ScoreSubmissionResponse | undefined,
    playerId: number,
): Result | null => {
    const { my_submission: mine, opponent_submission: theirs } = submission ?? {}
    const shown =
        match.score_status === 'pending'
            ? mine
            : match.score_status === 'confirmed'
              ? [mine, theirs].find((s) => s?.status === 'confirmed')
              : null

    return shown ? countWins(JSON.parse(shown.games_json) as GameInput[], playerId) : null
}

/** e.g. "You won 3–1" */
export const describeResult = ([mine, theirs]: Result): string =>
    `You ${mine > theirs ? 'won' : 'lost'} ${mine}–${theirs}`

export interface MatchState {
    /** Where the match stands. Not there before anything has happened. */
    status?: { text: string; tone: 'info' | 'success' | 'warning' | 'error' }
    /** What the match's button does. `main` is something the player has to do. */
    action?: { label: string; opens: 'score' | 'payment'; main: boolean }
}

interface MatchStateContext {
    /** The opponent's first name */
    opponent: string
    /** The player's own payment for this match, if there is one */
    myPayment?: Payment
    /** The session's dues, in dollars */
    dues: number
    result: Result | null
    /** Whether the player won, for a completed match. A forfeit has a winner but no games. */
    won?: boolean
    /** Whether the player has sent their score. Undefined while that's loading. */
    sentScore?: boolean
}

/** Where a match that has started stands, and the one thing to do about it. */
export const getMatchState = (
    match: Match,
    { opponent, myPayment, dues, result, won, sentScore }: MatchStateContext,
): MatchState => {
    const outcome = result ? `${describeResult(result)}.` : 'Score confirmed.'
    const receipt = { label: 'See Receipt', opens: 'payment', main: false } as const

    if (match.incompleted) {
        return match.dispute_outcome === 'voided'
            ? {
                  status: { text: 'This match was voided.', tone: 'error' },
                  action: { label: 'See Why', opens: 'score', main: false },
              }
            : { status: { text: 'This match was marked as not played.', tone: 'warning' } }
    }

    if (match.completed) {
        return {
            status: {
                text: result || won === undefined ? outcome : `You ${won ? 'won' : 'lost'}.`,
                tone: 'success',
            },
            action: myPayment?.status === 'confirmed' ? receipt : undefined,
        }
    }

    switch (match.score_status) {
        case 'confirmed':
            if (myPayment?.status === 'confirmed') {
                return {
                    status: { text: `${outcome} Your dues are paid.`, tone: 'success' },
                    action: receipt,
                }
            }

            if (myPayment?.status === 'player_pending') {
                return {
                    status: {
                        text: `${outcome} Waiting for the admin to confirm your dues.`,
                        tone: 'info',
                    },
                }
            }

            return {
                status: {
                    text: `${outcome} Your dues aren't paid yet.`,
                    tone: 'success',
                },
                action: { label: `Pay $${dues} Dues`, opens: 'payment', main: true },
            }
        case 'needs_review':
            return {
                status: { text: `Your score doesn't match ${opponent}'s.`, tone: 'warning' },
                action: { label: 'Fix the Score', opens: 'score', main: true },
            }
        case 'disputed':
            return {
                status: { text: "The scores don't match, so the admin will settle it.", tone: 'error' },
                action: { label: 'See Both Scores', opens: 'score', main: false },
            }
        case 'pending':
            if (sentScore === undefined) {
                return { action: { label: 'Open Score', opens: 'score', main: true } }
            }

            return sentScore
                ? {
                      status: { text: `Score sent. Waiting for ${opponent} to accept it.`, tone: 'info' },
                      action: { label: 'See My Score', opens: 'score', main: true },
                  }
                : {
                      status: { text: `${opponent} sent a score for you to accept.`, tone: 'info' },
                      action: { label: 'Check the Score', opens: 'score', main: true },
                  }
        default:
            return { action: { label: 'Start Scoring', opens: 'score', main: true } }
    }
}
