import { Alert, Button, Radio, RadioGroup, Typography } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import { formatWeekRange, type Match, type NoShowDecision, type Player, useSnackbar } from '~/lib'
import { useSettleNoShow } from '~/lib/react-query'

import { DialogOption } from './dialog-option'
import { MatchChatButton } from './match-chat-button'
import { DialogActions } from './no-show-dialog.styles'

interface NoShowDialogProps {
    match: Match
    player1: Player
    player2: Player
    /** Whether a player reported it, so there's a report to dismiss */
    isReported?: boolean
    onClose: () => void
}

/** Lets an admin decide who missed a match: they get a strike, and the other player gets a bye. */
export const NoShowDialog: React.FC<NoShowDialogProps> = ({
    match,
    player1,
    player2,
    isReported = false,
    onClose,
}) => {
    const { showSnackbar } = useSnackbar()
    const settle = useSettleNoShow()
    // A player's id, or one of the other outcomes
    const [choice, setChoice] = useState('')
    const players = [player1, player2]
    const absent = players.find((p) => String(p.player_id) === choice)
    const present = players.find((p) => p !== absent)

    const handleSettle = async () => {
        const decision: NoShowDecision = absent
            ? { outcome: 'no_show', absent_player_id: absent.player_id }
            : { outcome: choice as 'not_played' | 'dismissed' }

        try {
            await settle.mutateAsync({ matchId: match.match_id, decision })
            showSnackbar(
                absent
                    ? `${present?.first_name} has a bye, and ${absent.first_name} got a strike`
                    : choice === 'not_played'
                      ? 'Match marked as not played'
                      : 'Report dismissed',
                'success',
            )
            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to save your decision', 'error')
        }
    }

    return (
        <SheetDialog
            maxWidth="sm"
            subtitle={formatWeekRange(match.scheduled_date)}
            title={players.map((p) => `${p.first_name} ${p.last_name}`).join(' vs ')}
            onClose={onClose}
        >
            <Typography>Read their chat first, to see who tried to set the match up.</Typography>
            <MatchChatButton matchId={match.match_id} />
            {match.score_status === 'pending' && (
                <Typography>
                    One of them has sent a score. It's removed if you decide the match wasn't
                    played.
                </Typography>
            )}
            <RadioGroup
                aria-label="Who missed the match"
                sx={{ gap: 1 }}
                value={choice}
                onChange={(e) => setChoice(e.target.value)}
            >
                {players.map((player) => (
                    <DialogOption
                        control={<Radio />}
                        key={player.player_id}
                        label={`${player.first_name} didn't answer or show up`}
                        value={String(player.player_id)}
                    />
                ))}
                <DialogOption control={<Radio />} label="Neither of them tried" value="not_played" />
                {isReported && (
                    <DialogOption
                        control={<Radio />}
                        label="Leave the match open"
                        value="dismissed"
                    />
                )}
            </RadioGroup>
            {choice && (
                <Alert severity={absent ? 'warning' : 'info'}>
                    {absent
                        ? `${absent.first_name} gets a strike, and ${present?.first_name} gets a bye. Removing the strike later brings the match back.`
                        : choice === 'not_played'
                          ? "The match doesn't count for either of them, and nobody gets a strike."
                          : 'Nothing changes. The player who reported it is told the match is still on.'}
                </Alert>
            )}
            <DialogActions>
                <Button size="large" variant="outlined" onClick={onClose}>
                    Cancel
                </Button>
                <Button
                    disabled={!choice || settle.isPending}
                    size="large"
                    variant="contained"
                    onClick={handleSettle}
                >
                    {settle.isPending ? 'Saving...' : 'Save Decision'}
                </Button>
            </DialogActions>
        </SheetDialog>
    )
}
