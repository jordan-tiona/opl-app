import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material'
import { QRCodeSVG } from 'qrcode.react'
import { useRef, useState } from 'react'

import { PageTabs } from '~/components/common'
import { DEMO_MODE, PAYMENT_NAMES, type PaymentName, paymentNameOf, type Player } from '~/lib'
import { usePaymentMethods } from '~/lib/react-query'

import { PaymentNameDialog } from './payment-name-dialog'

/** Tab names in the demo, matching the real dialog. */
const DEMO_NAMES = { cashapp: 'Cash App', venmo: 'Venmo', zelle: 'Zelle' } as const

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
        <Box sx={{ p: 1, bgcolor: '#fff', borderRadius: 3, lineHeight: 0, filter: blurred ? 'blur(6px)' : undefined }}>
            <QRCodeSVG level="M" marginSize={2} size={148} value={value} />
        </Box>
        <Typography color="text.secondary" textAlign="center" variant="caption">
            {caption}
        </Typography>
    </Box>
)

interface PaymentOptionsProps {
    /** Who's paying */
    player: Player
    /** In dollars */
    amount: number
    /** What it's for, e.g. "league dues" */
    what: string
    /** Filled in as the payment's note */
    note: string
    isReporting: boolean
    onReport: (method: PaymentOption['key']) => void
}

/** The ways to pay, each with a code to scan and a button to say it's been sent. */
export const PaymentOptions: React.FC<PaymentOptionsProps> = ({
    player,
    amount,
    what,
    note,
    isReporting,
    onReport,
}) => {
    const { data: methods, isLoading, error } = usePaymentMethods()
    const cashAppUrl = methods?.cashapp && `https://cash.app/$${methods.cashapp}/${amount}`
    const venmoUrl =
        methods?.venmo && `https://venmo.com/${methods.venmo}?txn=pay&amount=${amount}&note=${encodeURIComponent(note)}`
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
                name: 'Cash App',
                url: cashAppUrl,
                qr: cashAppUrl,
                caption: `Scan to pay $${amount} via Cash App`,
            })
        }

        if (venmoUrl) {
            options.push({
                key: 'venmo',
                name: 'Venmo',
                url: venmoUrl,
                qr: venmoUrl,
                caption: `Scan with your phone camera to pay $${amount} via Venmo`,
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
    // Set while asking for the name they paid from
    const [missingName, setMissingName] = useState<PaymentName | null>(null)

    const handlePaid = () => {
        if (paymentNameOf(player, selected.key)) {
            onReport(selected.key)
        } else {
            setMissingName(PAYMENT_NAMES.find((n) => n.method === selected.key)!)
        }
    }

    const handleTouchEnd = (e: React.TouchEvent) => {
        const distance = e.changedTouches[0].clientX - touchStartX.current

        if (Math.abs(distance) < SWIPE_DISTANCE) {return}

        const next = options[options.indexOf(selected) + (distance < 0 ? 1 : -1)]

        if (next) {setSelectedKey(next.key)}
    }

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
            </Box>
        )
    }

    return (
        <Box>
            <Typography sx={{ mb: 2 }}>
                Send <strong>${amount}</strong> for {what}, then tap{' '}
                <strong>I&apos;ve Paid</strong> so the admin knows to look for it.
            </Typography>

            {selected ? (
                <>
                    <PageTabs
                        fullWidth
                        label="Payment method"
                        tabs={options.map(({ key, name }) => ({ value: key, label: name }))}
                        value={selected.key}
                        onChange={setSelectedKey}
                    />
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            touchAction: 'pan-y',
                        }}
                        onTouchEnd={handleTouchEnd}
                        onTouchStart={(e) => {
                            touchStartX.current = e.touches[0].clientX
                        }}
                    >
                        {selected.key === 'zelle' && (
                            <Typography sx={{ overflowWrap: 'anywhere' }}>
                                Send to <strong>{DEMO_MODE ? "the league's Zelle" : zelleInfo}</strong>
                            </Typography>
                        )}
                        <QrTile blurred={DEMO_MODE} caption={selected.caption} value={selected.qr} />
                        <Stack spacing={1.25} sx={{ width: '100%', mt: 1.5 }}>
                            {selected.url && (
                                <Button
                                    disabled={DEMO_MODE}
                                    href={selected.url}
                                    rel="noopener noreferrer"
                                    size="large"
                                    target="_blank"
                                    variant="outlined"
                                >
                                    Open {selected.name}
                                </Button>
                            )}
                            <Button
                                disabled={DEMO_MODE || isReporting}
                                size="large"
                                variant="contained"
                                onClick={handlePaid}
                            >
                                I&apos;ve Paid via {selected.name}
                            </Button>
                        </Stack>
                    </Box>
                </>
            ) : (
                <Typography color="text.secondary" variant="body2">
                    {error
                        ? "Couldn't load the payment options. Please try again."
                        : 'Payment info not configured. Contact the admin.'}
                </Typography>
            )}

            {missingName && (
                <PaymentNameDialog
                    paymentName={missingName}
                    player={player}
                    onClose={() => setMissingName(null)}
                    onSaved={() => {
                        setMissingName(null)
                        onReport(missingName.method)
                    }}
                />
            )}
        </Box>
    )
}
