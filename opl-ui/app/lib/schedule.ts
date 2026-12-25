import { getMatchWeek, toLocalDateString } from './utils'

/** The usual session length: three sessions a year, with weeks off between them. */
export const DEFAULT_SESSION_WEEKS = 16

/** The longest schedule the API makes */
export const MAX_SESSION_WEEKS = 52

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/** Whether the week of the session's first match has started. */
export const isSessionUnderway = (sessionStart: string | null, now = new Date()): boolean =>
    sessionStart !== null && now >= getMatchWeek(`${sessionStart}T00:00:00`)[0]

const getMondayIn = (weeks: number, now: Date): string => {
    const [monday] = getMatchWeek(`${toLocalDateString(now)}T00:00:00`)

    monday.setDate(monday.getDate() + 7 * weeks)

    return toLocalDateString(monday)
}

/** Whether players can chat about that week's matches, which they can from a week before. */
export const isChatOpenForWeekOf = (date: string, now = new Date()): boolean =>
    date < getMondayIn(2, now)

/**
 * The start date to suggest for a session's schedule. Once the session is underway, that's the
 * Monday after next, because next week's players may have made plans already. In its last weeks
 * it's next Monday, so the session doesn't get longer.
 */
export const getSuggestedStartDate = (
    sessionStart: string | null,
    sessionEnd: string | null,
    now = new Date(),
): string => {
    if (!sessionStart || !isSessionUnderway(sessionStart, now)) {
        return sessionStart ?? ''
    }

    const afterNextWeek = getMondayIn(2, now)

    return sessionEnd && afterNextWeek <= sessionEnd ? afterNextWeek : getMondayIn(1, now)
}

/**
 * How many weeks to suggest from a start date. Once the session is underway, that's what's left
 * of it, so a new schedule ends when the old one did.
 */
export const getSuggestedWeeks = (
    startDate: string,
    sessionStart: string | null,
    sessionEnd: string | null,
    now = new Date(),
): number => {
    if (!startDate || !sessionEnd || !isSessionUnderway(sessionStart, now)) {
        return DEFAULT_SESSION_WEEKS
    }

    const [firstMonday] = getMatchWeek(`${startDate}T00:00:00`)
    const [lastMonday] = getMatchWeek(`${sessionEnd}T00:00:00`)
    // Rounded, because a clock change makes one of the weeks an hour off
    const weeks = Math.round((lastMonday.getTime() - firstMonday.getTime()) / WEEK_MS) + 1

    return Math.min(MAX_SESSION_WEEKS, Math.max(1, weeks))
}

export interface SchedulePlan {
    /** Weeks it takes for everyone to play everyone once */
    cycleWeeks: number
    /** Times through the whole division */
    fullCycles: number
    /** Weeks past the last full cycle, which bring rematches against random opponents */
    extraWeeks: number
    /** The fewest and most matches a player gets; they differ when byes don't come out even */
    minMatches: number
    maxMatches: number
}

/** What a round robin of this many weeks gives a division, matching the scheduler on the API. */
export const planSchedule = (players: number, weeks: number): SchedulePlan => {
    const odd = players % 2 === 1
    const cycleWeeks = odd ? players : players - 1
    const fullCycles = Math.floor(weeks / cycleWeeks)
    const extraWeeks = weeks % cycleWeeks
    // With an odd count, each week one player sits out: once each per cycle, and once
    // for some of them in the extra weeks
    const minByes = odd ? fullCycles : 0
    const maxByes = odd ? fullCycles + (extraWeeks > 0 ? 1 : 0) : 0

    return {
        cycleWeeks,
        fullCycles,
        extraWeeks,
        minMatches: weeks - maxByes,
        maxMatches: weeks - minByes,
    }
}

const TIMES = ['', 'once', 'twice']

/**
 * e.g. "16 matches each, no rematches (everyone once takes 19 weeks)". Partway through a session
 * the rematches and byes depend on the matches so far, so it doesn't count them.
 */
export const describeSchedule = (players: number, weeks: number, isUnderway = false): string => {
    if (players < 2) {
        return 'Not enough players to schedule'
    }

    if (weeks < 1) {
        return 'No matches'
    }

    const plan = planSchedule(players, weeks)
    const matches =
        plan.minMatches === plan.maxMatches
            ? `${plan.maxMatches} matches each`
            : `${plan.minMatches}–${plan.maxMatches} matches each, with byes`

    if (isUnderway) {
        const length =
            players % 2 === 1
                ? `${weeks} ${weeks === 1 ? 'week' : 'weeks'}, with one bye a week`
                : `${plan.maxMatches} ${plan.maxMatches === 1 ? 'match' : 'matches'} each`

        return `${length}, starting with new opponents`
    }

    if (plan.fullCycles === 0) {
        return `${matches}, no rematches (everyone once takes ${plan.cycleWeeks} weeks)`
    }

    const times = TIMES[plan.fullCycles] ?? `${plan.fullCycles} times`
    const extra =
        plan.extraWeeks === 0
            ? ''
            : `, then ${plan.extraWeeks} ${plan.extraWeeks === 1 ? 'week' : 'weeks'} of rematches`

    return `${matches}: everyone ${times}${extra}`
}
