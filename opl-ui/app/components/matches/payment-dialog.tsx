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
    Tab,
    Tabs,
    Typography,
} from '@mui/material'
import { QRCodeSVG } from 'qrcode.react'
import { useRef, useState } from 'react'

import { DEMO_MODE } from '~/lib/env'
import { useMatchPayments, usePaymentMethods, useReportPayment } from '~/lib/react-query'
import { useSnackbar } from '~/lib/snackbar'
import type { Match, Payment, Player } from '~/lib/types'
import { formatMatchWeek, parseUtc } from '~/lib/utils'
import { lightBlue } from '~/theme'

/** Tab names in the demo, matching the real dialog. */
const DEMO_NAMES = { cashapp: 'CashApp', venmo: 'Venmo', zelle: 'Zelle' } as const

/** How far a finger has to move sideways to count as a swipe, in pixels. */
const SWIPE_DISTANCE = 50

interface PaymentOption {
    key: 'cashapp' | 'venmo' | 'zelle'
    name: string
    /** Opens the payment in the app. Zelle has no such link. */
    url?: string
    qr: string
    caption: string
}

/** A scannable QR code on a white tile so it stays readable in dark mode. */
const QrTile: React.FC<{ value: string; caption: string; blurred?: boolean }> = ({ value, caption, blurred }) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, my: 1 }}>
        <Box sx={{ p: 1, bgcolor: '#fff', borderRadius: 1, lineHeight: 0, filter: blurred ? 'blur(6px)' : undefined }}>
            <QRCodeSVG level="M" marginSize={2} size={148} value={value} />
        </Box>
        <Typography color="text.secondary" textAlign="center" variant="caption">
            {caption}
        </Typography>
    </Box>
)

interface PaymentDialogProps {
    open: boolean
    onClose: () => void
    match: Match
    currentPlayer: Player
    /** The session's dues, in dollars. */
    dues: number
    opponentName?: string
}

