import ChatIcon from '@mui/icons-material/Chat'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import EditIcon from '@mui/icons-material/Edit'
import ErrorIcon from '@mui/icons-material/Error'
import PaidIcon from '@mui/icons-material/Paid'
import PaymentsIcon from '@mui/icons-material/Payments'
import ScheduleIcon from '@mui/icons-material/Schedule'
import {
    Badge,
    Box,
    Card,
    CardContent,
    CircularProgress,
    ClickAwayListener,
    IconButton,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import { cloneElement, type ReactElement, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { PaymentDialog } from '~/components/matches/payment-dialog'
import { MatchChatDialog } from '~/components/messages'
import { useMatchChats } from '~/lib/react-query'
import type { Match, Payment, Player, Session } from '~/lib/types'
import { getMatchWeight, isChatOpen, isMatchWeek } from '~/lib/utils'
import { lightBlue } from '~/theme'

/** A couple of pixels bigger than MUI's small icons, so they're easier to tap. */
const ICON_SIZE = 22

const cloneIcon = (icon: ReactElement, color?: ChipColor) =>
    cloneElement(icon as ReactElement<{ sx?: object; color?: string }>, { sx: { fontSize: ICON_SIZE }, color })

/** How long a tapped status icon keeps its name showing. */
const TAP_TOOLTIP_MS = 3000

/** An icon that only shows a status. Hovering names it, and so does tapping it on a phone. */
const StatusIcon: React.FC<{ label: string; children: ReactElement }> = ({ label, children }) => {
    const [open, setOpen] = useState(false)
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

    useEffect(() => () => clearTimeout(timer.current), [])

    const showForAWhile = () => {
        setOpen(true)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setOpen(false), TAP_TOOLTIP_MS)
    }

    return (
        <ClickAwayListener onClickAway={() => setOpen(false)}>
            <Tooltip
                disableTouchListener
                open={open}
                title={label}
                onClose={() => setOpen(false)}
                onOpen={() => setOpen(true)}
            >
                <Box
                    aria-label={label}
                    component="span"
                    role="img"
                    sx={{ display: 'inline-flex', p: '5px', cursor: 'default' }}
                    onClick={showForAWhile}
                >
                    {children}
                </Box>
            </Tooltip>
        </ClickAwayListener>
    )
}

interface UpcomingMatchesProps {
    matches: Match[]
    player: Player
    players?: Player[]
    payments?: Payment[]
    sessions?: Session[]
    isLoading: boolean
}

type ChipColor = 'default' | 'info' | 'success' | 'warning' | 'error'

/** One thing to show about a match: a status, a button, or a status you can tap. */
interface MatchItem {
    key: string
    label: string
    icon: ReactElement
    color: ChipColor
    onClick?: () => void
    /** A red dot, for unread messages. */
    dot?: boolean
}

export const UpcomingMatches: React.FC<UpcomingMatchesProps> = ({
    matches,
    player,
    players,
    payments,
    sessions,
    isLoading,
}) => {
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    const navigate = useNavigate()
    const [paymentDialogMatch, setPaymentDialogMatch] = useState<Match | null>(null)
    const [chatMatchId, setChatMatchId] = useState<number | null>(null)
    const { data: chats } = useMatchChats()

    const getPlayerById = (id: number | null) => players?.find((p) => p.player_id === id)

    const getPlayerName = (id: number | null) => {
        const p = getPlayerById(id)

        return p ? `${p.first_name} ${p.last_name}` : `Player #${id}`
    }

    const getMyPayment = (matchId: number) =>
        payments?.find((p) => p.match_id === matchId && p.player_id === player.player_id)

    const getSessionDues = (match: Match) =>
        sessions?.find((s) => s.session_id === match.session_id)?.dues ?? 10

    const getItems = (match: Match): MatchItem[] => {
        if (match.is_bye) {return []}

        const items: MatchItem[] = []
        const myPayment = getMyPayment(match.match_id)
        const status = match.score_status
        const canScore = isMatchWeek(match.scheduled_date) && status !== 'confirmed' && status !== 'disputed'
        const viewScore = () => navigate(`/score/${match.match_id}`)
        const openPayment = () => setPaymentDialogMatch(match)

        if (isChatOpen(match)) {
            items.push({
                key: 'chat',
                label: 'Message',
                icon: <ChatIcon />,
                color: 'default',
                onClick: () => setChatMatchId(match.match_id),
                dot: chats?.some((c) => c.match_id === match.match_id && c.unread_count > 0),
            })
        }

        if (status === 'pending') {
            items.push({ key: 'score', label: 'Score pending', icon: <ScheduleIcon />, color: 'info', onClick: viewScore })
        } else if (status === 'needs_review') {
            items.push({ key: 'score', label: "Scores don't match", icon: <ErrorIcon />, color: 'warning', onClick: viewScore })
        } else if (status === 'disputed') {
            items.push({ key: 'score', label: 'Disputed, admin notified', icon: <ErrorIcon />, color: 'error' })
        } else if (status === 'confirmed') {
            items.push({ key: 'score', label: 'Score confirmed', icon: <CheckCircleIcon />, color: 'success' })
        } else if (canScore) {
            items.push({ key: 'score', label: 'Enter score', icon: <EditIcon />, color: 'default', onClick: viewScore })
        }

        if (myPayment?.status === 'confirmed') {
            items.push({ key: 'pay', label: 'Dues paid', icon: <PaidIcon />, color: 'success', onClick: openPayment })
        } else if (myPayment?.status === 'player_pending') {
            items.push({ key: 'pay', label: 'Payment pending', icon: <ScheduleIcon />, color: 'warning', onClick: openPayment })
        } else if (status === 'confirmed' && getSessionDues(match) > 0) {
            items.push({ key: 'pay', label: 'Pay dues', icon: <PaymentsIcon />, color: 'success', onClick: openPayment })
        }

        return items
    }

    /**
     * Hovering over an icon names it. On a phone, tapping an icon that only shows a status
     * names it too; icons that open something just open it.
     */
    const renderIcons = (match: Match) => (
        <Stack alignItems="center" direction="row" gap={0.5}>
            {getItems(match).map((item) => {
                const color = item.color === 'default' ? undefined : item.color
                const icon = (
                    <Badge color="error" invisible={!item.dot} variant="dot">
                        {cloneIcon(item.icon, item.onClick ? undefined : color)}
                    </Badge>
                )

                return (
                    item.onClick ? (
                        <Tooltip key={item.key} title={item.label}>
                            <IconButton aria-label={item.label} color={color} size="small" onClick={item.onClick}>
                                {icon}
                            </IconButton>
                        </Tooltip>
                    ) : (
                        <StatusIcon key={item.key} label={item.label}>
                            {icon}
                        </StatusIcon>
                    )
                )
            })}
        </Stack>
    )

    if (isLoading) {
        return <CircularProgress size={24} />
    }

    if (matches.length === 0) {
        return (
            <Typography color="text.secondary" sx={{ mb: 4 }} variant="body1">
                No upcoming matches.
            </Typography>
        )
    }

    const dialogs = (
        <>
            {paymentDialogMatch && (
                <PaymentDialog
                    open
                    currentPlayer={player}
                    dues={getSessionDues(paymentDialogMatch)}
                    match={paymentDialogMatch}
                    opponentName={getPlayerName(
                        paymentDialogMatch.player1_id === player.player_id
                            ? paymentDialogMatch.player2_id
                            : paymentDialogMatch.player1_id,
                    )}
                    onClose={() => setPaymentDialogMatch(null)}
                />
            )}
            {chatMatchId && (
                <MatchChatDialog matchId={chatMatchId} onClose={() => setChatMatchId(null)} />
            )}
        </>
    )

    if (isMobile) {
        return (
            <Box sx={{ mb: 4 }}>
                {dialogs}
                {matches.map((match) => {
                    const isPlayer1 = match.player1_id === player.player_id
                    const opponentId = isPlayer1 ? match.player2_id : match.player1_id
                    const myRating = isPlayer1 ? match.player1_rating : match.player2_rating
                    const oppRating = isPlayer1 ? match.player2_rating : match.player1_rating
                    const date = new Date(match.scheduled_date)
                    const formattedDate = match.is_weekly
                        ? `Week of ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                        : `${date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })} at ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`
                    const opponentName = getPlayerName(opponentId)
                    const currentMyRating = players?.find((p) => p.player_id === player.player_id)?.rating ?? myRating ?? 0
                    const currentOppRating = players?.find((p) => p.player_id === opponentId)?.rating ?? oppRating ?? 0
                    const [myWeight, oppWeight] = getMatchWeight(currentMyRating, currentOppRating)
                    const weight = `${myWeight}:${oppWeight}`

                    return (
                        <Card key={match.match_id} sx={{ mb: 2 }}>
                            <CardContent>
                                <Typography gutterBottom color="text.secondary" variant="body2">
                                    {formattedDate}
                                </Typography>
                                {match.is_bye ? (
                                    <Typography color="text.secondary" variant="body1">
                                        Bye week
                                    </Typography>
                                ) : (
                                    <>
                                        <Typography sx={{ mb: 1 }} variant="h6">
                                            vs. {opponentName} ({currentOppRating})
                                        </Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <Typography sx={{ color: lightBlue }} variant="body1">
                                                Weight: {weight}
                                            </Typography>
                                            {renderIcons(match)}
                                        </Box>
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    )
                })}
            </Box>
        )
    }

    return (
        <Box sx={{ mb: 4 }}>
            {dialogs}
            <TableContainer component={Card}>
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ width: '1%', whiteSpace: 'nowrap' }} />
                            <TableCell>Date</TableCell>
                            <TableCell>Opponent</TableCell>
                            <TableCell>Weight</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {matches.map((match) => {
                            const isPlayer1 = match.player1_id === player.player_id
                            const opponentId = isPlayer1 ? match.player2_id : match.player1_id
                            const myRating = isPlayer1 ? match.player1_rating : match.player2_rating
                            const oppRating = isPlayer1 ? match.player2_rating : match.player1_rating
                            const date = new Date(match.scheduled_date)
                            const formattedDate = match.is_weekly
                                ? `Week of ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                                : `${date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })} at ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`
                            const opponentName = getPlayerName(opponentId)
                            const currentMyRating = players?.find((p) => p.player_id === player.player_id)?.rating ?? myRating ?? 0
                            const currentOppRating = players?.find((p) => p.player_id === opponentId)?.rating ?? oppRating ?? 0
                            const [myWeight, oppWeight] = getMatchWeight(currentMyRating, currentOppRating)
                            const weight = `${myWeight}:${oppWeight}`

                            return (
                                <TableRow key={match.match_id}>
                                    <TableCell sx={{ width: '1%', whiteSpace: 'nowrap' }}>{renderIcons(match)}</TableCell>
                                    <TableCell>{formattedDate}</TableCell>
                                    <TableCell>
                                        {match.is_bye ? 'Bye week' : `vs. ${opponentName} (${currentOppRating})`}
                                    </TableCell>
                                    <TableCell>{match.is_bye ? '—' : weight}</TableCell>
                                </TableRow>
                            )
                        })}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    )
}
