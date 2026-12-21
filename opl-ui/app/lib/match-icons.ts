import type { Match, Payment } from './types'
import { isChatOpen, isMatchWeek } from './utils'

export type MatchIconName =
    | 'chat'
    | 'score-pending'
    | 'scores-differ'
    | 'disputed'
    | 'score-confirmed'
    | 'enter-score'
    | 'dues-paid'
    | 'payment-pending'
    | 'pay-dues'

export type MatchIconColor = 'default' | 'info' | 'success' | 'warning' | 'error'

/** One icon on a player's upcoming match. */
export interface MatchIcon {
    name: MatchIconName
    label: string
    color: MatchIconColor
    /** What tapping it opens. An icon without one only shows a status. */
    opens?: 'chat' | 'score' | 'payment'
    /** A red dot, for unread messages. */
    dot?: boolean
}

interface MatchIconContext {
    /** The player's own payment for this match, if there is one. */
    myPayment?: Payment
    /** The session's dues, in dollars. */
    dues: number
    /** The match chat has messages the player hasn't read. */
    unread?: boolean
}

/** The icons for a match in a player's upcoming list: chat, then score, then dues. */
export const getMatchIcons = (
    match: Match,
    { myPayment, dues, unread = false }: MatchIconContext,
    now = new Date(),
): MatchIcon[] => {
    if (match.is_bye) {
        return []
    }

    const icons: MatchIcon[] = []
    const status = match.score_status

    if (isChatOpen(match, now)) {
        icons.push({ name: 'chat', label: 'Message', color: 'default', opens: 'chat', dot: unread })
    }

    if (status === 'pending') {
        icons.push({ name: 'score-pending', label: 'Score pending', color: 'info', opens: 'score' })
    } else if (status === 'needs_review') {
        icons.push({
            name: 'scores-differ',
            label: "Scores don't match",
            color: 'warning',
            opens: 'score',
        })
    } else if (status === 'disputed') {
        icons.push({ name: 'disputed', label: 'Disputed, admin notified', color: 'error' })
    } else if (status === 'confirmed') {
        icons.push({ name: 'score-confirmed', label: 'Score confirmed', color: 'success' })
    } else if (isMatchWeek(match.scheduled_date, now)) {
        icons.push({ name: 'enter-score', label: 'Enter score', color: 'default', opens: 'score' })
    }

    if (myPayment?.status === 'confirmed') {
        icons.push({ name: 'dues-paid', label: 'Dues paid', color: 'success', opens: 'payment' })
    } else if (myPayment?.status === 'player_pending') {
        icons.push({
            name: 'payment-pending',
            label: 'Payment pending',
            color: 'warning',
            opens: 'payment',
        })
    } else if (status === 'confirmed' && dues > 0) {
        icons.push({ name: 'pay-dues', label: 'Pay dues', color: 'success', opens: 'payment' })
    }

    return icons
}
