import type { Match } from './types'
import { getMatchWeek, isAwaitingDues, isScoreContested } from './utils'

interface PlayerMatches {
    /** Soonest first. */
    upcoming: Match[]
    /** Most recent first. */
    completed: Match[]
    /** What the profile overview shows: every upcoming match whose week has started, then the next one. */
    current: Match[]
}

const byDate = (a: Match, b: Match): number =>
    new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime()

/**
 * Splits a player's matches for their profile. A match stays upcoming, with its score and pay
 * buttons, until its week ends, and for as long as it is waiting for dues or its scores don't
 * match.
 */
export const groupPlayerMatches = (matches: Match[], now = new Date()): PlayerMatches => {
    const isUnresolved = (m: Match): boolean => isAwaitingDues(m) || isScoreContested(m)
    const isOver = (m: Match): boolean =>
        m.completed || m.incompleted || (!isUnresolved(m) && now > getMatchWeek(m.scheduled_date)[1])
    const weekStarted = (m: Match): boolean => now >= getMatchWeek(m.scheduled_date)[0]

    const upcoming = matches.filter((m) => !isOver(m)).sort(byDate)
    const completed = matches.filter(isOver).sort((a, b) => byDate(b, a))
    const nextUp = upcoming.find((m) => !weekStarted(m))

    return {
        upcoming,
        completed,
        current: [...upcoming.filter(weekStarted), ...(nextUp ? [nextUp] : [])],
    }
}
