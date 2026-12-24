import { groupBySession, groupPlayerMatches } from '~/lib'
import { createMatch } from '~/test'

// Wednesday of the week of Dec 14, 2026
const NOW = new Date(2026, 11, 16, 12)

const week = (day: number) => `2026-12-${String(day).padStart(2, '0')}T19:00:00`
const ids = (matches: { match_id: number }[]) => matches.map((m) => m.match_id)

describe('groupPlayerMatches', () => {
    const lastWeek = createMatch({ match_id: 1, scheduled_date: week(8), completed: true })
    const notPlayed = createMatch({ match_id: 2, scheduled_date: week(9) })
    const awaitingDues = createMatch({
        match_id: 3,
        scheduled_date: week(10),
        score_status: 'confirmed',
    })
    const thisWeek = createMatch({ match_id: 4, scheduled_date: week(15) })
    const nextWeek = createMatch({ match_id: 5, scheduled_date: week(22) })
    const inTwoWeeks = createMatch({ match_id: 6, scheduled_date: week(29) })
    const all = [inTwoWeeks, lastWeek, thisWeek, nextWeek, notPlayed, awaitingDues]

    it('lists upcoming matches soonest first', () => {
        expect(ids(groupPlayerMatches(all, NOW).upcoming)).toEqual([4, 5, 6])
    })

    it('lists played ones most recent first, also while they wait for dues', () => {
        expect(ids(groupPlayerMatches(all, NOW).played)).toEqual([3, 2, 1])
    })

    it("keeps this week's match upcoming until it's complete", () => {
        const scored = { ...thisWeek, score_status: 'confirmed' } as const

        expect(ids(groupPlayerMatches([scored], NOW).upcoming)).toEqual([4])
        expect(ids(groupPlayerMatches([{ ...scored, completed: true }], NOW).played)).toEqual([4])
    })

    it('moves a match that was voided or marked as not played right away', () => {
        expect(ids(groupPlayerMatches([{ ...nextWeek, incompleted: true }], NOW).played)).toEqual([
            5,
        ])
    })

    it('handles a player with no matches', () => {
        expect(groupPlayerMatches([], NOW)).toEqual({ upcoming: [], played: [] })
    })
})

describe('groupBySession', () => {
    it('keeps the order of the matches', () => {
        const matches = [
            createMatch({ match_id: 1, session_id: 9 }),
            createMatch({ match_id: 2, session_id: 4 }),
            createMatch({ match_id: 3, session_id: 9 }),
        ]

        expect(groupBySession(matches).map((g) => [g.sessionId, ids(g.matches)])).toEqual([
            [9, [1, 3]],
            [4, [2]],
        ])
    })
})
