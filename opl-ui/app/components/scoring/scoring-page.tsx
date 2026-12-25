import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import {
    clearScoreDraft,
    type GameInput,
    gameInputsToScores,
    type GameScore,
    getWeights,
    isMatchWeek,
    type Match,
    type Player,
    scoresToGameInputs,
    useSnackbar,
} from '~/lib'
import {
    useAcceptScore,
    useMatchScoreSubmission,
    useRefreshScore,
    useSubmitMatchScore,
} from '~/lib/react-query'

import { ReceivedScore } from './received-score'
import { ScoreEntry } from './score-entry'
import { SentScore } from './sent-score'

interface ScoringPageProps {
    match: Match
    me: Player
    opponent: Player
}

/** Enters a match's score, accepts the opponent's, or shows what happened to it since. */
export const ScoringPage: React.FC<ScoringPageProps> = ({ match, me, opponent }) => {
    const navigate = useNavigate()
    const { showSnackbar } = useSnackbar()
    const submitScore = useSubmitMatchScore()
    const acceptScore = useAcceptScore()
    const { data: submission, isLoading, refetch } = useMatchScoreSubmission(match.match_id)
    const refreshScore = useRefreshScore(match.match_id)
    const [changing, setChanging] = useState(false)
    /** The first load has ended, even if it failed */
    const [hasLoaded, setHasLoaded] = useState(false)
    /** Whether the opponent's score is shown, to accept it. Not known until it's loaded. */
    const [checking, setChecking] = useState<boolean>()
    const weights = getWeights(match, me.player_id)
    const mine = submission?.my_submission
    const theirs = mine ? null : submission?.opponent_submission

    // The submission is checked every 30 seconds, so it can know this before the match does
    const isSettledSince =
        mine?.status === 'confirmed' || mine?.status === 'disputed' || mine?.status === 'rejected'
    const isSettled =
        match.completed ||
        match.incompleted ||
        match.score_status === 'confirmed' ||
        match.score_status === 'disputed'
    const isOutdated = isSettledSince && !isSettled

    useEffect(() => {
        if (isOutdated) {
            refreshScore()
        }
    }, [isOutdated, refreshScore])

    // Later loads happen while a score is being kept
    if (!isLoading && !hasLoaded) {
        setHasLoaded(true)
    }

    // Only decided once, so a score that arrives later doesn't replace one being kept at the table.
    // Without a connection, it can be kept if the match says nobody has sent one.
    if (checking === undefined) {
        if (submission) {
            setChecking(!!theirs)
        } else if (!isLoading && !match.score_status) {
            setChecking(false)
        }
    }

    const toScores = (gamesJson: string) =>
        gameInputsToScores(JSON.parse(gamesJson) as GameInput[], me.player_id, ...weights)

    if (isLoading && !hasLoaded) {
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

    const accept = async (submissionId: number) => {
        try {
            await acceptScore.mutateAsync({ matchId: match.match_id, submissionId })
            clearScoreDraft(match.match_id)
            showSnackbar('Score confirmed', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to accept the score', 'error')
        }
    }

    if (isSettled || isOutdated || (mine && !changing)) {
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

    // Someone sent a score, so an empty scoreboard would have the player enter the match again
    if (!submission && checking === undefined) {
        return (
            <Alert
                action={
                    <Button color="inherit" onClick={() => refetch()}>
                        Try Again
                    </Button>
                }
                severity="error"
            >
                Couldn't load the score that was sent for this match.
            </Alert>
        )
    }

    if (theirs && checking) {
        return (
            <ReceivedScore
                games={toScores(theirs.games_json)}
                isAccepting={acceptScore.isPending}
                opponent={opponent.first_name}
                race={match.race}
                weights={weights}
                onAccept={() => accept(theirs.submission_id)}
                onEnterOwn={
                    isMatchWeek(match.scheduled_date) ? () => setChecking(false) : undefined
                }
            />
        )
    }

    return (
        <ScoreEntry
            isSending={submitScore.isPending}
            matchId={match.match_id}
            opponent={opponent.first_name}
            opponentSent={submission?.opponent_submitted ?? false}
            race={match.race}
            sent={mine ? toScores(mine.games_json) : undefined}
            weights={weights}
            onLeave={() => {
                if (mine) {
                    clearScoreDraft(match.match_id)
                    setChanging(false)
                } else {
                    navigate('/profile')
                }
            }}
            onSeeTheirs={theirs ? () => setChecking(true) : undefined}
            onSend={send}
        />
    )
}
