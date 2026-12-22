import { divisionSession, matchesPageUrl, readMatchFilters, recentMatches } from '~/lib'
import { createMatch, createSession } from '~/test'

// Wednesday of the week of Dec 14, 2026
const NOW = new Date(2026, 11, 16, 12)

const week = (day: number) => `2026-12-${String(day).padStart(2, '0')}T19:00:00`
const ids = (matches: { match_id: number }[]) => matches.map((m) => m.match_id)

describe('recentMatches', () => {
    const matches = [
        createMatch({ match_id: 1, scheduled_date: week(1), completed: true }),
        createMatch({ match_id: 2, scheduled_date: week(8), completed: true }),
        createMatch({ match_id: 3, scheduled_date: week(15) }),
        createMatch({ match_id: 4, scheduled_date: week(15), is_bye: true }),
        createMatch({ match_id: 5, scheduled_date: week(22) }),
    ]

    it('shows this week and the weeks before, newest first, without byes', () => {
        expect(ids(recentMatches(matches, NOW))).toEqual([3, 2, 1])
    })

    it('stops at the limit', () => {
        expect(ids(recentMatches(matches, NOW, 2))).toEqual([3, 2])
    })

    it('shows nothing before the first week starts', () => {
        expect(recentMatches(matches, new Date(2026, 10, 1))).toEqual([])
    })
})

describe('divisionSession', () => {
    const past = createSession({ session_id: 1, start_date: '2026-03-09', active: false })
    const older = createSession({ session_id: 2, start_date: '2025-09-01', active: false })
    const current = createSession({ session_id: 3, start_date: '2026-11-30' })

    it('picks the current session', () => {
        expect(divisionSession([past, current, older], NOW)?.session_id).toBe(3)
    })

    it('falls back to the latest session when none is active', () => {
        expect(divisionSession([older, past], NOW)?.session_id).toBe(1)
    })

    it('is null without sessions', () => {
        expect(divisionSession([], NOW)).toBeNull()
    })
})

describe('matches page links', () => {
    it('links to a whole session for one division', () => {
        const url = matchesPageUrl(4, createSession({ session_id: 2 }))

        expect(url).toBe('/matches?session_id=2&division_id=4&start=2027-02-01&end=2027-04-25')
        expect(readMatchFilters(new URL(url, 'http://x').searchParams)).toEqual({
            sessionId: 2,
            divisionId: 4,
            start: '2027-02-01',
            end: '2027-04-25',
        })
    })

    it('links to every match in a division without a session', () => {
        const url = matchesPageUrl(4, null)

        expect(readMatchFilters(new URL(url, 'http://x').searchParams)).toEqual({
            sessionId: null,
            divisionId: 4,
            start: '',
            end: '',
        })
    })

    it("links to a session's matches when its division has been deleted", () => {
        const url = matchesPageUrl(null, createSession({ session_id: 2 }))
        const filters = readMatchFilters(new URL(url, 'http://x').searchParams)

        expect(filters?.sessionId).toBe(2)
        expect(filters?.divisionId).toBeNull()
    })

    it('ignores a URL without filters, and bad values', () => {
        expect(readMatchFilters(new URLSearchParams())).toBeNull()
        expect(readMatchFilters(new URLSearchParams('start=2027-02-01'))).toBeNull()
        expect(
            readMatchFilters(new URLSearchParams('division_id=abc&session_id=-1&start=soon')),
        ).toBeNull()
        expect(readMatchFilters(new URLSearchParams('division_id=3&end=May'))).toEqual({
            sessionId: null,
            divisionId: 3,
            start: '',
            end: '',
        })
    })
})
