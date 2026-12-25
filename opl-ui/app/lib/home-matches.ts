import type { Match, Payment } from './types'
import { canReportNoShow, getMatchWeek, isAwaitingAccept, isAwaitingDues } from './utils'

export interface HomeMatches {
    /**
     * From earlier weeks, with dues to pay, a score that isn't agreed on yet, or a no-show that can
     * still be reported. Oldest first.
     */
    needsYou: Match[]
    /** Usually one, but a session can have more, or a bye */
    thisWeek: Match[]
    /** The next match, when there's none to play this week */
    next: Match | null
    /** The other earlier weeks, most recent first */
    played: Match[]
    /** Later weeks, soonest first, without `next` */
    comingUp: Match[]
}

const byDate = (a: Match, b: Match): number =>
    new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime()

/** Sorts a player's matches into the parts of their home page. */
export const groupHomeMatches = (
    matches: Match[],
    myPayments: Payment[],
    now = new Date(),
): HomeMatches => {
    // The match doesn't say who sent a score that's waiting, so both players see it
    const isUnfinished = (m: Match) =>
        !m.incompleted &&
        !m.completed &&
        (canReportNoShow(m, now) ||
            m.score_status === 'needs_review' ||
            isAwaitingAccept(m) ||
            (isAwaitingDues(m) &&
                !myPayments.some((p) => p.match_id === m.match_id && p.status !== 'unpaid')))

    const sorted = [...matches].sort(byDate)
    const past = sorted.filter((m) => now > getMatchWeek(m.scheduled_date)[1])
    const future = sorted.filter((m) => now < getMatchWeek(m.scheduled_date)[0])
    const thisWeek = sorted.filter((m) => !past.includes(m) && !future.includes(m))
    const next = thisWeek.every((m) => m.is_bye) ? (future.find((m) => !m.is_bye) ?? null) : null

    return {
        needsYou: past.filter(isUnfinished),
        thisWeek,
        next,
        played: past.filter((m) => !m.is_bye && !isUnfinished(m)).reverse(),
        comingUp: future.filter((m) => m !== next),
    }
}
