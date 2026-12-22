import type { Match, Session } from './types'

/**
 * Calculate match weights based on the rating difference between two players.
 * The higher-rated player gets the higher weight (more balls to pocket).
 *
 * @param player1Rating - Rating of player 1
 * @param player2Rating - Rating of player 2
 * @returns Tuple of [player1Weight, player2Weight]
 */
export const toLocalDateString = (d: Date): string => {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')

    return `${y}-${m}-${day}`
}

export const getMatchWeight = (player1Rating: number, player2Rating: number): [number, number] => {
    const diff = Math.abs(player1Rating - player2Rating)

    let highWeight: number
    let lowWeight: number

    if (diff <= 50) {
        ;[highWeight, lowWeight] = [8, 8]
    } else if (diff <= 100) {
        ;[highWeight, lowWeight] = [8, 7]
    } else if (diff <= 150) {
        ;[highWeight, lowWeight] = [9, 7]
    } else if (diff <= 200) {
        ;[highWeight, lowWeight] = [9, 6]
    } else if (diff <= 250) {
        ;[highWeight, lowWeight] = [10, 6]
    } else if (diff <= 300) {
        ;[highWeight, lowWeight] = [10, 5]
    } else if (diff <= 350) {
        ;[highWeight, lowWeight] = [11, 5]
    } else if (diff <= 400) {
        ;[highWeight, lowWeight] = [11, 4]
    } else {
        ;[highWeight, lowWeight] = [12, 4]
    }

    // Higher-rated player gets the higher weight
    if (player1Rating >= player2Rating) {
        return [highWeight, lowWeight]
    } else {
        return [lowWeight, highWeight]
    }
}

/** Monday 00:00 to Sunday 23:59 of the match's week: the same window the API scores in. */
export const getMatchWeek = (scheduledDate: string): [Date, Date] => {
    const monday = new Date(scheduledDate)

    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    monday.setHours(0, 0, 0, 0)

    const sunday = new Date(monday)

    sunday.setDate(monday.getDate() + 6)
    sunday.setHours(23, 59, 59, 999)

    return [monday, sunday]
}

export const isMatchWeek = (scheduledDate: string, now = new Date()): boolean => {
    const [monday, sunday] = getMatchWeek(scheduledDate)

    return now >= monday && now <= sunday
}

/** Chats open the week before the match, so one early in the week can still be arranged. */
export const isChatOpen = (match: Match, now = new Date()): boolean => {
    const [opens, closes] = getMatchWeek(match.scheduled_date)

    opens.setDate(opens.getDate() - 7)

    return !match.is_bye && now >= opens && now <= closes
}

/** e.g. "Week of Dec 14" */
export const formatMatchWeek = (scheduledDate: string): string =>
    'Week of ' +
    getMatchWeek(scheduledDate)[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/** Played and agreed on, but not official until both players' dues are confirmed. */
export const isAwaitingDues = (match: Match): boolean =>
    !match.completed && match.score_status === 'confirmed'

/** Both players submitted scores, but they don't agree. */
export const isScoreContested = (match: Match): boolean =>
    !match.completed && (match.score_status === 'needs_review' || match.score_status === 'disputed')

/** The week ended without the match being played. */
export const isPastDue = (match: Match, now = new Date()): boolean =>
    !match.completed &&
    !match.incompleted &&
    !match.is_bye &&
    !isAwaitingDues(match) &&
    !isScoreContested(match) &&
    now > getMatchWeek(match.scheduled_date)[1]

interface MatchStatus {
    label: string
    color: 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error'
}

/** How an admin sees the match in lists. */
export const getMatchStatus = (match: Match, now = new Date()): MatchStatus => {
    if (match.is_bye) {return { label: 'Bye', color: 'default' }}

    if (match.completed) {return { label: 'Completed', color: 'success' }}

    if (match.incompleted && match.disputed_at) {return { label: 'Voided', color: 'error' }}

    if (match.incompleted || isPastDue(match, now)) {return { label: 'Not Played', color: 'warning' }}

    if (match.score_status === 'disputed') {return { label: 'Disputed', color: 'error' }}

    if (match.score_status === 'needs_review') {return { label: "Scores Don't Match", color: 'warning' }}

    if (isAwaitingDues(match)) {return { label: 'Awaiting Dues', color: 'info' }}

    return { label: 'Scheduled', color: 'primary' }
}

/** The active session being played now: the latest one to have started, else the next one. */
export const getCurrentSession = (sessions: Session[], now = new Date()): Session | null => {
    const today = toLocalDateString(now)
    const byStart = sessions
        .filter((s) => s.active)
        .sort((a, b) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999'))

    return byStart.filter((s) => s.start_date && s.start_date <= today).at(-1) ?? byStart[0] ?? null
}

/** Sessions that have ended, the latest first. */
export const getPastSessions = (sessions: Session[], now = new Date()): Session[] => {
    const today = toLocalDateString(now)

    return sessions
        .filter((s) => !s.active && s.start_date && s.start_date <= today)
        .sort((a, b) => b.start_date!.localeCompare(a.start_date!))
}

/** Dues are whole dollars. */
export const isValidDues = (dues: unknown): boolean =>
    dues !== '' && Number.isInteger(Number(dues)) && Number(dues) >= 0

/** The API sends some UTC times without an offset, which browsers would read as local time. */
export const parseUtc = (timestamp: string): Date =>
    new Date(/Z$|[+-]\d\d:\d\d$/.test(timestamp) ? timestamp : `${timestamp}Z`)
