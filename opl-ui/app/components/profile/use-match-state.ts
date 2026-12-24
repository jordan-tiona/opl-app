import {
    countWins,
    type Game,
    getMatchState,
    type Match,
    type MatchState,
    type Payment,
    type Result,
    submittedResult,
} from '~/lib'
import { useMatchScoreSubmission } from '~/lib/react-query'

/** A match's score so far, where it stands, and what the player can do about it. */
export const useMatchState = (
    match: Match,
    {
        playerId,
        opponent,
        games,
        myPayment,
        dues,
        isOwn,
    }: {
        playerId: number
        /** Their first name */
        opponent: string
        games: Game[]
        myPayment?: Payment
        dues: number
        /** False for an admin viewing the page, who can't load the player's submitted scores */
        isOwn: boolean
    },
): MatchState & { result: Result | null } => {
    const { data: submission } = useMatchScoreSubmission(
        isOwn && match.score_status && !match.completed ? match.match_id : 0,
    )
    const result =
        match.completed && games.length > 0
            ? countWins(games, playerId)
            : submittedResult(match, submission, playerId)

    return {
        result,
        ...getMatchState(match, {
            opponent,
            myPayment,
            dues,
            result,
            won: match.completed ? match.winner_id === playerId : undefined,
            sentScore: submission && !!submission.my_submission,
        }),
    }
}
