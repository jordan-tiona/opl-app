import { Box, Button, Divider, Stack, Typography } from '@mui/material'

import { useAuth } from '~/lib/auth'
import { useAcceptSubmission, useMatchSubmissions } from '~/lib/react-query'
import { useSnackbar } from '~/lib/snackbar'
import type { GameInput, Match, Player } from '~/lib/types'

interface SubmittedScoresProps {
    match: Match
    player1: Player
    player2: Player
    weights: [number, number]
}

const fullName = (player: Player) => `${player.first_name} ${player.last_name}`

/** Lets an admin compare the scores the players entered and settle on one. */
export const SubmittedScores: React.FC<SubmittedScoresProps> = ({
    match,
    player1,
    player2,
    weights: [p1Weight, p2Weight],
}) => {
    const { user } = useAuth()
    const { showSnackbar } = useSnackbar()
    const acceptSubmission = useAcceptSubmission()
    const enabled =
        !!user?.is_admin && !match.completed && !!match.score_status && match.score_status !== 'confirmed'
    const { data: submissions } = useMatchSubmissions(enabled ? match.match_id : 0)

    if (!enabled || !submissions?.length) {
        return null
    }

    const entries = [player1, player2].map((player) => {
        const submission = submissions.find((s) => s.submitted_by_player_id === player.player_id)

        return {
            player,
            submission,
            games: submission ? (JSON.parse(submission.games_json) as GameInput[]) : [],
        }
    })
    const bothSubmitted = entries.every((e) => e.submission)

    const isDifferent = (index: number) => {
        const [a, b] = entries.map((e) => e.games[index])

        return (
            bothSubmitted &&
            (a?.winner_id !== b?.winner_id || a?.balls_remaining !== b?.balls_remaining)
        )
    }

    const formatGame = (game: GameInput) => {
        const p1Won = game.winner_id === player1.player_id
        const p1Score = p1Won ? p1Weight : p1Weight - game.balls_remaining
        const p2Score = p1Won ? p2Weight - game.balls_remaining : p2Weight

        return `${player1.first_name} ${p1Score} – ${p2Score} ${player2.first_name}`
    }

    const handleAccept = async (submissionId: number) => {
        try {
            await acceptSubmission.mutateAsync({ matchId: match.match_id, submissionId })
            showSnackbar('Scores confirmed', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to confirm scores', 'error')
        }
    }

    return (
        <>
            <Typography fontWeight={600} sx={{ mb: 1 }} variant="subtitle1">
                Submitted Scores
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3}>
                {entries.map(({ player, submission, games }) => (
                    <Box key={player.player_id} sx={{ flex: 1 }}>
                        <Typography color="text.secondary" sx={{ mb: 0.5 }} variant="body2">
                            {submission
                                ? `Entered by ${fullName(player)}`
                                : `${fullName(player)} hasn't entered a score`}
                        </Typography>
                        {games.map((game, i) => (
                            <Typography
                                color={isDifferent(i) ? 'warning.main' : undefined}
                                key={i}
                                variant="body2"
                            >
                                Game {i + 1}: {formatGame(game)}
                            </Typography>
                        ))}
                        {submission && (
                            <Button
                                disabled={acceptSubmission.isPending}
                                size="small"
                                sx={{ mt: 1 }}
                                variant="contained"
                                onClick={() => handleAccept(submission.submission_id)}
                            >
                                Use These Scores
                            </Button>
                        )}
                    </Box>
                ))}
            </Stack>
            <Divider sx={{ my: 2 }} />
        </>
    )
}
