import { Alert, Button, Typography } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import { PaymentOptions } from '~/components/matches'
import { formatPaymentMethod, type Player, useSnackbar } from '~/lib'
import { useMyBuyIn, useReportBuyIn } from '~/lib/react-query'

import { BuyInSection } from './buy-in-card.styles'

/** e.g. "Monday, February 8" */
const formatDueDate = (date: string): string =>
    // A date without a time is read as UTC, which is the day before here
    new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
    })

/** Asks a new player for their buy-in, and says when it's arrived. Nothing for anyone else. */
export const BuyInCard: React.FC<{ player: Player }> = ({ player }) => {
    const { data: buyIn } = useMyBuyIn()
    const report = useReportBuyIn()
    const { showSnackbar } = useSnackbar()
    const [open, setOpen] = useState(false)

    if (!buyIn) {
        return null
    }

    const { amount, due_date, payment_method, session_id, session_name, status } = buyIn

    if (status === 'waived') {
        return (
            <Alert severity="success" sx={{ mb: 2.5 }}>
                Your buy-in is waived, so you&apos;re in for{' '}
                {session_name ?? 'the first session you play in'}. You pay dues for each match,
                including your final two. Your matches show here once they&apos;re scheduled.
            </Alert>
        )
    }

    if (status !== 'unpaid') {
        return (
            <Alert severity={status === 'confirmed' ? 'success' : 'info'} sx={{ mb: 2.5 }}>
                {status === 'confirmed'
                    ? `Your $${amount} buy-in is paid, so you're in for ${session_name ?? 'the first session you play in'}. Your matches show here once they're scheduled.`
                    : `You sent your $${amount} buy-in by ${formatPaymentMethod(payment_method)}. The admin will confirm it once it arrives.`}
            </Alert>
        )
    }

    const handleReport = async (paymentMethod: string) => {
        try {
            await report.mutateAsync({ sessionId: session_id, paymentMethod })
            setOpen(false)
            showSnackbar('Payment reported. The admin will confirm it once it arrives.', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to report payment', 'error')
        }
    }

    return (
        <>
            <BuyInSection aria-labelledby="buy-in-title" component="section">
                <Typography component="h2" id="buy-in-title" variant="h4">
                    Pay ${amount} to join {session_name ?? 'CSOPL'}
                </Typography>
                <Typography>
                    {due_date && (
                        <>
                            It's due by <strong>{formatDueDate(due_date)}</strong>.{' '}
                        </>
                    )}
                    It covers your dues for your final two matches of{' '}
                    {session_name ? 'the session' : 'the first session you play in'}.
                </Typography>
                <Button size="large" variant="contained" onClick={() => setOpen(true)}>
                    Pay ${amount}
                </Button>
            </BuyInSection>
            {open && (
                <SheetDialog
                    maxWidth="sm"
                    subtitle={session_name ?? 'For the first session you play in'}
                    title="Pay Your Buy-In"
                    onClose={() => setOpen(false)}
                >
                    <PaymentOptions
                        amount={amount}
                        isReporting={report.isPending}
                        note="CSOPL Buy-In"
                        player={player}
                        what="your buy-in"
                        onReport={handleReport}
                    />
                    <Typography color="text.secondary" variant="body2">
                        If you quit or are removed before your final two matches of the session, or
                        one of them isn't played, what's left goes into the prize pool.
                    </Typography>
                </SheetDialog>
            )}
        </>
    )
}
