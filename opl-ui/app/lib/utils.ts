import type { Match, Player, Session } from './types'

export const toLocalDateString = (d: Date): string => {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')

    return `${y}-${m}-${day}`
}

/**
 * The match's weights, this player's first. The API works them out from the ratings, and
 * they're final once the match's week starts.
 */
export const getWeights = (match: Match, playerId: number): [number, number] => {
    const player2Weight = match.player2_weight ?? 0

    return playerId === match.player1_id
        ? [match.player1_weight, player2Weight]
        : [player2Weight, match.player1_weight]
}

/** The ratings that set the match's weights: the player's, then their opponent's. */
export const getRatings = (match: Match, playerId: number): [number | null, number | null] =>
    playerId === match.player1_id
        ? [match.player1_rating, match.player2_rating]
        : [match.player2_rating, match.player1_rating]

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

/**
 * Chats open the week before the match, so one early in the week can still be arranged. They stay
 * open while the scores don't match, so the players can sort it out.
 */
export const isChatOpen = (match: Match, now = new Date()): boolean => {
    const [opens, closes] = getMatchWeek(match.scheduled_date)

    opens.setDate(opens.getDate() - 7)

    return (
        !match.is_bye &&
        (match.score_status === 'needs_review' || (now >= opens && now <= closes))
    )
}

/** Whether a match should have been played by now, or this week, but has no score. */
export const isUnplayed = (match: Match, now = new Date()): boolean =>
    !match.is_bye &&
    !match.completed &&
    !match.incompleted &&
    !match.score_status &&
    now >= getMatchWeek(match.scheduled_date)[0]

/** Players can report a no-show until the end of the Monday after the match's week, like the API. */
export const canReportNoShow = (match: Match, now = new Date()): boolean => {
    const [, deadline] = getMatchWeek(match.scheduled_date)

    deadline.setDate(deadline.getDate() + 1)

    return isUnplayed(match, now) && now <= deadline
}

const formatShortDay = (date: Date) =>
    date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/** e.g. "Week of Dec 14" */
export const formatMatchWeek = (scheduledDate: string): string =>
    `Week of ${formatWeekStart(scheduledDate)}`

/** e.g. "Dec 14" */
export const formatWeekStart = (scheduledDate: string): string =>
    formatShortDay(getMatchWeek(scheduledDate)[0])

/** e.g. "Dec 21 – Dec 27" */
export const formatWeekRange = (scheduledDate: string): string =>
    getMatchWeek(scheduledDate).map(formatShortDay).join(' – ')

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/**
 * Which week of the session the date is in, counting from the week it starts. Null when the
 * session has no start date yet, or hasn't started by then.
 */
export const getWeekNumber = (date: string, session?: Session | null): number | null => {
    if (!session?.start_date) {
        return null
    }

    // A date without a time is read as UTC, which is the day before here
    const [first] = getMatchWeek(`${session.start_date}T00:00:00`)
    // Rounded, because a clock change makes one of the weeks an hour longer or shorter
    const week = Math.round((getMatchWeek(date)[0].getTime() - first.getTime()) / WEEK_MS) + 1

    return week > 0 ? week : null
}

/** The week it is now in a session that's being played. Null before it starts and after it ends. */
export const getCurrentWeek = (session: Session | null, now = new Date()): number | null => {
    const week = getWeekNumber(now.toISOString(), session)
    const last = session?.end_date && getWeekNumber(`${session.end_date}T00:00:00`, session)

    return week && last && week > last ? null : week
}

/**
 * Its week, or for a division with a set day, the date and time: "Dec 15, 2026 at 7:00 PM". The
 * API puts a match without a specific time at midnight.
 */
export const formatMatchDate = (match: Match): string => {
    if (match.is_weekly) {return formatMatchWeek(match.scheduled_date)}

    const date = new Date(match.scheduled_date)
    const day = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })

    if (date.getHours() === 0 && date.getMinutes() === 0) {return day}

    return `${day} at ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`
}

