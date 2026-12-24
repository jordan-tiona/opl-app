import {
    Box,
    Button,
    Checkbox,
    CircularProgress,
    FormControl,
    FormControlLabel,
    type FormControlLabelProps,
    FormGroup,
    FormLabel,
    Radio,
    RadioGroup,
    Stack,
    Typography,
} from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import {
    describeRecord,
    formatWeekRange,
    isVoidedByRule,
    type Match,
    type MatchScoreSubmission,
    type Player,
    useSnackbar,
} from '~/lib'
import { usePlayerRecord, useRemoveStrike, useResolveDispute } from '~/lib/react-query'

import { getEntries, ScoreComparison } from './score-comparison'

interface DisputeDialogProps {
    match: Match
    player1: Player
    player2: Player
    weights: [number, number]
    submissions: MatchScoreSubmission[]
    onClose: () => void
}

const VOID = 'void'

const labelSx = {
    mb: 1,
    fontWeight: 700,
    '&, &.Mui-focused': { color: 'text.primary' },
} as const

/** A choice as wide as the dialog, with an edge that shows when it's picked. */
const Option: React.FC<FormControlLabelProps> = (props) => (
    <FormControlLabel
        {...props}
        sx={{
            m: 0,
            minHeight: 54,
            px: 1,
            py: 0.5,
            border: 2,
            borderColor: 'divider',
            borderRadius: 3.5,
            '&:has(input:checked)': { borderColor: 'primary.main', bgcolor: 'background.raised' },
            '&:has(input:focus-visible)': { outline: 3, outlineOffset: 2 },
        }}
    />
)

/** How often the player's scores have been in question, and any strike this match gave them. */
const PlayerRecordLine: React.FC<{ player: Player; matchId: number }> = ({ player, matchId }) => {
    const { showSnackbar } = useSnackbar()
    const { data: record } = usePlayerRecord(player.player_id)
    const removeStrike = useRemoveStrike()

    const handleRemove = async (strikeId: number) => {
        try {
            await removeStrike.mutateAsync(strikeId)
            showSnackbar('Strike removed', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to remove the strike', 'error')
        }
    }

    return (
        <div>
            <Typography color="text.secondary" component="div" variant="body2">
                <Box component="strong" sx={{ color: 'text.primary' }}>
                    {player.first_name}:
                </Box>{' '}
                {record ? describeRecord(record) : <CircularProgress size={14} />}
            </Typography>
            {record?.strikes
                .filter((s) => s.active && s.match_id === matchId)
                .map((strike) => (
                    <Box
                        key={strike.strike_id}
                        sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 0.5 }}
                    >
                        <Typography color="error" variant="body2">
                            Has a strike from this match
                        </Typography>
                        <Button
                            aria-label={`Remove ${player.first_name}'s strike`}
                            color="error"
                            disabled={removeStrike.isPending}
                            sx={{ minHeight: 44 }}
                            variant="outlined"
                            onClick={() => handleRemove(strike.strike_id)}
                        >
                            Remove
                        </Button>
                    </Box>
                ))}
        </div>
    )
}

/**
 * Lets an admin settle a score: compare what each player entered, with how often each has been
 * in a dispute before, then use one player's score or void the match, and give strikes.
 */
export const DisputeDialog: React.FC<DisputeDialogProps> = ({
    match,
    player1,
    player2,
    weights,
    submissions,
    onClose,
}) => {
    const { showSnackbar } = useSnackbar()
    const resolve = useResolveDispute()
    // A submission id, or VOID
    const [decision, setDecision] = useState('')
    const [strikes, setStrikes] = useState<number[]>([])
    const players: [Player, Player] = [player1, player2]
    const voided = isVoidedByRule(match)

    const toggleStrike = (playerId: number) =>
        setStrikes((prev) =>
            prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId],
        )

    const handleSettle = async () => {
        try {
            await resolve.mutateAsync({
                matchId: match.match_id,
                resolution: {
                    submission_id: decision === VOID ? null : Number(decision),
                    strike_player_ids: strikes,
                },
            })
            showSnackbar(decision === VOID ? 'Match voided' : 'Score settled', 'success')
            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to settle the score', 'error')
        }
    }

    return (
        <SheetDialog
            maxWidth="sm"
            subtitle={
                <>
                    {voided && 'Voided by the rules · '}
                    {formatWeekRange(match.scheduled_date)} · Race to {match.race} · Weight{' '}
                    {weights.join(':')}
                </>
            }
            title={players.map((p) => `${p.first_name} ${p.last_name}`).join(' vs ')}
            onClose={onClose}
        >
            <ScoreComparison
                entries={getEntries(submissions, [player1.player_id, player2.player_id])}
                players={players}
                weights={weights}
            />

            <Stack spacing={0.75}>
                {players.map((player) => (
                    <PlayerRecordLine
                        key={player.player_id}
                        matchId={match.match_id}
                        player={player}
                    />
                ))}
            </Stack>

            <FormControl>
                <FormLabel id="dispute-decision" sx={labelSx}>
                    Decision
                </FormLabel>
                <RadioGroup
                    aria-labelledby="dispute-decision"
                    sx={{ gap: 1 }}
                    value={decision}
                    onChange={(e) => setDecision(e.target.value)}
                >
                    {players.map((player) => {
                        const submission = submissions.find(
                            (s) => s.submitted_by_player_id === player.player_id,
                        )

                        return (
                            submission && (
                                <Option
                                    control={<Radio />}
                                    key={player.player_id}
                                    label={`Use ${player.first_name}'s score`}
                                    value={String(submission.submission_id)}
                                />
                            )
                        )
                    })}
                    <Option
                        control={<Radio />}
                        label={`${voided ? 'Keep it void' : 'Void the match'}: no points or rating change for either player`}
                        value={VOID}
                    />
                </RadioGroup>
            </FormControl>

            <FormControl component="fieldset">
                <FormLabel component="legend" sx={labelSx}>
                    If it looks like cheating
                </FormLabel>
                <FormGroup sx={{ gap: 1 }}>
                    {players.map((player) => (
                        <Option
                            control={
                                <Checkbox
                                    checked={strikes.includes(player.player_id)}
                                    onChange={() => toggleStrike(player.player_id)}
                                />
                            }
                            key={player.player_id}
                            label={`Give ${player.first_name} a strike`}
                        />
                    ))}
                </FormGroup>
            </FormControl>

            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 1.25, pt: 0.5 }}>
                <Button size="large" variant="outlined" onClick={onClose}>
                    Cancel
                </Button>
                <Button
                    disabled={!decision || resolve.isPending}
                    size="large"
                    variant="contained"
                    onClick={handleSettle}
                >
                    {resolve.isPending ? 'Settling...' : 'Settle'}
                </Button>
            </Box>
        </SheetDialog>
    )
}
