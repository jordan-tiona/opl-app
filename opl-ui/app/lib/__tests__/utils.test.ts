import {
    formatMatchDate,
    formatMatchWeek,
    formatWeekRange,
    getCurrentSession,
    getCurrentWeek,
    getMatchStatus,
    getWeekNumber,
    getWeights,
    isAwaitingDues,
    isChatOpen,
    isMatchWeek,
    isPastDue,
    isValidDues,
    type Match,
    ordinal,
    parseUtc,
    type Session,
} from '~/lib'
import { createMatch, createSession } from '~/test'

describe('getWeights', () => {
    const match = createMatch({ player1_id: 1, player2_id: 2, player1_weight: 9, player2_weight: 6 })

    it("puts the player's own weight first", () => {
        expect(getWeights(match, 1)).toEqual([9, 6])
        expect(getWeights(match, 2)).toEqual([6, 9])
    })
})

describe('formatMatchDate', () => {
    const format = (scheduled_date: string, is_weekly = false) =>
        formatMatchDate(createMatch({ scheduled_date, is_weekly }))

    it('gives the day and time, or only the day without a specific time', () => {
        expect(format('2026-12-15T19:00:00')).toMatch(/^Dec 15, 2026 at 7:00\sPM$/)
        expect(format('2026-12-15T00:30:00')).toMatch(/^Dec 15, 2026 at 12:30\sAM$/)
        expect(format('2026-12-15T00:00:00')).toBe('Dec 15, 2026')
    })

    it('gives the week for a flexible schedule', () => {
        expect(format('2026-12-14T00:00:00', true)).toBe('Week of Dec 14')
    })
})

describe('match week', () => {
    const tuesday = '2026-12-15T19:00:00'
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour)
    const match = (fields: Partial<Match> = {}) =>
        ({ scheduled_date: tuesday, completed: false, incompleted: false, is_bye: false, score_status: null, ...fields }) as Match

    it('runs from Monday to Sunday', () => {
        expect(isMatchWeek(tuesday, at(13, 23))).toBe(false)
        expect(isMatchWeek(tuesday, at(14, 0))).toBe(true)
        expect(isMatchWeek(tuesday, at(20, 23))).toBe(true)
        expect(isMatchWeek(tuesday, at(21, 0))).toBe(false)
    })

    it('counts a Sunday match in the week that ends that day', () => {
        expect(isMatchWeek('2026-12-20T19:00:00', at(14, 0))).toBe(true)
        expect(isMatchWeek('2026-12-20T19:00:00', at(21, 0))).toBe(false)
    })

    it('makes an unplayed match past due only after Sunday', () => {
        expect(isPastDue(match(), at(17, 12))).toBe(false)
        expect(isPastDue(match(), at(21, 0))).toBe(true)
    })

    it('opens the chat from the Monday before until the end of the match week', () => {
        expect(isChatOpen(match(), at(6, 23))).toBe(false)
        expect(isChatOpen(match(), at(7, 0))).toBe(true)
        expect(isChatOpen(match(), at(20, 23))).toBe(true)
        expect(isChatOpen(match(), at(21, 0))).toBe(false)
        expect(isChatOpen(match({ is_bye: true }), at(15, 0))).toBe(false)
    })

    it("keeps the chat open while the scores don't match", () => {
        expect(isChatOpen(match({ score_status: 'needs_review' }), at(21, 9))).toBe(true)
        expect(isChatOpen(match({ score_status: 'disputed' }), at(21, 9))).toBe(false)
    })

    it('names the week after its Monday', () => {
        expect(formatMatchWeek('2026-12-20T19:00:00')).toBe('Week of Dec 14')
    })

    it('never makes a match waiting for dues past due', () => {
        const played = match({ score_status: 'confirmed' })

        expect(isAwaitingDues(played)).toBe(true)
        expect(isPastDue(played, at(31, 0))).toBe(false)
        expect(isAwaitingDues(match({ score_status: 'confirmed', completed: true }))).toBe(false)
    })

    it('never makes a match with a score to accept past due', () => {
        const waiting = match({ score_status: 'pending' })

        expect(isPastDue(waiting, at(31, 0))).toBe(false)
        expect(isPastDue({ ...waiting, incompleted: true }, at(31, 0))).toBe(false)
        expect(getMatchStatus(waiting, at(31, 0)).label).toBe('Score Not Accepted')
    })

    it('shows disputes to the admin, even after the week is over', () => {
        const label = (fields: Partial<Match>, day = 17) => getMatchStatus(match(fields), at(day, 12)).label

        expect(label({})).toBe('Scheduled')
        expect(label({}, 22)).toBe('Not Played')
        expect(label({ score_status: 'disputed' })).toBe('Disputed')
        expect(label({ score_status: 'disputed' }, 22)).toBe('Disputed')
        expect(label({ score_status: 'needs_review' }, 22)).toBe("Scores Don't Match")
        expect(label({ score_status: 'confirmed' }, 22)).toBe('Awaiting Dues')
        expect(label({ score_status: 'disputed', completed: true })).toBe('Completed')
        expect(label({ incompleted: true })).toBe('Not Played')
        expect(label({ incompleted: true, disputed_at: '2026-12-16T12:00:00' })).toBe('Voided')
        expect(label({ is_bye: true })).toBe('Bye')
    })
})

