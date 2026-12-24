import { Box, Button, Typography } from '@mui/material'

import { formatWeekRange, parseUtc, type PendingPayment, type Player, useSnackbar } from '~/lib'
import { useConfirmPayment } from '~/lib/react-query'

import { Panel, PanelEmpty } from './panel'

const METHOD_NAMES: Record<string, string> = {
    cashapp: 'Cash App',
    venmo: 'Venmo',
    zelle: 'Zelle',
}

interface PaymentsToConfirmProps {
    /** Undefined while they load */
    payments?: PendingPayment[]
    /** Every player, removed ones too */
    players?: Player[]
}

/** Dues players say they sent, for an admin to confirm. */
export const PaymentsToConfirm: React.FC<PaymentsToConfirmProps> = ({ payments, players }) => {
    const confirmPayment = useConfirmPayment()
    const { showSnackbar } = useSnackbar()
    const isLoading = !payments || !players

    const getName = (id: number | null) => {
        const player = players?.find((p) => p.player_id === id)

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
        <Panel
            id="payments"
            title={`Payments to Confirm${payments?.length ? ` (${payments.length})` : ''}`}
        >
            {isLoading || payments.length === 0 ? (
                <PanelEmpty loading={isLoading}>No payments waiting.</PanelEmpty>
            ) : (
                <Box component="ul" sx={{ m: 0, mt: 1.5, p: 0, listStyle: 'none' }}>
                    {payments.map((payment) => (
                        <Box
                            component="li"
                            key={`${payment.match_id}-${payment.player_id}`}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1.5,
                                minHeight: 74,
                                py: 1.5,
                                borderTop: 1,
                                borderColor: 'divider',
                            }}
                        >
                            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                <Typography>
                                    <strong>{getName(payment.player_id)}</strong> sent{' '}
                                    {describe(payment)}
                                </Typography>
                                <Typography color="text.secondary" variant="body2">
                                    vs {getName(payment.opponent_id)},{' '}
                                    <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                                        {formatWeekRange(payment.scheduled_date)}
                                    </Box>
                                </Typography>
                            </Box>
                            <Button
                                aria-label={`Confirm $${payment.amount} from ${getName(payment.player_id)}`}
                                disabled={confirmPayment.isPending}
                                sx={{ flexShrink: 0, minHeight: 48 }}
                                variant="outlined"
                                onClick={() => handleConfirm(payment)}
                            >
                                Confirm
                            </Button>
                        </Box>
                    ))}
                </Box>
            )}
        </Panel>
    )
}
