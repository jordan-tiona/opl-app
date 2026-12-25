import { Box, Button, Typography } from '@mui/material'

import { CheckIcon } from '~/components/icons'
import { formatPaymentMethod, type Match, paymentNameOf, type Player, useAuth, useSnackbar } from '~/lib'
import { useConfirmPayment, useMatchPayments } from '~/lib/react-query'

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
            return <Typography color="text.secondary">Not paid yet</Typography>
        }

        if (payment.status === 'confirmed') {
            return (
                <Box sx={{ display: 'flex', gap: 0.75, color: 'success.main', fontWeight: 600 }}>
                    <CheckIcon fontSize="small" />
                    Confirmed
                </Box>
            )
        }

        const from = paymentNameOf(
            players.find((p) => p.player_id === playerId),
            payment.payment_method,
        )

        return (
            <>
                <Typography color="text.secondary">
                    Sent by {formatPaymentMethod(payment.payment_method)}
                    {from && ` from ${from}`}
                </Typography>
                <Button
                    disabled={confirmPayment.isPending}
                    sx={{ minHeight: 44 }}
                    variant="outlined"
                    onClick={() => handleConfirm(playerId)}
                >
                    Confirm
                </Button>
            </>
        )
    }

    return (
        <div>
            <Typography component="h3" sx={{ mb: 0.5 }} variant="h6">
                Dues
            </Typography>
            {[match.player1_id, match.player2_id]
                .filter((id) => id !== null)
                .map((id) => {
                    const player = players.find((p) => p.player_id === id)

                    return (
                        <Box
                            key={id}
                            sx={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                columnGap: 1.5,
                                minHeight: 52,
                            }}
                        >
                            <Typography fontWeight={600} sx={{ minWidth: 160 }}>
                                {player
                                    ? `${player.first_name} ${player.last_name}`
                                    : `Player #${id}`}
                            </Typography>
                            {renderStatus(id)}
                        </Box>
                    )
                })}
        </div>
    )
}
