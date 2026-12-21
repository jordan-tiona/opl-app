import {
    Box,
    Button,
    Checkbox,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    FormControl,
    FormControlLabel,
    FormGroup,
    FormLabel,
    Radio,
    RadioGroup,
    Stack,
    Typography,
} from '@mui/material'
import { useEffect, useState } from 'react'

import {
    describeRecord,
    differingGames,
    formatMatchWeek,
    isVoidedByRule,
    type GameInput,
    type Match,
    type MatchScoreSubmission,
    type Player,
    useSnackbar,
} from '~/lib'
import { usePlayerRecord, useRemoveStrike, useResolveDispute } from '~/lib/react-query'

interface DisputeDialogProps {
    match: Match
    player1: Player
    player2: Player
    weights: [number, number]
    submissions: MatchScoreSubmission[]
    open: boolean
    onClose: () => void
}

const VOID = 'void'

const fullName = (player: Player) => `${player.first_name} ${player.last_name}`

/**
 * Lets an admin settle a score: compare what each player entered, with how often each has been
 * in a dispute before, then use one player's score or void the match, and give strikes.
 */
export const DisputeDialog: React.FC<DisputeDialogProps> = ({
    match,
    player1,
    player2,
    weights: [p1Weight, p2Weight],
    submissions,
    open,
    onClose,
}) => {
    const { showSnackbar } = useSnackbar()
    const resolve = useResolveDispute()
    const removeStrike = useRemoveStrike()
    const { data: record1 } = usePlayerRecord(open ? player1.player_id : 0)
    const { data: record2 } = usePlayerRecord(open ? player2.player_id : 0)
    // A submission id, or VOID
    const [decision, setDecision] = useState('')
    const [strikes, setStrikes] = useState<number[]>([])

    useEffect(() => {
        if (open) {
            setDecision('')
            setStrikes([])
        }
    }, [open])

    const entries = [
        { player: player1, record: record1 },
        { player: player2, record: record2 },
    ].map((entry) => {
        const submission = submissions.find(
            (s) => s.submitted_by_player_id === entry.player.player_id,
        )

        return {
            ...entry,
            submission,
            games: submission ? (JSON.parse(submission.games_json) as GameInput[]) : [],
        }
    })
    const voided = isVoidedByRule(match)
    const different =
        entries[0].submission && entries[1].submission
            ? differingGames(entries[0].games, entries[1].games)
            : []

    const formatGame = (game: GameInput) => {
        const p1Won = game.winner_id === player1.player_id
        const p1Score = p1Won ? p1Weight : p1Weight - game.balls_remaining
        const p2Score = p1Won ? p2Weight - game.balls_remaining : p2Weight

        return `${player1.first_name} ${p1Score} – ${p2Score} ${player2.first_name}`
    }

    const toggleStrike = (playerId: number) =>
        setStrikes((prev) =>
            prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId],
        )

    const handleRemoveStrike = async (strikeId: number) => {
        try {
            await removeStrike.mutateAsync(strikeId)
            showSnackbar('Strike removed', 'success')
        } catch (err) {
            showSnackbar(
                err instanceof Error ? err.message : 'Failed to remove the strike',
                'error',
            )
        }
    }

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
        <Dialog
            fullWidth
            aria-labelledby="dispute-title"
            maxWidth="md"
            open={open}
            onClose={onClose}
        >
            <DialogTitle id="dispute-title">Settle the Score</DialogTitle>
            <DialogContent>
                <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
                    {voided && 'Voided by the rules · '}
                    {formatMatchWeek(match.scheduled_date)} · Race to {match.race}
                    {different.length > 0 &&
                        ` · ${different.length} ${different.length === 1 ? 'game differs' : 'games differ'}`}
                </Typography>

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3}>
                    {entries.map(({ player, record, submission, games }) => (
                        <Box key={player.player_id} sx={{ flex: 1 }}>
                            <Typography fontWeight={600}>{fullName(player)}</Typography>
                            {record ? (
                                <Typography
                                    color={
                                        record.strikes.some((s) => s.active)
                                            ? 'warning.main'
                                            : 'text.secondary'
                                    }
                                    variant="body2"
                                >
                                    {describeRecord(record)}
                                </Typography>
                            ) : (
                                <CircularProgress size={14} />
                            )}
                            {record?.strikes
                                .filter((s) => s.active && s.match_id === match.match_id)
                                .map((strike) => (
                                    <Box
                                        key={strike.strike_id}
                                        sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                                    >
                                        <Typography color="error" variant="body2">
                                            Has a strike from this match
                                        </Typography>
                                        <Button
                                            color="error"
                                            disabled={removeStrike.isPending}
                                            size="small"
                                            onClick={() => handleRemoveStrike(strike.strike_id)}
                                        >
                                            Remove
                                        </Button>
                                    </Box>
                                ))}
                            <Box sx={{ mt: 1 }}>
                                {submission ? (
                                    games.map((game, i) => (
                                        <Typography
                                            color={
                                                different.includes(i) ? 'warning.main' : undefined
                                            }
                                            fontWeight={different.includes(i) ? 600 : undefined}
                                            key={i}
                                            variant="body2"
                                        >
                                            Game {i + 1}: {formatGame(game)}
                                        </Typography>
                                    ))
                                ) : (
                                    <Typography color="text.secondary" variant="body2">
                                        Hasn't entered a score
                                    </Typography>
                                )}
                            </Box>
                        </Box>
                    ))}
                </Stack>

                <Divider sx={{ my: 2 }} />

                <FormControl>
                    <FormLabel id="dispute-decision">Decision</FormLabel>
                    <RadioGroup
                        aria-labelledby="dispute-decision"
                        value={decision}
                        onChange={(e) => setDecision(e.target.value)}
                    >
                        {entries.map(
                            ({ player, submission }) =>
                                submission && (
                                    <FormControlLabel
                                        control={<Radio />}
                                        key={player.player_id}
                                        label={`Use ${player.first_name}'s score`}
                                        value={String(submission.submission_id)}
                                    />
                                ),
                        )}
                        <FormControlLabel
                            control={<Radio />}
                            label={
                                voided
                                    ? 'Keep it void: no points or rating change for either player'
                                    : 'Void the match: no points or rating change for either player'
                            }
                            value={VOID}
                        />
                    </RadioGroup>
                </FormControl>

                <FormGroup sx={{ mt: 2 }}>
                    <FormLabel>If it looks like cheating</FormLabel>
                    {entries.map(({ player }) => (
                        <FormControlLabel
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
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    disabled={!decision || resolve.isPending}
                    variant="contained"
                    onClick={handleSettle}
                >
                    {resolve.isPending ? 'Settling...' : 'Settle'}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
