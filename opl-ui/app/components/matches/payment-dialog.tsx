import {
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Typography,
} from '@mui/material'

import { CheckCircleIcon } from '~/components/icons'
import {
    formatMatchWeek,
    formatPaymentMethod,
    type Match,
    parseUtc,
    type Payment,
    type Player,
    useSnackbar,
} from '~/lib'
import { useMatchPayments, useReportPayment } from '~/lib/react-query'

import { PaymentOptions } from './payment-options'

interface PaymentDialogProps {
    open: boolean
    onClose: () => void
    match: Match
    currentPlayer: Player
    /** The session's dues, in dollars. */
    dues: number
    opponentName?: string
}

const formatWhen = (timestamp: string | null) =>
    timestamp
        ? parseUtc(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : null

/** What a player sees once their dues are confirmed. */
const Receipt: React.FC<{ payment: Payment; match: Match; opponentName?: string }> = ({
    payment,
    match,
    opponentName,
}) => {
    const rows: [string, string | null][] = [
        ['Match', `${formatMatchWeek(match.scheduled_date)}${opponentName ? ` vs. ${opponentName}` : ''}`],
        ['Amount', `$${payment.amount}`],
        ['Paid with', payment.payment_method ? formatPaymentMethod(payment.payment_method) : null],
        ['Reported', formatWhen(payment.player_confirmed_at)],
        ['Confirmed', formatWhen(payment.admin_confirmed_at)],
    ]

    return (
        <Box sx={{ py: 1 }}>
            <Box sx={{ display: 'flex', gap: 1.25, mb: 2.5 }}>
                <CheckCircleIcon color="success" sx={{ fontSize: 22, mt: '1px' }} />
                <Typography fontWeight={600}>
                    {payment.payment_method === 'buy_in'
                        ? 'Your buy-in covered the dues for this match.'
                        : 'Your dues for this match have been paid and confirmed.'}
                </Typography>
            </Box>
            <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 3, rowGap: 1, m: 0 }}>
                {rows
                    .filter(([, value]) => value)
                    .map(([label, value]) => (
                        <Box key={label} sx={{ display: 'contents' }}>
                            <Typography color="text.secondary" component="dt">{label}</Typography>
                            <Typography component="dd" fontWeight={600} sx={{ m: 0 }}>{value}</Typography>
                        </Box>
                    ))}
            </Box>
        </Box>
    )
}

export const PaymentDialog: React.FC<PaymentDialogProps> = ({
    open,
    onClose,
    match,
    currentPlayer,
    dues,
    opponentName,
}) => {
    const { showSnackbar } = useSnackbar()
    const { data: payments, isLoading } = useMatchPayments(open ? match.match_id : 0)
    const reportPayment = useReportPayment()

    const myPayment = payments?.find((p) => p.player_id === currentPlayer.player_id)

    const handleReport = async (method: string) => {
        try {
            await reportPayment.mutateAsync({ matchId: match.match_id, paymentMethod: method })
            showSnackbar('Payment reported. The admin will confirm it once it arrives.', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to report payment', 'error')
        }
    }

    const paymentStatusChip = () => {
        if (!myPayment || myPayment.status === 'unpaid') {return null}

        return (
            <Chip
                color={myPayment.status === 'confirmed' ? 'success' : 'warning'}
                label={myPayment.status === 'confirmed' ? 'Confirmed' : 'Pending Admin Confirmation'}
                size="small"
            />
        )
    }

    const renderPaymentOptions = () => {
        if (myPayment?.status === 'confirmed') {
            return <Receipt match={match} opponentName={opponentName} payment={myPayment} />
        }

        if (myPayment?.status === 'player_pending') {
            return (
                <Box sx={{ py: 2 }}>
                    <Typography color="text.secondary">
                        You reported paying with{' '}
                        <strong>
                            {formatPaymentMethod(myPayment.payment_method)}
                        </strong>
                        . The admin will confirm it once it arrives.
                    </Typography>
                </Box>
            )
        }

        return (
            <PaymentOptions
                amount={dues}
                isReporting={reportPayment.isPending}
                note="OPL Dues"
                player={currentPlayer}
                what="league dues"
                onReport={handleReport}
            />
        )
    }

    return (
        <Dialog fullWidth maxWidth="sm" open={open} onClose={onClose}>
            <DialogTitle>
                {myPayment?.status === 'confirmed' ? 'Dues Receipt' : 'Pay Dues'}
                {myPayment?.status === 'player_pending' && (
                    <Box component="span" sx={{ ml: 1 }}>{paymentStatusChip()}</Box>
                )}
                {myPayment?.status !== 'confirmed' && (
                    <Typography color="text.secondary" variant="body2">
                        {formatMatchWeek(match.scheduled_date)}
                        {opponentName && ` vs. ${opponentName}`}
                    </Typography>
                )}
            </DialogTitle>
            <DialogContent>
                {isLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                        <CircularProgress />
                    </Box>
                ) : (
                    <Box>
                        {renderPaymentOptions()}
                        {!match.completed && (
                            <>
                                <Divider sx={{ my: 2 }} />
                                <Typography color="text.secondary" variant="body2">
                                    Both players must pay and have their payments confirmed before the match
                                    is officially scored and ratings update.
                                </Typography>
                            </>
                        )}
                    </Box>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Close</Button>
            </DialogActions>
        </Dialog>
    )
}
