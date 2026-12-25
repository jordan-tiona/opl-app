import { Button, Collapse, Typography } from '@mui/material'
import { useState } from 'react'

import {
    GameRecorder,
    MatchChatButton,
    NoShowDialog,
    SubmittedScores,
} from '~/components/matches'
import { formatWeekRange, type Match, type Player } from '~/lib'

import { NoShowArticle } from './no-shows.styles'
import { CaseButtons } from './not-played.styles'
import { Panel } from './panel'

interface NotPlayedProps {
    /** Undefined while they load */
    matches?: Match[]
    /** Every player, removed ones too */
    players?: Player[]
}

const Case: React.FC<{ match: Match; player1: Player; player2: Player }> = ({
    match,
    player1,
    player2,
}) => {
    const [scoring, setScoring] = useState(false)
    const [deciding, setDeciding] = useState(false)
    const names = [player1, player2].map((p) => `${p.first_name} ${p.last_name}`).join(' vs ')
    const weights: [number, number] = [match.player1_weight, match.player2_weight ?? 0]

    return (
        <NoShowArticle aria-label={names}>
            <div>
                <Typography component="h3" variant="h6">
                    {names}
                </Typography>
                <Typography color="text.secondary" variant="body2">
                    Week of {formatWeekRange(match.scheduled_date)}
                </Typography>
            </div>
            <Typography>
                {match.score_status === 'pending'
                    ? "One of them has sent a score, and the other hasn't accepted it."
                    : 'Neither of them has sent a score.'}
            </Typography>
            <MatchChatButton matchId={match.match_id} />
            <CaseButtons>
                <Button
                    aria-expanded={scoring}
                    aria-label={`${scoring ? 'Hide Score' : 'Enter Score'}: ${names}`}
                    size="large"
                    variant="outlined"
                    onClick={() => setScoring(!scoring)}
                >
                    {scoring ? 'Hide Score' : 'Enter Score'}
                </Button>
                <Button
                    aria-label={`Not Played: ${names}`}
                    size="large"
                    variant="outlined"
                    onClick={() => setDeciding(true)}
                >
                    Not Played
                </Button>
            </CaseButtons>
            <Collapse unmountOnExit in={scoring}>
                <SubmittedScores
                    match={match}
                    player1={player1}
                    player2={player2}
                    weights={weights}
                />
                <GameRecorder
                    matchId={match.match_id}
                    player1={player1}
                    player2={player2}
                    weights={weights}
                />
            </Collapse>
            {deciding && (
                <NoShowDialog
                    match={match}
                    player1={player1}
                    player2={player2}
                    onClose={() => setDeciding(false)}
                />
            )}
        </NoShowArticle>
    )
}

/** Matches whose week is over without a score, which nobody has told the admin about. Nothing if
 * there are none. */
export const NotPlayed: React.FC<NotPlayedProps> = ({ matches, players }) => {
    if (!matches?.length || !players) {
        return null
    }

    return (
        <Panel
            id="not-played"
            subtitle="The week is over, and there's no score they both accept."
            title={`Missing Scores (${matches.length})`}
        >
            {matches.map((match) => {
                const [player1, player2] = [match.player1_id, match.player2_id].map((id) =>
                    players.find((p) => p.player_id === id),
                )

                return (
                    player1 &&
                    player2 && (
                        <Case
                            key={match.match_id}
                            match={match}
                            player1={player1}
                            player2={player2}
                        />
                    )
                )
            })}
        </Panel>
    )
}
