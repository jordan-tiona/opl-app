import type { Match } from './types'
import { getMatchWeek } from './utils'

interface PlayerMatches {
    /** Soonest first */
    upcoming: Match[]
    /** Most recent first */
    played: Match[]
}

const byDate = (a: Match, b: Match): number =>
    new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime()

/**
 * Splits a player's matches into the two lists. A match is upcoming until it's complete, or its
 * week ends. After that it's with the played ones, also while it waits for dues or a fixed score.
 */
export const groupPlayerMatches = (matches: Match[], now = new Date()): PlayerMatches => {
    const isOver = (m: Match): boolean =>
        m.completed || m.incompleted || now > getMatchWeek(m.scheduled_date)[1]

    return {
        upcoming: matches.filter((m) => !isOver(m)).sort(byDate),
        played: matches.filter(isOver).sort((a, b) => byDate(b, a)),
    }
}

/** Puts matches under their session, keeping the order they're in. */
export const groupBySession = (matches: Match[]): { sessionId: number | null; matches: Match[] }[] => {
    const groups = new Map<number | null, Match[]>()

    for (const match of matches) {
        groups.set(match.session_id, [...(groups.get(match.session_id) ?? []), match])
    }

    return [...groups].map(([sessionId, inSession]) => ({ sessionId, matches: inSession }))
}
