import { Button, Divider, Typography } from '@mui/material'
import { useState } from 'react'

import { isUnsettled, isVoidedByRule, type Match, type Player, useAuth } from '~/lib'
import { useMatchSubmissions } from '~/lib/react-query'

import { DisputeDialog } from './dispute-dialog'

interface SubmittedScoresProps {
    match: Match
    player1: Player
    player2: Player
    weights: [number, number]
}

/** For an admin, a match whose score isn't settled yet, with a button to settle it. */
export const SubmittedScores: React.FC<SubmittedScoresProps> = ({
    match,
    player1,
    player2,
    weights,
}) => {
    const { user } = useAuth()
    const [open, setOpen] = useState(false)
    const enabled = !!user?.is_admin && isUnsettled(match)
    const { data: submissions } = useMatchSubmissions(enabled ? match.match_id : 0)

    if (!enabled || !submissions?.length) {
        return null
    }

    const entered = [player1, player2].filter((p) =>
        submissions.some((s) => s.submitted_by_player_id === p.player_id),
    )
    const summary = isVoidedByRule(match)
        ? "Voided by the rules: the players disagreed on who won a game, and each got a strike. You can still use one player's score."
        : match.score_status === 'disputed'
          ? "The players couldn't agree on the score."
          : match.score_status === 'needs_review'
            ? "The players' scores don't match yet."
            : `Only ${entered[0]?.first_name} has entered a score.`

    return (
        <>
            <Typography fontWeight={600} variant="subtitle1">
                Submitted Scores
            </Typography>
            <Typography color="text.secondary" variant="body2">
                {summary}
            </Typography>
            <Button size="small" sx={{ mt: 1 }} variant="contained" onClick={() => setOpen(true)}>
                {isVoidedByRule(match) ? 'Review' : 'Settle Score'}
            </Button>
            <Divider sx={{ my: 2 }} />
            {open && (
                <DisputeDialog
                    match={match}
                    player1={player1}
                    player2={player2}
                    submissions={submissions}
                    weights={weights}
                    onClose={() => setOpen(false)}
                />
            )}
        </>
    )
}