describe('getCurrentSession', () => {
    const now = new Date(2026, 11, 19)
    const session = (name: string, start_date: string | null, active = true) =>
        ({ name, start_date, active }) as Session
    const fall = session('Fall', '2026-09-07')
    const winter = session('Winter', '2026-12-14')
    const spring = session('Spring', '2027-03-01')
    const unscheduled = session('Summer', null)

    it('picks the latest session that has started', () => {
        expect(getCurrentSession([fall, winter, spring, unscheduled], now)).toBe(winter)
    })

    it('skips ended sessions', () => {
        expect(getCurrentSession([fall, { ...winter, active: false }], now)).toBe(fall)
    })

    it('falls back to the next session', () => {
        expect(getCurrentSession([unscheduled, spring], now)).toBe(spring)
        expect(getCurrentSession([], now)).toBeNull()
    })
})

describe('isValidDues', () => {
    it('accepts whole dollars only', () => {
        expect([0, 10, '12'].every(isValidDues)).toBe(true)
        expect(['', 10.5, '10.50', -1, 'ten'].some(isValidDues)).toBe(false)
    })
})

describe('parseUtc', () => {
    it('reads a time without an offset as UTC', () => {
        const expected = Date.UTC(2026, 11, 19, 22, 0)

        expect(parseUtc('2026-12-19T22:00:00').getTime()).toBe(expected)
        expect(parseUtc('2026-12-19T22:00:00Z').getTime()).toBe(expected)
        expect(parseUtc('2026-12-19T15:00:00-07:00').getTime()).toBe(expected)
    })
})

describe('week numbers', () => {
    // Its first match is on a Tuesday, and the clocks go back on Nov 1
    const session = createSession({ start_date: '2026-10-20', end_date: '2026-12-15' })

    it('counts weeks from the one the session starts in', () => {
        expect(getWeekNumber('2026-10-19T00:00:00', session)).toBe(1)
        expect(getWeekNumber('2026-10-25T23:00:00', session)).toBe(1)
        expect(getWeekNumber('2026-11-02T00:00:00', session)).toBe(3)
        expect(getWeekNumber('2026-12-14T00:00:00', session)).toBe(9)
    })

    it('has none without a start date, or before it', () => {
        expect(getWeekNumber('2026-10-18T00:00:00', session)).toBeNull()
        expect(getWeekNumber('2026-11-02T00:00:00', createSession({ start_date: null }))).toBeNull()
        expect(getWeekNumber('2026-11-02T00:00:00')).toBeNull()
    })

    it('only has a current week while the session is being played', () => {
        expect(getCurrentWeek(session, new Date(2026, 9, 28, 12))).toBe(2)
        expect(getCurrentWeek(session, new Date(2026, 11, 20, 12))).toBe(9)
        expect(getCurrentWeek(session, new Date(2026, 11, 21, 12))).toBeNull()
        expect(getCurrentWeek(null)).toBeNull()
    })

    it('shows both ends of a week', () => {
        expect(formatWeekRange('2026-12-29T19:00:00')).toBe('Dec 28 – Jan 3')
    })
})

describe('ordinal', () => {
    it.each([
        [1, '1st'],
        [2, '2nd'],
        [3, '3rd'],
        [4, '4th'],
        [11, '11th'],
        [12, '12th'],
        [13, '13th'],
        [21, '21st'],
    ])('%i is %s', (n, expected) => {
        expect(ordinal(n)).toBe(expected)
    })
})
