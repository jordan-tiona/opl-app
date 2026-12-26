import { Alert, Button, CircularProgress, Typography } from '@mui/material'
import { useState } from 'react'

import { DeleteConfirmDialog, SectionCard } from '~/components/common'
import { CheckIcon } from '~/components/icons'
import { formatPaymentMethod, paymentNameOf, type PlayerBuyIn, useSnackbar } from '~/lib'
import { useAllPlayers, useConfirmBuyIn, useSessionBuyIns } from '~/lib/react-query'

import { Paid, Row, Rows, RowText } from './buy-in-list.styles'

// What still needs doing comes first
const ORDER: PlayerBuyIn['status'][] = ['player_pending', 'unpaid', 'confirmed']

/**
 * For an admin: which of a session's new players have paid to join. With null, the ones who aren't
 * in a session yet, to see who's playing before making divisions.
 */
export const BuyInList: React.FC<{ sessionId: number | null }> = ({ sessionId }) => {
    const { data: buyIns, error } = useSessionBuyIns(sessionId)
    const { data: players } = useAllPlayers()
    const confirmBuyIn = useConfirmBuyIn()
    const { showSnackbar } = useSnackbar()
    const [marking, setMarking] = useState<PlayerBuyIn | null>(null)

    const handleConfirm = async ({ player_id, player_name }: PlayerBuyIn) => {
        try {
            await confirmBuyIn.mutateAsync({ sessionId, playerId: player_id })
            showSnackbar(`${player_name}'s buy-in is paid`, 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to confirm payment', 'error')
        } finally {
            setMarking(null)
        }
    }

    if (error) {
        return <Alert severity="error">Failed to load the buy-ins: {error.message}</Alert>
    }

    if (!buyIns) {
        return <CircularProgress />
    }

    const sorted = [...buyIns].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))
    const paid = buyIns.filter((b) => b.status === 'confirmed').length

    const nobody =
        sessionId === null
            ? 'No players are waiting for a session. Once they are in one, their buy-ins are on its page.'
            : "No new players yet. Players who joined with an earlier session don't pay again."

    // e.g. "Sent $20 by Venmo from @sam-k"
    const describeSent = ({ amount, payment_method, player_id }: PlayerBuyIn) => {
        const from = paymentNameOf(
            players?.find((p) => p.player_id === player_id),
            payment_method,
        )

        return `Sent $${amount} by ${formatPaymentMethod(payment_method)}${from && ` from ${from}`}`
    }

    const renderStatus = (buyIn: PlayerBuyIn) => {
        switch (buyIn.status) {
            case 'confirmed':
                return (
                    <Paid>
                        <CheckIcon fontSize="small" />
                        Paid
                    </Paid>
                )
            case 'player_pending':
                return (
                    <Button
                        aria-label={`Confirm $${buyIn.amount} from ${buyIn.player_name}`}
                        disabled={confirmBuyIn.isPending}
                        sx={{ minHeight: 44 }}
                        variant="contained"
                        onClick={() => handleConfirm(buyIn)}
                    >
                        Confirm
                    </Button>
                )
            default:
                return (
                    <Button
                        aria-label={`Mark ${buyIn.player_name} as paid`}
                        sx={{ minHeight: 44 }}
                        variant="outlined"
                        onClick={() => setMarking(buyIn)}
                    >
                        Mark as Paid
                    </Button>
                )
        }
    }

    return (
        <SectionCard component="section">
            <Typography component="h2" variant="h5">
                Buy-Ins
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                {buyIns.length === 0
                    ? nobody
                    : `${paid} of ${buyIns.length} new ${buyIns.length === 1 ? 'player has' : 'players have'} paid`}
            </Typography>
            {sessionId === null && buyIns.length > 0 && (
                <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                    They aren't in a session yet. What they pay counts for the first one they play in.
                </Typography>
            )}
            <Rows>
                {sorted.map((buyIn) => (
                    <Row key={buyIn.player_id}>
                        <RowText>
                            <Typography fontWeight={600}>{buyIn.player_name}</Typography>
                            {buyIn.status === 'player_pending' && (
                                <Typography color="text.secondary" variant="body2">
                                    {describeSent(buyIn)}
                                </Typography>
                            )}
                        </RowText>
                        {renderStatus(buyIn)}
                    </Row>
                ))}
            </Rows>
            <DeleteConfirmDialog
                confirmColor="primary"
                confirmLabel="Mark as Paid"
                description={`Only do this once you have their $${marking?.amount}, in cash for example. It can't be undone here.`}
                isPending={confirmBuyIn.isPending}
                open={!!marking}
                title={`Mark ${marking?.player_name} as paid?`}
                onClose={() => setMarking(null)}
                onConfirm={() => marking && handleConfirm(marking)}
            />
        </SectionCard>
    )
}
