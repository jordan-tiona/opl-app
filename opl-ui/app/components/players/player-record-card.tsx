import {
    Box,
    Button,
    Chip,
    CircularProgress,
    Stack,
    Typography,
} from '@mui/material'

import { SectionCard } from '~/components/common'
import { describeRecord, formatDay, strikeState, useSnackbar } from '~/lib'
import { usePlayerRecord, useRemoveStrike } from '~/lib/react-query'

/** For an admin: how often a player's scores have been disputed, and their strikes. */
export const PlayerRecordCard: React.FC<{ playerId: number }> = ({ playerId }) => {
    const { data: record } = usePlayerRecord(playerId)
    const removeStrike = useRemoveStrike()
    const { showSnackbar } = useSnackbar()

    const handleRemove = async (strikeId: number) => {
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

    return (
        <SectionCard component="section">
                <Typography gutterBottom component="h2" variant="h5">
                    Disputes and Strikes
                </Typography>
                {!record ? (
                    <CircularProgress size={24} />
                ) : (
                    <>
                        <Typography color="text.secondary">
                            {describeRecord(record)}. Strikes last six months.
                        </Typography>
                        <Stack spacing={1.5} sx={{ mt: record.strikes.length ? 2 : 0 }}>
                            {record.strikes.map((strike) => {
                                const state = strikeState(strike)

                                return (
                                    <Box
                                        key={strike.strike_id}
                                        sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}
                                    >
                                        <Chip
                                            color={state === 'Active' ? 'error' : 'default'}
                                            label={state}
                                            size="small"
                                        />
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography variant="body2">{strike.reason}</Typography>
                                            <Typography color="text.secondary" variant="caption">
                                                Given {formatDay(strike.given_at)}
                                                {strike.given_by_user_id === null &&
                                                    ' automatically'}
                                                {state === 'Active' &&
                                                    `, expires ${formatDay(strike.expires_at)}`}
                                            </Typography>
                                        </Box>
                                        {state === 'Active' && (
                                            <Button
                                                color="error"
                                                disabled={removeStrike.isPending}
                                                sx={{ minHeight: 44 }}
                                                variant="outlined"
                                                onClick={() => handleRemove(strike.strike_id)}
                                            >
                                                Remove
                                            </Button>
                                        )}
                                    </Box>
                                )
                            })}
                        </Stack>
                    </>
                )}
        </SectionCard>
    )
}
