import { Box, CircularProgress, Typography } from '@mui/material'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import {
    clearScoreDraft,
    type GameInput,
    gameInputsToScores,
    type GameScore,
    getWeights,
    type Match,
    type Player,
    scoresToGameInputs,
    useSnackbar,
} from '~/lib'
import { useMatchScoreSubmission, useSubmitMatchScore } from '~/lib/react-query'

import { ScoreEntry } from './score-entry'
import { SentScore } from './sent-score'

interface ScoringPageProps {
    match: Match
    me: Player
    opponent: Player
}

/** Enters a match's score, or shows what happened to it since. */
export const ScoringPage: React.FC<ScoringPageProps> = ({ match, me, opponent }) => {
    const navigate = useNavigate()
    const { showSnackbar } = useSnackbar()
    const submitScore = useSubmitMatchScore()
    const { data: submission, isLoading } = useMatchScoreSubmission(match.match_id)
    const [changing, setChanging] = useState(false)
    const weights = getWeights(match, me.player_id)
    const mine = submission?.my_submission

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                <CircularProgress />
            </Box>
        )
    }

    const send = async (games: GameScore[]) => {
        try {
            await submitScore.mutateAsync({
                matchId: match.match_id,
                games: scoresToGameInputs(games, me.player_id, opponent.player_id, ...weights),
            })
            clearScoreDraft(match.match_id)
            setChanging(false)
            showSnackbar('Score sent', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to send the score', 'error')
        }
    }

    const isSettled =
        match.completed ||
        match.incompleted ||
        match.score_status === 'confirmed' ||
        match.score_status === 'disputed'

    if (submission && (isSettled || (mine && !changing))) {
        return (
            <Box sx={{ maxWidth: 640 }}>
                <Typography component="h1" sx={{ mb: 2, overflowWrap: 'anywhere' }} variant="h4">
                    vs {opponent.first_name} {opponent.last_name}
                </Typography>
                <SentScore
                    match={match}
                    opponentName={`${opponent.first_name} ${opponent.last_name}`}
                    playerId={me.player_id}
                    submission={submission}
                    weights={weights}
                    onChange={() => setChanging(true)}
                />
            </Box>
        )
    }

    return (
        <ScoreEntry
            isSending={submitScore.isPending}
            matchId={match.match_id}
            opponent={opponent.first_name}
            opponentSent={submission?.opponent_submitted ?? false}
            race={match.race}
            sent={
                mine
                    ? gameInputsToScores(
                          JSON.parse(mine.games_json) as GameInput[],
                          me.player_id,
                          ...weights,
                      )
                    : undefined
            }
            weights={weights}
            onLeave={() => {
                if (mine) {
                    clearScoreDraft(match.match_id)
                    setChanging(false)
                } else {
                    navigate('/profile')
                }
            }}
            onSend={send}
        />
    )
}
