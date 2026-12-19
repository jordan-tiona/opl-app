import { Box, Button, Card, Divider, Stack, Typography } from '@mui/material'

import { useConfirmPayment, usePendingPayments } from '~/lib/react-query'
import { useSnackbar } from '~/lib/snackbar'
import type { PendingPayment, Player } from '~/lib/types'
import { formatMatchWeek, parseUtc } from '~/lib/utils'

const METHOD_NAMES: Record<string, string> = {
    cashapp: 'Cash App',
    venmo: 'Venmo',
    zelle: 'Zelle',
}

/** Dues players say they sent, for an admin to confirm. Shows nothing when there are none. */
export const PendingPayments: React.FC<{ players: Player[] }> = ({ players }) => {
    const { data: payments } = usePendingPayments()
    const confirmPayment = useConfirmPayment()
    const { showSnackbar } = useSnackbar()

    if (!payments?.length) {
        return null
    }

    const getName = (id: number | null) => {
        const player = players.find((p) => p.player_id === id)

        return player ? `${player.first_name} ${player.last_name}` : `Player #${id}`
    }

    const describe = (payment: PendingPayment) => {
        const method = METHOD_NAMES[payment.payment_method ?? ''] ?? 'an unknown method'
        const sent =
            payment.player_confirmed_at &&
            parseUtc(payment.player_confirmed_at).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
            })

        return `$${payment.amount} by ${method}${sent ? ` on ${sent}` : ''}`
    }

    const handleConfirm = async ({ match_id, player_id }: PendingPayment) => {
        try {
            await confirmPayment.mutateAsync({ matchId: match_id, playerId: player_id })
            showSnackbar('Payment confirmed', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to confirm payment', 'error')
        }
    }

    return (
        <Box sx={{ mt: 4 }}>
            <Typography gutterBottom variant="h5">
                Payments to Confirm ({payments.length})
            </Typography>
            <Card>
                <Stack divider={<Divider />}>
                    {payments.map((payment) => (
                        <Box
                            key={`${payment.match_id}-${payment.player_id}`}
                            sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 2, py: 1.5 }}
                        >
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography>
                                    <strong>{getName(payment.player_id)}</strong> sent {describe(payment)}
                                </Typography>
                                <Typography color="text.secondary" variant="body2">
                                    vs. {getName(payment.opponent_id)}, {formatMatchWeek(payment.scheduled_date)}
                                </Typography>
                            </Box>
                            <Button
                                disabled={confirmPayment.isPending}
                                size="small"
                                variant="contained"
                                onClick={() => handleConfirm(payment)}
                            >
                                Confirm
                            </Button>
                        </Box>
                    ))}
                </Stack>
            </Card>
        </Box>
    )
}