/** Played and agreed on, but not official until both players' dues are confirmed. */
export const isAwaitingDues = (match: Match): boolean =>
    !match.completed && match.score_status === 'confirmed'

/** Both players submitted scores, but they don't agree. */
export const isScoreContested = (match: Match): boolean =>
    !match.completed && (match.score_status === 'needs_review' || match.score_status === 'disputed')

/** One player sent a score that the other hasn't accepted yet. They still can after the week. */
export const isAwaitingAccept = (match: Match): boolean =>
    !match.completed && !match.incompleted && match.score_status === 'pending'

/** The week ended without the match being played. */
export const isPastDue = (match: Match, now = new Date()): boolean =>
    !match.completed &&
    !match.incompleted &&
    !match.is_bye &&
    !isAwaitingAccept(match) &&
    !isAwaitingDues(match) &&
    !isScoreContested(match) &&
    now > getMatchWeek(match.scheduled_date)[1]

interface MatchStatus {
    label: string
    color: 'default' | 'info' | 'success' | 'warning' | 'error'
}

/** How an admin sees the match in lists. */
export const getMatchStatus = (match: Match, now = new Date()): MatchStatus => {
    if (match.is_bye) {return { label: 'Bye', color: 'default' }}

    if (match.completed) {return { label: 'Completed', color: 'success' }}

    if (match.incompleted && match.disputed_at) {return { label: 'Voided', color: 'error' }}

    if (match.incompleted || isPastDue(match, now)) {return { label: 'Not Played', color: 'warning' }}

    if (match.score_status === 'disputed') {return { label: 'Disputed', color: 'error' }}

    if (match.score_status === 'needs_review') {return { label: "Scores Don't Match", color: 'warning' }}

    if (isAwaitingAccept(match)) {return { label: 'Score Not Accepted', color: 'info' }}

    if (isAwaitingDues(match)) {return { label: 'Awaiting Dues', color: 'info' }}

    return { label: 'Scheduled', color: 'default' }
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

const formatLongDay = (date: string): string =>
    new Date(date.includes('T') ? date : `${date}T00:00:00`).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    })

/** From a session's first match to its last, e.g. "Oct 19, 2026 – Feb 15, 2027" */
export const formatSessionDates = ({
    start_date,
    end_date,
}: Pick<Session, 'start_date' | 'end_date'>): string =>
    start_date && end_date
        ? `${formatLongDay(start_date)} – ${formatLongDay(end_date)}`
        : 'No matches scheduled yet'

/** e.g. "7:00 PM", from "19:00" */
export const formatTimeOfDay = (time: string): string =>
    new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
    })

/** Whether saving a form would change anything. */
export const hasEdits = <T extends object>(saved: T, edits: { [K in keyof T]?: unknown }): boolean =>
    (Object.keys(edits) as (keyof T)[]).some(
        (key) => JSON.stringify(edits[key]) !== JSON.stringify(saved[key]),
    )

/** The API sends some UTC times without an offset, which browsers would read as local time. */
export const parseUtc = (timestamp: string): Date =>
    new Date(/Z$|[+-]\d\d:\d\d$/.test(timestamp) ? timestamp : `${timestamp}Z`)

const PAYMENT_METHODS: Record<string, string> = {
    cashapp: 'Cash App',
    venmo: 'Venmo',
    zelle: 'Zelle',
    buy_in: 'Buy-in',
}

/** How dues were sent, e.g. "Cash App" */
export const formatPaymentMethod = (method: string | null): string =>
    PAYMENT_METHODS[method ?? ''] ?? 'an unknown method'

/** The name on the account a player paid from, if they've filled it in. Admins only. */
export const paymentNameOf = (player: Player | undefined, method: string | null): string => {
    switch (method) {
        case 'cashapp':
            return player?.cashapp_name ?? ''
        case 'venmo':
            return player?.venmo_name ?? ''
        case 'zelle':
            return player?.zelle_name ?? ''
        default:
            return ''
    }
}

/** e.g. "3rd" */
export const ordinal = (n: number): string => {
    // 11th to 13th don't follow their last digit
    const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')

    return `${n}${suffix}`
}
