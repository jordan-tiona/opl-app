import type { Match, Session } from './types'
import { getCurrentSession, getMatchWeek } from './utils'

const byDateDesc = (a: Match, b: Match): number =>
    new Date(b.scheduled_date).getTime() - new Date(a.scheduled_date).getTime()

/** Matches whose week has started, newest first: this week's, then the weeks before. Byes are left out. */
export const recentMatches = (matches: Match[], now = new Date(), limit = 10): Match[] =>
    matches
        .filter((m) => !m.is_bye && now >= getMatchWeek(m.scheduled_date)[0])
        .sort(byDateDesc)
        .slice(0, limit)

/** The session a division page shows matches for: the current one, else the latest to start. */
export const divisionSession = (sessions: Session[], now = new Date()): Session | null =>
    getCurrentSession(sessions, now) ??
    [...sessions].sort((a, b) => (a.start_date ?? '').localeCompare(b.start_date ?? '')).at(-1) ??
    null

/** Filters the matches page can start with, read from and written to its URL. */
export interface MatchFiltersFromUrl {
    sessionId: number | null
    divisionId: number | null
    /** YYYY-MM-DD, or '' for no limit */
    start: string
    end: string
}

/** A link to the matches page showing one division's matches, for a whole session when given.
 * Without a division, it shows the session's matches in all of them. */
export const matchesPageUrl = (divisionId: number | null, session: Session | null): string => {
    const params = new URLSearchParams()

    if (session) {
        params.set('session_id', String(session.session_id))
    }

    if (divisionId !== null) {
        params.set('division_id', String(divisionId))
    }

    params.set('start', session?.start_date ?? '')
    params.set('end', session?.end_date ?? '')

    return `/matches?${params.toString()}`
}

/** The filters a link to the matches page asked for, or null when it asked for none. */
export const readMatchFilters = (params: URLSearchParams): MatchFiltersFromUrl | null => {
    const id = (key: string): number | null => {
        const value = Number(params.get(key))

        return Number.isInteger(value) && value > 0 ? value : null
    }
    const date = (key: string): string => {
        const value = params.get(key) ?? ''

        return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''
    }
    const filters = {
        sessionId: id('session_id'),
        divisionId: id('division_id'),
        start: date('start'),
        end: date('end'),
    }

    return filters.sessionId === null && filters.divisionId === null ? null : filters
}
