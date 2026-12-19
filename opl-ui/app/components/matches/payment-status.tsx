import { Box, Button, Chip, Divider, Stack, Typography } from '@mui/material'

import { useAuth } from '~/lib/auth'
import { useConfirmPayment, useMatchPayments } from '~/lib/react-query'
import { useSnackbar } from '~/lib/snackbar'
import type { Match, Player } from '~/lib/types'

interface PaymentStatusProps {
    match: Match
    players: Player[]
}

/** Lets an admin see and confirm both players' dues. Shows nothing until one is reported. */
export const PaymentStatus: React.FC<PaymentStatusProps> = ({ match, players }) => {
    const { user } = useAuth()
    const { showSnackbar } = useSnackbar()
    const confirmPayment = useConfirmPayment()
    const enabled = !!user?.is_admin && !match.completed && !match.is_bye
    const { data: payments } = useMatchPayments(enabled ? match.match_id : 0)

    if (!enabled || !payments?.length) {
        return null
    }

    const handleConfirm = async (playerId: number) => {
        try {
            await confirmPayment.mutateAsync({ matchId: match.match_id, playerId })
            showSnackbar('Payment confirmed', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to confirm payment', 'error')
        }
    }

    const renderStatus = (playerId: number) => {
        const payment = payments.find((p) => p.player_id === playerId)

        if (!payment || payment.status === 'unpaid') {
            return <Chip color="default" label="Unpaid" size="small" />
        }

        if (payment.status === 'confirmed') {
            return <Chip color="success" label="Confirmed" size="small" />
        }

        return (
            <>
                <Chip
                    color="warning"
                    label={`Pending (${payment.payment_method ?? 'unknown'})`}
                    size="small"
                />
                <Button
                    disabled={confirmPayment.isPending}
                    size="small"
                    variant="contained"
                    onClick={() => handleConfirm(playerId)}
                >
                    Confirm Payment
                </Button>
            </>
        )
    }

    return (
        <>
            <Divider sx={{ my: 2 }} />
            <Typography fontWeight={600} sx={{ mb: 1 }} variant="subtitle2">
                Payment Status
            </Typography>
            <Stack spacing={1}>
                {[match.player1_id, match.player2_id]
                    .filter((id) => id !== null)
                    .map((id) => {
                        const player = players.find((p) => p.player_id === id)

                        return (
                            <Box
                                key={id}
                                sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
                            >
                                <Typography sx={{ minWidth: 160 }} variant="body2">
                                    {player ? `${player.first_name} ${player.last_name}` : `Player #${id}`}
                                </Typography>
                                {renderStatus(id)}
                            </Box>
                        )
                    })}
            </Stack>
        </>
    )
}
