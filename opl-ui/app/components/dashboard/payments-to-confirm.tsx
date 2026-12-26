import { Button, Typography } from '@mui/material'

import {
    formatPaymentMethod,
    formatWeekRange,
    parseUtc,
    paymentNameOf,
    type PendingBuyIn,
    type PendingPayment,
    type Player,
    useSnackbar,
} from '~/lib'
import { useConfirmBuyIn, useConfirmPayment } from '~/lib/react-query'

import { Panel, PanelEmpty } from './panel'
import { NoWrap, PaymentList, PaymentRow, PaymentText } from './payments-to-confirm.styles'

interface PaymentsToConfirmProps {
    /** Undefined while they load */
    payments?: PendingPayment[]
    buyIns?: PendingBuyIn[]
    /** Every player, removed ones too */
    players?: Player[]
}

/** e.g. "$10 by Venmo on Dec 24" */
const describe = ({
    amount,
    payment_method,
    player_confirmed_at,
}: Pick<PendingPayment, 'amount' | 'payment_method' | 'player_confirmed_at'>): string => {
    const sent =
        player_confirmed_at &&
        parseUtc(player_confirmed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

    return `$${amount} by ${formatPaymentMethod(payment_method)}${sent ? ` on ${sent}` : ''}`
}

/** Dues and buy-ins players say they sent, for an admin to confirm. */
export const PaymentsToConfirm: React.FC<PaymentsToConfirmProps> = ({
    payments,
    buyIns,
    players,
}) => {
    const confirmPayment = useConfirmPayment()
    const confirmBuyIn = useConfirmBuyIn()
    const { showSnackbar } = useSnackbar()
    const isLoading = !payments || !buyIns || !players
    const count = (payments?.length ?? 0) + (buyIns?.length ?? 0)

    const findPlayer = (id: number | null) => players?.find((p) => p.player_id === id)

    const getName = (id: number | null) => {
        const player = findPlayer(id)

        return player ? `${player.first_name} ${player.last_name}` : `Player #${id}`
    }

    const handleConfirm = async (confirm: () => Promise<unknown>) => {
        try {
            await confirm()
            showSnackbar('Payment confirmed', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to confirm payment', 'error')
        }
    }

    const rows = [
        ...(buyIns ?? []).map((buyIn) => ({
            key: `buy-in-${buyIn.session_id}-${buyIn.player_id}`,
            name: buyIn.player_name,
            from: paymentNameOf(findPlayer(buyIn.player_id), buyIn.payment_method),
            payment: buyIn,
            detail: <>Buy-in for {buyIn.session_name ?? 'their first session'}</>,
            confirm: () =>
                confirmBuyIn.mutateAsync({
                    sessionId: buyIn.session_id,
                    playerId: buyIn.player_id,
                }),
        })),
        ...(payments ?? []).map((payment) => ({
            key: `${payment.match_id}-${payment.player_id}`,
            name: getName(payment.player_id),
            from: paymentNameOf(findPlayer(payment.player_id), payment.payment_method),
            payment,
            detail: (
                <>
                    vs {getName(payment.opponent_id)},{' '}
                    <NoWrap>{formatWeekRange(payment.scheduled_date)}</NoWrap>
                </>
            ),
            confirm: () =>
                confirmPayment.mutateAsync({
                    matchId: payment.match_id,
                    playerId: payment.player_id,
                }),
        })),
    ]

    return (
        <Panel id="payments" title={`Payments to Confirm${count ? ` (${count})` : ''}`}>
            {isLoading || count === 0 ? (
                <PanelEmpty loading={isLoading}>No payments waiting.</PanelEmpty>
            ) : (
                <PaymentList>
                    {rows.map(({ key, name, from, payment, detail, confirm }) => (
                        <PaymentRow key={key}>
                            <PaymentText>
                                <Typography>
                                    <strong>{name}</strong> sent {describe(payment)}
                                </Typography>
                                {from && <Typography variant="body2">From {from}</Typography>}
                                <Typography color="text.secondary" variant="body2">
                                    {detail}
                                </Typography>
                            </PaymentText>
                            <Button
                                aria-label={`Confirm $${payment.amount} from ${name}`}
                                disabled={confirmPayment.isPending || confirmBuyIn.isPending}
                                sx={{ flexShrink: 0, minHeight: 48 }}
                                variant="outlined"
                                onClick={() => handleConfirm(confirm)}
                            >
                                Confirm
                            </Button>
                        </PaymentRow>
                    ))}
                </PaymentList>
            )}
        </Panel>
    )
}