const METHOD_NAMES: Record<string, string> = { cashapp: 'Cash App', venmo: 'Venmo', zelle: 'Zelle' }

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
        ['Paid with', payment.payment_method ? (METHOD_NAMES[payment.payment_method] ?? payment.payment_method) : null],
        ['Reported', formatWhen(payment.player_confirmed_at)],
        ['Confirmed', formatWhen(payment.admin_confirmed_at)],
    ]

    return (
        <Box sx={{ py: 1 }}>
            <Typography color="success.main" fontWeight={600} sx={{ mb: 2 }}>
                ✓ Your dues for this match have been paid and confirmed.
            </Typography>
            <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 3, rowGap: 1, m: 0 }}>
                {rows
                    .filter(([, value]) => value)
                    .map(([label, value]) => (
                        <Box key={label} sx={{ display: 'contents' }}>
                            <Typography color="text.secondary" component="dt">{label}</Typography>
                            <Typography component="dd" sx={{ m: 0 }}>{value}</Typography>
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
    const { data: methods, isLoading: methodsLoading, error: methodsError } = usePaymentMethods()
    const { data: payments, isLoading: paymentsLoading } = useMatchPayments(open ? match.match_id : 0)
    const reportPayment = useReportPayment()
    const isLoading = methodsLoading || paymentsLoading
    const cashAppUrl = methods?.cashapp && `https://cash.app/$${methods.cashapp}/${dues}`
    const venmoUrl =
        methods?.venmo && `https://venmo.com/${methods.venmo}?txn=pay&amount=${dues}&note=OPL+Dues`
    const zelleInfo = methods?.zelle

    const options: PaymentOption[] = []

    if (DEMO_MODE) {
        // The demo has no real accounts, so it shows the layout with a code that can't be scanned
        options.push(
            ...(['cashapp', 'venmo', 'zelle'] as const).map((key) => ({
                key,
                name: DEMO_NAMES[key],
                url: key === 'zelle' ? undefined : '#',
                qr: `csopl-demo-${key}`,
                caption: 'Payment links are turned off in the demo',
            })),
        )
    } else {

        if (cashAppUrl) {
            options.push({
                key: 'cashapp',
                name: 'CashApp',
                url: cashAppUrl,
                qr: cashAppUrl,
                caption: `Scan to pay $${dues} via CashApp`,
            })
        }

        if (venmoUrl) {
            options.push({
                key: 'venmo',
                name: 'Venmo',
                url: venmoUrl,
                qr: venmoUrl,
                caption: `Scan with your phone camera to pay $${dues} via Venmo`,
            })
        }

        if (zelleInfo) {
            options.push({
                key: 'zelle',
                name: 'Zelle',
                qr: zelleInfo,
                caption: 'Scan to copy the Zelle recipient',
            })
        }
    }

    const [selectedKey, setSelectedKey] = useState<PaymentOption['key'] | null>(null)
    const selected = options.find((option) => option.key === selectedKey) ?? options[0]
    const touchStartX = useRef(0)

    const handleTouchEnd = (e: React.TouchEvent) => {
        const distance = e.changedTouches[0].clientX - touchStartX.current

        if (Math.abs(distance) < SWIPE_DISTANCE) {return}

        const next = options[options.indexOf(selected) + (distance < 0 ? 1 : -1)]

        if (next) {setSelectedKey(next.key)}
    }

    const myPayment = payments?.find((p) => p.player_id === currentPlayer.player_id)

    const handleReport = async (method: string) => {
        try {
            await reportPayment.mutateAsync({ matchId: match.match_id, paymentMethod: method })
            showSnackbar("Payment reported — the admin will confirm once received.", 'success')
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
                        Your payment via <strong>{myPayment.payment_method}</strong> has been reported
                        and is awaiting admin confirmation.
                    </Typography>
                </Box>
            )
        }

        return (
            <Box>
                <Typography sx={{ mb: 2 }} variant="body2">
                    Send <strong>${dues}</strong> for league dues, then tap the button for the
                    method you used to notify the admin.
                </Typography>

                {selected ? (
                    <>
                        <Tabs
                            aria-label="Payment method"
                            sx={{ '& .MuiTabs-indicator': { bgcolor: lightBlue } }}
                            textColor="inherit"
                            value={selected.key}
                            variant="fullWidth"
                            onChange={(_, key) => setSelectedKey(key)}
                        >
                            {options.map((option) => (
                                <Tab
                                    key={option.key}
                                    label={option.name}
                                    sx={{ textTransform: 'none' }}
                                    value={option.key}
                                />
                            ))}
                        </Tabs>
                        <Box
                            sx={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                pt: 2,
                                touchAction: 'pan-y',
                            }}
                            onTouchEnd={handleTouchEnd}
                            onTouchStart={(e) => {
                                touchStartX.current = e.touches[0].clientX
                            }}
                        >
                            {selected.key === 'zelle' && (
                                <Typography sx={{ overflowWrap: 'anywhere' }} variant="body2">
                                    Send to <strong>{DEMO_MODE ? "the league's Zelle" : zelleInfo}</strong>
                                </Typography>
                            )}
                            <QrTile blurred={DEMO_MODE} caption={selected.caption} value={selected.qr} />
                            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                                {selected.url && (
                                    <Button
                                        disabled={DEMO_MODE}
                                        href={selected.url}
                                        rel="noopener noreferrer"
                                        size="small"
                                        target="_blank"
                                        variant="outlined"
                                    >
                                        Open {selected.name}
                                    </Button>
                                )}
                                <Button
                                    disabled={DEMO_MODE || reportPayment.isPending}
                                    size="small"
                                    variant="contained"
                                    onClick={() => handleReport(selected.key)}
                                >
                                    I&apos;ve Paid via {selected.name}
                                </Button>
                            </Box>
                        </Box>
                    </>
                ) : (
                    <Typography color="text.secondary" variant="body2">
                        {methodsError
                            ? "Couldn't load the payment options. Please try again."
                            : 'Payment info not configured. Contact the admin.'}
                    </Typography>
                )}
            </Box>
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
                                <Typography color="text.secondary" variant="caption">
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
