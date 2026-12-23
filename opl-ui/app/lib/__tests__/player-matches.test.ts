import { groupPlayerMatches } from '~/lib'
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
        expect(ids(groupPlayerMatches(all, NOW).upcoming)).toEqual([3, 4, 5, 6])
    })

    it('keeps a past match upcoming while it waits for dues', () => {
        expect(ids(groupPlayerMatches(all, NOW).upcoming)).toContain(3)
    })

    it("keeps a past match upcoming while its scores don't match, so they can be corrected", () => {
        for (const score_status of ['needs_review', 'disputed'] as const) {
            const { upcoming, current } = groupPlayerMatches([{ ...notPlayed, score_status }], NOW)

            expect(ids(upcoming)).toEqual([2])
            expect(ids(current)).toEqual([2])
        }
    })

    it('moves a match that was voided or marked as not played to completed right away', () => {
        const { upcoming, completed } = groupPlayerMatches([{ ...nextWeek, incompleted: true }], NOW)

        expect(ids(upcoming)).toEqual([])
        expect(ids(completed)).toEqual([5])
    })

    it('moves a match to completed when it is played, or its week ends', () => {
        expect(ids(groupPlayerMatches(all, NOW).completed)).toEqual([2, 1])
    })

    it('shows what needs doing now on the overview, then the next match', () => {
        expect(ids(groupPlayerMatches(all, NOW).current)).toEqual([3, 4, 5])
    })

    it('shows just the next match on the overview between weeks', () => {
        expect(ids(groupPlayerMatches([nextWeek, inTwoWeeks], NOW).current)).toEqual([5])
    })

    it('handles a player with no matches', () => {
        expect(groupPlayerMatches([], NOW)).toEqual({ upcoming: [], completed: [], current: [] })
    })
})
